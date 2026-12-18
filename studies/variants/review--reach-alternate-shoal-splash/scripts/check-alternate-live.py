"""True release entry: seek, take a live RAF frame at three rates, preserve its pixels."""
from pathlib import Path
from hashlib import sha256
from playwright.sync_api import sync_playwright
import os,json
base=Path.cwd()
doc=(base/'artifacts/alternate-shoal/沿水-掠水衔银-12秒AB.html').resolve()
d=sha256(doc.read_bytes()).hexdigest()
assert d==os.getenv('EXPECTED_SHA',d)
clock="""(()=>{
 let t=1000,rs=[],i=0;
 Object.defineProperty(performance,'now',{value:()=>t});
 window.requestAnimationFrame=(cb)=>{rs.push([++i,cb]);return i};
 window.cancelAnimationFrame=(id)=>{rs=rs.filter(o=>o[0]!==id);};
 window.stepShot=(s)=>{t=s;const draw=rs;rs=[];for(const [,f] of draw)f(t);};
})()"""
bugs=[];network=[]
with sync_playwright() as p:
 binary=base.parent/'.render-tools/runtime/chromium'
 b=p.chromium.launch(executable_path=str(binary.resolve()) if binary.is_file() else None,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(offline=True,viewport={'width':568,'height':970})
 page.set_default_timeout(120000)
 page.add_init_script(clock)
 page.on('pageerror',lambda e:bugs.append(str(e)))
 page.on('console',lambda m:bugs.append(m.text) if m.type=='error' else None)
 page.on('request',lambda q:network.append(q.url) if q.url.startswith(('http:','https:')) else None)
 page.goto(doc.as_uri()+'?audit&review',wait_until='commit')
 page.wait_for_function("()=>!!window.shoalMovie&&document.querySelector('canvas')?.width===544",polling=250)
 j=page.evaluate("""()=>{
  const by=s=>document.getElementById(s), x=window.shoalMovie;
  const data=()=>by('screen').querySelector('canvas').toDataURL();
  const seek=(s)=>{by('scrub').value=String(s);by('scrub').dispatchEvent(new Event('input'));};
  const rate=s=>{by('rate').value=s;by('rate').dispatchEvent(new Event('change'));};
  const s0=6.3,s1=6.545,expect=x.sourceAt(s1,true),res=[];
  let when=1000;
  const info=()=>({pos:x.read().source,at:x.read().at,playing:x.read().playing});
  seek(s1);stepShot(when);
  const a=data(),seeked=info(),note=by('source-time').textContent;
  by('old').click();stepShot(when+=50);
  const old=data(),switchSource=info();
  by('rev').click();stepShot(when+=50);
  const cameBack=data()===a;
  for(const k of ['.5','1','3']){
   seek(s0);rate(k);stepShot(when+=50);
   by('play').click();stepShot(when+=1000*(s1-s0)/Number(k));
   const z={k,...info(),same:a===data()};
   by('play').click();stepShot(when+=50);
   z.pause=info();res.push(z);
  }
  seek(3.1);stepShot(when+=50);
  seek(s1);stepShot(when+=50);
  return {expect,note,seeked,switchSource,cameBack,different:a!==old,reverse:data()===a,res};
 }""")
 assert not bugs and not network,(bugs,network)
 assert j['different'] and j['cameBack'] and j['reverse'],j
 assert abs(j['switchSource']['pos']-j['expect'])<1e-8
 for r in j['res']:
  assert r['same'] and r['playing'] and abs(r['pos']-j['expect'])<1e-8 and not r['pause']['playing'],r
 b.close()
out=doc.parent/('proof-'+d[:10]);out.mkdir(exist_ok=True)
(out/'live.json').write_text(json.dumps({'sha256':d,**j},ensure_ascii=False,indent=2))
print(d,j)
