# 一分钟连续渲染

59 秒、24 fps，共 1,416 张独立渲染；不使用静帧补段或镜头重排。采用已批准的运镜曲线，42 秒起仅改变同一路线速度，使 5 号停步与叼鱼在芦苇之后看得见；仍用原 59 秒表演时钟。先前四只的相机时钟及 2 / 4 号水花时间不变。片头沿用原片名、排版层次和淡出时间。采样请用新工作目录，不混用不同提交的帧。

```sh
npm ci
npm run build
node scripts/motion-review.mjs
# Linux 云机采用 SwiftShader。可选 CHROMIUM=/path/to/chromium。
python3 scripts/film-frames.py --smoke --fast --output out/film-smoke
WORKERS=2 bash scripts/film-run.sh out/film-720p
python3 scripts/film-finish.py out/film-720p --audio /path/to/aligned-59s.wav \
  --out artifacts/夜鹭-水边有五团东西.mp4
```

先安装 Playwright（`scripts/requirements.txt`）及其 Chromium 或提供已有程序，字体使用本机 Noto Serif / Sans CJK。水花同步后的实录立体声是独立输入；未指定 `--audio` 即输出无声视频。完整帧集核验、解码与媒体检查通过才公布。需要较小聊天附件，可用同一帧集再次合成，加 `--compact`，不必重渲。

续跑：用同一提交、相同内联 HTML 和相同设置，重新执行相同命令；每帧临时文件写完才原子改名，PIN.json 防止混帧。worker 数可变且区段互不重叠。若有进程仍在跑，勿复制启动。另用 `--range START STOP` 补半开区间中个别帧。不要编辑源码或重跑构建改变输出期间的固定内联 HTML。输出目录不入 Git。

## 2K / 60 fps 原生导出与离线预览

2560×1440、60 fps 的完整片长仍为 59 秒，整整 3,540 次 WebGL 绘制。
`node scripts/motion-review.mjs --film` 会生成 `artifacts/夜鹭-59秒离线预览.html`。
该 HTML 不需要网络或本地服务器，能播放和拖动；实时播放取决于浏览器性能。
原生导出时以第 k 帧的实际放映时间 k/60 绘制，不从较低帧率插帧或放大。

```sh
python3 scripts/film-frames.py --html artifacts/夜鹭-59秒离线预览.html \
  --width 2560 --fps 60 --output out/qhd60 --backend auto --headed --require-hardware
python3 scripts/film-finish.py out/qhd60 --audio /path/to/aligned-59s.wav \
  --out artifacts/夜鹭-水边有五团东西-2K60.mp4
```

在 macOS 可通过 `--browser "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`
选已有 Chrome，Windows 可指定已有 chrome.exe。硬件模式未能识别物理 GPU 时停止，
不静默降到软件渲染。云电脑如明确接受耗时，可用 `--backend swiftshader`、去掉
`--headed --require-hardware`，用 `--fast` 关闭 MSAA 而不改变分辨率、帧率、动态阴影。
不同浏览器版本、GPU 后端或导出设置应写到新目录，不与已渲帧混合。
