# 《沿水》离线审片

本分支生成高画质整合 R1，无声音轨。它不是最终电影，也不以首帧的辨识度代替逐场检查。旧版全路线粗排固定在 `3c5107d55b007cb55545415b425bfd6051e625cc`，既未被覆盖，也未作为画质结论。导演分镜、接戏和画质检查分别见 [FEATURE-BEATS.md](FEATURE-BEATS.md) 与 [FEATURE-INTEGRATION-R1.md](FEATURE-INTEGRATION-R1.md)。

```sh
npm ci
npx tsc --noEmit
node scripts/feature-preview.mjs
node scripts/check-feature-route.mjs
node scripts/check-feature-terrain.mjs
```

产物：`artifacts/夜鹭-沿水-高画质整合-R1.html`。浏览器打开即可，断网可播、可拖动、可用 0.5×–3× 与章节跳转。默认在大屏将画布宽度推至 2560，阴影按 GPU 上限开到 4096×3072；这不是片源 2K/60 的测量，也没有导出 MP4。文件地址追加 `?review=1` 可以较低的分辨率/阴影采样看片；追加 `?classic-look` 可以回退到旧成鸟羽衣，同时间、镜头、地形、枝和褐羽均不变。

本版使用已审成人和褐羽、单个固定夕照方向、新桥脚翼和趾关节、湿岩反照和根部风动。真正分开三条会擦肩的走线，喙、石头和枝接触可取证。第二次敲击和其它场景的声音编排留在分镜中，没有做全路线混音。

浏览器联调 `python scripts/check-feature-offline.py` 需本机 Playwright/Chromium；用 `CHROMIUM_PATH` 指向 Chromium 可执行文件。脚本在低成本审片模式生成每场证据帧；默认高画质另查。这里的浏览器测试不外推到用户的设备性能。
