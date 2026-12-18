"""Generate actual WebGL stills and verify the adult finish without running a film."""
from argparse import ArgumentParser
from base64 import b64decode
from hashlib import sha256
from html import escape
from io import BytesIO
from os import environ
from pathlib import Path
import json

from PIL import Image
from playwright.sync_api import sync_playwright

p = ArgumentParser()
p.add_argument('--browser', default=environ.get('CHROMIUM'))
p.add_argument('--swiftshader', action='store_true')
p.add_argument('--gallery-only', action='store_true', help='Regenerate just the five-identity proof sheet')
p.add_argument('--young-baseline', type=Path, help='Original ef6532a young comparison HTML')
args = p.parse_args()
art = Path(__file__).resolve().parent.parent / 'artifacts'
site = art / '夜鹭-五只成鸟羽衣-离线对照.html'
audit = art / 'adult-rig-audit.html'
assert site.is_file() and audit.is_file(), 'Build with node scripts/adult-preview.mjs and node scripts/adult-rig-audit.mjs'
flags = ['--no-sandbox', '--disable-dev-shm-usage']
if args.swiftshader:
    flags += ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=args.browser, args=flags)
    page = browser.new_page(viewport={'width': 2048, 'height': 1110}, offline=True)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda req: errors.append(req.url) if req.url.startswith(('http:', 'https:')) else None)

    def ready():
        page.wait_for_function("document.querySelector('main').dataset.ready === 'true'")
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        assert not errors, errors

    def click(selector):
        page.locator(selector).click()
        ready()

    def shot(name):
        ready()
        page.screenshot(path=art / (name + '.png'))
        print(name, flush=True)

    def digest():
        ready()
        return sha256(page.locator('canvas').evaluate('(c)=>c.toDataURL()').encode()).hexdigest()

    def capture(**opts):
        return page.evaluate('(opts)=>window.captureAdultLook(opts)', opts)

    def raw(url):
        return Image.open(BytesIO(b64decode(url.split(',', 1)[1]))).convert('RGBA')

    if args.gallery_only:
        page.goto(site.as_uri())
        ready()
    else:
        page.goto(audit.as_uri())
        results = page.evaluate('window.auditAdultRig()')
        assert not errors, errors
        print(json.dumps(results, ensure_ascii=False), flush=True)

        page.goto(site.as_uri())
        shot('夜鹭-成鸟羽衣-同机位并排')
        first = digest()
        opts = dict(w=1060, h=710, center=[0, .94, .16], span=1.26, dir=[-1.37, .16])
        for i in range(5):
            previous = raw(capture(bird=i, variant='legacy', **opts))
            current = raw(capture(bird=i, variant='new', **opts))
            assert previous.getchannel('A').tobytes() == current.getchannel('A').tobytes(), f'Bird {i+1} changed outline'
            assert previous.tobytes() != current.tobytes(), f'Bird {i+1} had no visual change'
        print('Five actual rendered closeups: change visible, alpha exactly unchanged.', flush=True)

        click('[data-view=shoulder]')
        shot('夜鹭-成鸟羽衣-肩背近景对照')
        click('[data-view=head]')
        shot('young-adult-head-a-b')
        click('#young')
        assert page.locator('#oldName').text_content() == '年轻夜鹭 · 幼羽型'
        click('[data-view=hero]')
        shot('夜鹭-成鸟与幼羽-同机位')
        click('#solo')
        assert page.locator('#reference').is_hidden()
        click('[data-bird="2"]')
        click('[data-pose=upright]')
        click('[data-view=side]')
        page.locator('#neck').fill('41')
        thumb = digest()
        shot('adult-neck')
        page.locator('#neck').fill('84')
        assert digest() != thumb
        page.locator('#neck').fill('41')
        assert thumb == digest(), '41% scrub not reversible'
        click('[data-pose=reach]')
        shot('adult-reach')
        click('[data-pose=fan]')
        shot('adult-flight')
        before = digest()
        page.mouse.move(620, 489)
        page.mouse.down()
        page.mouse.move(724, 473)
        page.mouse.up()
        assert digest() != before
        click('#reset')
        assert first == digest(), 'Reset did not recover first-frame pixels'
        page.set_viewport_size({'width': 390, 'height': 844})
        shot('adult-mobile')
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        assert not errors, errors
        print('Actual offline UI: mouse orbit, mobile, A/B, youth, all pose controls and deterministic seek OK.', flush=True)
        page.set_viewport_size({'width': 1450, 'height': 920})

    cards = []
    for id in range(5):
        click(f'[data-bird="{id}"]')
        name = page.locator('#newName').text_content().split(' · ')[1]
        if not args.gallery_only:
            assert name == results['individuals'][id]['name']
        tip = page.locator('#mark').text_content().split(' · ')[1]
        # Center on the crown shape. The second exposure is a full bill closeup.
        crest = capture(bird=id, w=472, h=296, center=[0, 1.435 if id>0 else 1.14, .08],
                        span=.838 if id>0 else .823, dir=[-1.14 if id!=2 else -.61, .16],
                        pose={'neck': .045, 'pitch': .090 if id!=2 else .03, 'upright': .10})
        beak = capture(bird=id, w=472, h=278, center=[0, 1.08, .948], span=.424, dir=[-1.54, .16],
                       pose={'neck': .05, 'pitch': .085, 'body': -.012, 'gape': .10})
        cards.append(f"""<article><header><h2>{id+1:02d} · {escape(name)}</h2></header>
        <img src="{crest}" alt="冠羽"><img src="{beak}" alt="喙的特写"><p>{escape(tip)}</p></article>""")
    gallery = """<!doctype html><meta charset="utf-8"><title>五只成鸟｜冠羽与喙痕</title><style>
      *{box-sizing:border-box}body{margin:0;background:#edf0e9;color:#193b39;font:18px sans-serif}
      body>header{padding:24px 48px;display:flex;align-items:baseline;gap:31px}
      h1{font:600 47px 'Noto Serif CJK SC',serif;margin:0;letter-spacing:.035em}
      section{display:grid;grid-template-columns:repeat(5,1fr);gap:14px;margin:0 20px}
      article{border:1px solid #b2beb6;background:#dce3dd;overflow:hidden}
      article>header{padding:14px 22px}h2{font:600 25px sans-serif;margin:0}
      img{display:block;width:100%;object-fit:contain;background:#e2e7e1}
      img[alt=冠羽]{background:#879a91}img+img{border-top:1px solid #b2beb6}
      p{margin:0;padding:16px 22px;font-size:19px}
      footer{margin:20px 48px;color:#4b6360}
      </style><header><h1>五只成鸟 · 冠羽与喙痕</h1><span>细节版同灯光实渲</span></header><section>"""
    page.set_viewport_size({'width': 2500, 'height': 920})
    page.set_content(gallery + ''.join(cards) + '</section><footer>上：冠羽身份　 / 　下：各自产生的喙沿磨亮、浅磕痕或泥印。幼羽不添白色长饰羽。</footer>')
    page.wait_for_function("Array.from(document.images).every(i=>i.complete&&i.naturalWidth===472)")
    page.screenshot(path=art / '夜鹭-五只成鸟-冠羽和喙痕.png', full_page=True)
    print('Five-identity evidence sheet.', flush=True)

    if args.young_baseline:
        page.set_viewport_size({'width': 1240, 'height': 854})

        def look(path):
            page.goto(path.resolve().as_uri())
            output = [digest()]
            click('[data-view=front]')
            output.append(digest())
            click('[data-pose=fan]')
            output.append(digest())
            return output

        assert look(args.young_baseline) == look(art / '夜鹭-幼羽与成羽-离线对照.html'), 'Prior young preview no longer matches'
        print('Original youth-vs-adult page: three actual canvas PNGs exactly match ef6532a.', flush=True)
    assert not errors, errors
    browser.close()
