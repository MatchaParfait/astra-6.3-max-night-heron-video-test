"""Capture the requested static study angles from the standalone local HTML.

Usage: python scripts/capture-reach-study.py HTML CHROMIUM OUTPUT [viewIndex ...].
This is an offline Playwright check, not a renderer for the film.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64
import os
import sys

pagepath = Path(sys.argv[1]).resolve().as_uri()
browserpath = str(Path(sys.argv[2]).resolve())
out = Path(sys.argv[3]).resolve()
indices = list(map(int, sys.argv[4:])) or list(range(9))
out.mkdir(parents=True, exist_ok=True)
errors = []
modes = os.environ.get("REACH_CAPTURE_DETAIL", "block,art").split(",")
width = int(os.environ.get("REACH_CAPTURE_WIDTH", "998"))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=browserpath, args=[
        "--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle",
        "--use-angle=swiftshader", "--disable-dev-shm-usage",
    ])
    page = b.new_page(viewport={"width": width, "height": round(width*.72)}, offline=True, device_scale_factor=1)
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda m: errors.append(str(m)))
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith(("http:", "https:")) else None)
    for detail in modes:
        page.goto(f"{pagepath}?detail={detail}&view={indices[0]}", wait_until="domcontentloaded", timeout=120_000)
        page.wait_for_function("window.reachTerrainStudy && document.querySelector('#screen').dataset.ready==='true'", timeout=120_000)
        if errors:
            raise SystemExit("\n".join(errors))
        # Canvas capture, not a video encode. The study tool returns the exact
        # XYZ knots used in each view, separately retained for review.
        for i in indices:
            shot, img, wh = page.evaluate("""i=>{
                const studio=window.reachTerrainStudy, shot=studio.setView(i), canvas=document.querySelector('canvas');
                return [shot,canvas.toDataURL('image/jpeg',.93),[canvas.width,canvas.height]];
            }""", i)
            assert min(wh) > 200
            (out / f"{detail}-{i:02}.jpg").write_bytes(base64.b64decode(img.split(",")[1]))
            print(detail, i, wh, shot["eye"], "→", shot["target"], flush=True)
    # Exercise the same change event as selecting an angle by hand.
    page.select_option("#views", "5")
    assert "内湾" in page.locator("#caption").inner_text()
    b.close()
if errors:
    raise SystemExit("\n".join(errors))
