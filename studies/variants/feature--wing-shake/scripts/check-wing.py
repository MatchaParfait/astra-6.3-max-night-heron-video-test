"""Offline Chromium: contact, articulation and same-time canvas comparisons."""
from argparse import ArgumentParser
from hashlib import sha256
from os import environ
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
arg = ArgumentParser()
arg.add_argument('--browser', default=environ.get('CHROMIUM'))
arg.add_argument('--swiftshader', action='store_true')
arg.add_argument('--file', type=Path, default=root / 'artifacts' / '夜鹭-三梳抖翅-原速与局部慢放.html')
arg.add_argument('--stills', action='store_true')
arg.add_argument('--geometry-only', action='store_true')
args = arg.parse_args()
site = args.file.resolve().as_uri()
flags = ['--no-sandbox', '--disable-dev-shm-usage']
if args.swiftshader:
    flags += ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=args.browser, args=flags)
    page = browser.new_page(offline=True, viewport={'width': 1050, 'height': 720})
    failures = []
    page.on('request', lambda r: failures.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
    page.on('pageerror', lambda m: failures.append(str(m)))
    page.on('console', lambda m: failures.append(m.text) if m.type == 'error' else None)
    page.goto(site + '?audit')
    assert not failures, failures
    stats = page.evaluate("""() => {
        const {pose,heron,wingPhysicalTime,wingPose}=wingAudit;
        const root=heron.root, ground=heron.head.parent, pivot=[], p=root.position.clone();
        ground.traverse(m=>{if(m.children.length===3&&m.children[0].morphTargetInfluences?.length)pivot.push(m)});
        const feet=ground.children.filter(m=>m.children.length===8&&m.children.every(p=>p.isMesh));
        const plume=heron.head.getObjectByName("Nape Plumes").children;
        const bill=heron.head.children.find(m=>m.isMesh);
        const material=bill.material;
        const sample=(m,i)=>m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld).clone();
        const claws=feet.flatMap(f=>f.children.filter((m,i)=>i%2===1));
        const points=()=>claws.map(m=>sample(m,m.geometry.attributes.position.count-1));
        pose(-.1);
        const pads=points(),wingGeo=pivot.map(q=>q.children.map(m=>m.geometry));
        const rate=[0,.4,2.8,3.4].map(wingPhysicalTime);
        const detailed=Boolean(pivot[0].children[2].material.roughnessMap);
        let planted=0,step=0,maxAir=0,tipMin=99,wingMin=99,xMin=99,maxDelta=0,
            primaryClearance=99,maxHeight=0,minDelta=99,maxRoll=0,previous=null,arc=0,crest=0;
        const trace=[];
        for(let i=-10;i<=202;i++){
            const t=i/100;
            pose(t);
            if(bill.material!==material)throw Error('Bill material changed');
            const h=wingPose(t).hop,anchors=points();
            if(h===0){
                planted++;
                anchors.forEach((v,j)=>step=Math.max(step,v.distanceTo(pads[j])));
            }
            if(h>0&&(i===-10||wingPose(t-.01).hop===0))arc++;
            maxAir=Math.max(h,maxAir);
            tipMin=Math.min(tipMin,...anchors.map(v=>v.y-root.position.y));
            const tracked=[];
            for(const q of pivot){
                const side=q.parent.scale.x;
                for(const m of q.children){
                    if(!m.visible)continue;
                    for(let k=0;k<m.geometry.attributes.position.count;k+=13){
                        m.getVertexPosition(k,p).applyMatrix4(m.matrixWorld);
                        wingMin=Math.min(wingMin,p.y-root.position.y);
                        maxHeight=Math.max(maxHeight,p.y-root.position.y);
                        xMin=Math.min(xMin,side*p.x);
                    }
                }
                const fan=q.children[2];
                // Primary 8, final row of its own 32x17 patch, centre.
                if(fan.visible){
                    tracked.push(sample(fan,19*32*17+31*17+8));
                    for(let j=12;j<22;j++){
                        const tip=sample(fan,j*32*17+31*17+8);
                        primaryClearance=Math.min(primaryClearance,side*tip.x);
                    }
                }
            }
            if(tracked.length===2&&t>.47&&t<.93){
                const delta=tracked[0].y-tracked[1].y;
                maxDelta=Math.max(maxDelta,delta);minDelta=Math.min(minDelta,delta);
                if(previous)maxRoll=Math.max(maxRoll,previous.distanceTo(tracked[0]));
                previous=tracked[0];
            }
            if(t>1.4)crest=Math.max(crest,Math.abs(plume[2].rotation.z));
            if([25,48,65,78,87,108,150,195].includes(i))trace.push([
                t,...tracked.map(v=>+v.y.toFixed(4)),+h.toFixed(4),+plume[2].rotation.z.toFixed(4)]);
        }
        const restored=pivot.every((q,i)=>q.children.every((m,j)=>m.geometry===wingGeo[i][j]));
        return {samples:213,detailed,rate,planted,step,arc,maxAir,tipMin,wingMin,xMin,primaryClearance,
            maxHeight,minDelta,maxDelta,maxRoll,crest,restored,trace};
    }""")
    print(stats, flush=True)
    assert not failures, failures
    assert all(abs(a-b) < 1e-9 for a,b in zip(stats['rate'], [0,.24,.72,1.08]))
    assert stats['step'] < 1e-6 and stats['arc'] == 1 and stats['maxAir'] > .2
    assert stats['tipMin'] > -.001 and stats['wingMin'] > .05
    assert stats['primaryClearance'] > .12
    assert stats['minDelta'] < -.03 and stats['maxDelta'] > .03
    assert stats['crest'] > .002 and stats['restored']
    if args.geometry_only:
        browser.close()
        raise SystemExit(0)
    if args.stills:
        page.set_viewport_size({'width':1680,'height':1050})
        for name,clock in [('triad',.655),('downstroke',.827),('recoil',1.246)]:
            page.evaluate('p=>wingAudit.seek(p)',clock)
            page.screenshot(path=root / 'artifacts' / ('wing-'+name+'.png'))
        page.set_viewport_size({'width':1050,'height':720})
    page.goto(site)
    assert not failures, failures

    def pixels():
        return sha256(page.locator('canvas').evaluate('e=>e.toDataURL()').encode()).hexdigest()

    page.locator('#play').click()
    page.wait_for_function("Number(document.querySelector('#seek').value)>80 && Number(document.querySelector('#seek').value)<2100")
    page.locator('#play').click()
    page.locator('#seek').fill('3215')
    first = pixels()
    page.locator('[data-time=real]').click()
    assert first == pixels(), 'Real-time button jumped in physical time'
    page.locator('[data-time=slow]').click()
    assert first == pixels(), '0.2x button jumped in physical time'
    page.locator('[data-time=ramp]').click()
    page.locator('#seek').fill('5140')
    assert first != pixels()
    page.locator('#seek').fill('3215')
    assert first == pixels(), 'Reverse seek was not deterministic'
    page.locator('[data-take=old]').click()
    assert first != pixels()
    page.locator('[data-take=new]').click()
    assert first == pixels(), 'Returning from the old take changed the new one'
    for view in ('feet', 'back', 'front'):
        page.locator('[data-view='+view+']').click()
        assert first != pixels()
    page.locator('[data-view=hero]').click()
    assert first == pixels()
    page.mouse.move(380,300)
    page.mouse.down()
    page.mouse.move(495,372)
    page.mouse.up()
    assert first != pixels()
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate("document.body.scrollWidth<=innerWidth")
    assert not failures, failures
    print('Offline, no external requests, no page/console errors, playback, scrub, comparison, orbit and controls passed.')
    browser.close()
