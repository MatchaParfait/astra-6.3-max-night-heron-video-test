"""Smoke-test the shipped offline review; save deterministic transparent PNGs."""
from argparse import ArgumentParser
from base64 import b64decode
from pathlib import Path
from os import environ
from playwright.sync_api import sync_playwright
p=ArgumentParser()
p.add_argument('--browser',default=environ.get('CHROMIUM'))
p.add_argument('--output',type=Path,default=Path('artifacts/final-check'))
p.add_argument('--swiftshader',action='store_true')
args=p.parse_args()
root=Path(__file__).resolve().parent.parent
site=root/'artifacts'/'夜鹭-自然版三维审查.html'
assert site.is_file(),'Build the offline page: node scripts/model-preview.mjs'
args.output.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 flags=['--no-sandbox','--disable-dev-shm-usage']
 if args.swiftshader:flags+=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
 browser=p.chromium.launch(headless=True,executable_path=args.browser,args=flags)
 page=browser.new_page(viewport={'width':1200,'height':800})
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(site.as_uri(),wait_until='networkidle')
 page.wait_for_function("typeof window.inspectBird === 'function'")
 select=page.locator('#crest')
 assert select.locator('option').count()==5
 probes=set()
 for i in range(5):
  select.select_option(value=str(i))
  page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
  assert select.input_value()==str(i)
  probes.add(page.evaluate("()=>document.querySelector('canvas').toDataURL()"))
 assert len(probes)==5,'Expected five distinct real UI renders.'
 page.get_by_role('button',name='直立',exact=True).click()
 page.wait_for_function('document.querySelector("button[data-view=perch]").getAttribute("aria-pressed")==="true"')
 page.get_by_role('button',name='展翼',exact=True).click()
 assert page.locator('#wings').input_value()=='100'
 page.get_by_role('button',name='复位',exact=True).click()
 assert page.locator('#wings').input_value()=='0'
 def capture(name,**options):
  data=page.evaluate('(o)=>window.inspectBird(o)',options)
  (args.output/(name+'.png')).write_bytes(b64decode(data.split(',',1)[1]))
 for name,pose in [('low',{'neck':0}),('transition',{'neck':.5}),('extended',{'neck':1}),('upright',{'neck':0,'upright':1})]:
  capture(name,eye=[-6,.31,.018],aim=[0,.814,.410],span=2.21,width=1200,height=750,pose={'pitch':.115,**pose})
 for i in range(5):
  for view,eye in [('side',[-6,1.0,.0]),('threequarters',[-4.4,1.4,-3.5])]:
   capture(f'crest-{i}-{view}',bird=i,eye=eye,aim=[0,.938,.38],span=.94,width=660,height=465,pose={'neck':.035,'pitch':.11})
 assert not errors,errors
 browser.close()
print('Verified: launch offline; five distinct crest controls; upright, spread, reset; four body poses and ten crest renders.')
