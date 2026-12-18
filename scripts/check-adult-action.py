"""Exercise the standalone file:// action review, not a movie encoder."""
from base64 import b64decode
import io
import json
import os
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent.parent
target = here / "artifacts/夜鹭-伏走与骤舞-离线动作小样.html"
out = here / "artifacts/adult-action-check"
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH", str(here.parent / ".render-tools/runtime/chromium")),
        args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader", "--disable-dev-shm-usage"],
    )
    ctx = browser.new_context(offline=True, viewport={"width": 826, "height": 645})
    page = ctx.new_page()
    faults, remote = [], []
    page.on("pageerror", lambda e: faults.append(str(e)))
    page.on("request", lambda r: remote.append(r.url) if r.url.startswith(("http:", "https:")) else None)
    page.goto(target.as_uri()+"?review=1", timeout=180_000)
    page.wait_for_function("()=>!!window.adultActionReview", timeout=60_000)
    assert page.locator("#rate").input_value() == "1"
    report = page.evaluate("""()=>{
      const {probe,limits,contacts,takeoff}=adultActionReview;
      const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
      return [0,1].map(kind=>{
        let last,slip=0,error=0,clearance=Infinity,frames=0,crop=0,maxSpeed=0;
        for(let i=0;i<=Math.floor(limits[kind]*60);i++){
          const p=probe(kind,i/60);
          for(const [k,f] of p.feet.entries()){
            const old=last?.feet[k];
            if(f.planted&&old?.planted)slip=Math.max(slip,gap(f.position,old.position));
            error=Math.max(error,f.error);clearance=Math.min(clearance,f.above);
          }
          const margin=p.image.reduce((m,pos)=>Math.max(m,Math.abs(pos[0]),Math.abs(pos[1])),0);
          crop=Math.max(crop,margin);
          if(last)maxSpeed=Math.max(maxSpeed,60*gap(p.root,last.root));
          frames++;last=p;
        }
        const t=kind===0?2.18:1.329,first=probe(kind,t,true);
        probe(1-kind,1.39,true);probe(kind,limits[kind],false);
        if(JSON.stringify(first)!==JSON.stringify(probe(kind,t,true)))throw Error('Rewind changed the pose');
        const touched=contacts[kind].map(c=>[c.at,c.side,[c.point.x,c.point.y,c.point.z]]);
        const firstContact=touched[kind===0?0:1];
        const firstK=firstContact[1]<0?0:1,tap=firstContact[0];
        if(!probe(kind,tap+1e-6).feet[firstK].planted||probe(kind,tap-.007).feet[firstK].planted)
          throw Error('Contact did not occur at the exported time');
        return {frames,slip,error,clearance,crop,maxSpeed,touched, ...(kind===0?{
          firstToeTravel:gap(probe(kind,1.45).feet[firstK].position,probe(kind,tap).feet[firstK].position),
          leadBeforeWeight:gap(probe(kind,1.45).root,probe(kind,tap).root),
          weightAfter:gap(probe(kind,tap).root,probe(kind,tap+.3).root),
        }:{takeoff})};
      });
    }""")
    for result in report:
        assert result["error"] < 1e-9 and result["slip"] < 1e-9, result
        assert result["clearance"] > .015 and result["crop"] < .97, result
    assert report[0]["firstToeTravel"] > 1.8*report[0]["leadBeforeWeight"], report[0]

    def grab(kind, t, blur=False):
        data = page.evaluate("([k,t,b])=>adultActionReview.frame(k,t,b)", [kind, t, blur])
        return Image.open(io.BytesIO(b64decode(data.split(",")[1]))).convert("RGB")

    for kind, times in enumerate(([0.64, 1.72, 1.95, 2.22, 2.55, 4.81, 5.56, 8.82, 11.18, 12.75],
                                  [.65, 1.023, 1.181, 1.268, 1.33, 1.42, 1.48, 1.55, 1.686, 2.47])):
        sheet = Image.new("RGB", (644, 5*197), "#242b25")
        labels = ImageDraw.Draw(sheet)
        for i, t in enumerate(times):
            pic = grab(kind, t, kind==1)
            pic.save(out/f"action-{kind}-{t:05.3f}.jpg", quality=92)
            pic.thumbnail((318, 171))
            # Contact sheet in pairs makes the foot positions easy to compare.
            x=(i%2)*322
            row=i//2
            sheet.paste(pic, (x, row*197))
            labels.text((x+12, row*197+175), f"{t:.3f} s   {'dance' if kind else 'stalk'}", fill="#ece5cd")
        sheet.save(out/f"contact-{kind}.jpg", quality=93)
    no=grab(1,1.34)
    yes=grab(1,1.34,True)
    bbox=ImageChops.difference(no,yes).getbbox()
    assert bbox and (bbox[2]-bbox[0])*(bbox[3]-bbox[1])<no.width*no.height*.15, bbox
    assert ImageChops.difference(grab(1,2.3),grab(1,2.3,True)).getbbox() is None
    no.save(out/"dance-no-tip-trail.png")
    yes.save(out/"dance-tip-trail.png")
    report.append({"blurPixelBox":bbox,"raster":[no.width,no.height]})
    # Use the same real controls as the user, not a synthetic pose-only check.
    page.locator("#dance").click()
    assert page.locator("#blur").is_visible() and page.locator("#blur").is_checked()
    page.locator("#scrub").evaluate("""e=>{e.value=1.34;e.dispatchEvent(new Event('input'))}""")
    assert page.locator("#time").inner_text().startswith("1.34")
    page.locator("#blur").uncheck()
    page.get_by_role("button",name="播放",exact=True).click()
    page.wait_for_function("parseFloat(document.querySelector('#time').value)>1.49", timeout=20_000)
    page.locator("#stalk").click()
    assert not page.locator("#blur").is_visible()
    page.locator("#rate").select_option("3")
    page.locator("#scrub").evaluate("""e=>{e.value=12.62;e.dispatchEvent(new Event('input'))}""")
    page.get_by_role("button",name="播放",exact=True).click()
    page.get_by_role("button",name="重播",exact=True).wait_for(timeout=20_000)
    assert not faults and not remote, (faults, remote)
    (out/"contact-report.json").write_text(json.dumps(report,indent=2))
    print("Offline playback 1×/3×, rewind, tip A/B, 60 Hz foot contacts and framing:", json.dumps(report))
    browser.close()
