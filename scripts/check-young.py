"""Offline UI, reproducibility and optional legacy adult regression (actual WebGL)."""
from argparse import ArgumentParser
from pathlib import Path
from os import environ
from hashlib import sha256
from playwright.sync_api import sync_playwright

ap = ArgumentParser()
ap.add_argument('--browser', default=environ.get('CHROMIUM'))
ap.add_argument('--swiftshader', action='store_true')
ap.add_argument('--adult-baseline', type=Path, help='Original 68ae83b model-preview HTML')
args = ap.parse_args()
out = Path(__file__).resolve().parent.parent / 'artifacts'
site = out / '夜鹭-幼羽与成羽-离线对照.html'
assert site.exists(), 'Run node scripts/young-preview.mjs'
flags = ['--no-sandbox', '--disable-dev-shm-usage']
if args.swiftshader:
    flags += ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=args.browser, args=flags)
    page = browser.new_page(viewport={'width': 2048, 'height': 1110}, offline=True)
    failures = []
    page.on('pageerror', lambda error: failures.append(str(error)))
    page.on('request', lambda request: failures.append(request.url) if request.url.startswith(('http:', 'https:')) else None)
    page.goto(site.as_uri())

    def settle():
        page.wait_for_function("document.querySelector('main').dataset.ready === 'true'")
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        assert not failures, failures

    def shot(name):
        settle()
        page.screenshot(path=out / (name + '.png'))
        print(name, flush=True)

    def digest():
        settle()
        return sha256(page.locator('canvas').evaluate('(c)=>c.toDataURL()').encode()).hexdigest()

    def click(selector):
        page.locator(selector).click()
        settle()

    def seek(value):
        page.locator('#neck').fill(str(value))
        settle()
        assert page.locator('#length').text_content() == f'{value}%'

    shot('夜鹭-幼羽与成羽-并排')
    initial = digest()
    page.set_viewport_size({'width': 1380, 'height': 810})
    click('[data-view=side]')
    shot('young-side')
    click('[data-view=front]')
    shot('young-front')
    click('[data-view=face]')
    shot('young-head')
    click('#solo')
    assert page.locator('#adult').is_hidden()
    click('[data-view=side]')
    click('[data-pose=upright]')
    seek(41)
    shot('young-neck')
    before = digest()
    seek(82)
    assert before != digest()
    seek(41)
    assert before == digest(), 'Repeated seeking did not return the original pixels'
    click('[data-pose=reach]')
    assert page.locator('#neck').input_value() == '100'
    shot('young-reach')
    click('[data-pose=fan]')
    shot('young-open')
    before = digest()
    page.mouse.move(390, 344)
    page.mouse.down()
    page.mouse.move(521, 383)
    page.mouse.up()
    assert digest() != before, 'Mouse rotation did not alter pixels'
    page.set_viewport_size({'width': 2048, 'height': 1110})
    click('#reset')
    assert page.locator('#adult').is_visible()
    assert initial == digest(), 'Reset did not return original pixels'
    page.set_viewport_size({'width': 390, 'height': 844})
    shot('young-mobile')
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    assert not failures, failures
    print('Offline, compare, portrait, scrub, reset and manual orbit OK.', flush=True)

    if args.adult_baseline:
        page.set_viewport_size({'width': 960, 'height': 640})
        def adult_hashes(path):
            page.goto(path.resolve().as_uri())
            page.wait_for_function("typeof window.inspectBird === 'function'")
            poses = [
                {'neck': 0, 'body': -.035, 'pitch': .093},
                {'neck': 1, 'pitch': .825, 'body': -.012},
                {'neck': .39, 'upright': .81, 'pitch': .135},
                {'neck': .08, 'wings': 1, 'pitch': .115},
                {'neck': .18, 'gape': .57, 'step': .29, 'fish': 1},
            ]
            result = []
            for i, pose in enumerate(poses):
                options = {'bird': i, 'pose': pose, 'eye': [-6, .55, .98], 'aim': [0, .81, .35],
                           'span': 2.40, 'width': 864, 'height': 562}
                if i == 3:
                    options.update({'eye': [1.6, 4, -6], 'span': 3.82})
                result.append(sha256(page.evaluate('(o)=>window.inspectBird(o)', options).encode()).hexdigest())
            return result
        expected = adult_hashes(args.adult_baseline)
        actual = adult_hashes(out / '夜鹭-自然版三维审查.html')
        assert not failures, failures
        assert expected == actual, (expected, actual)
        print('Five adult specimen/pose pairs match exact baseline canvas PNG bytes:', actual)
    browser.close()
