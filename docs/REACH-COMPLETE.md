# 沿水 · 私下审阅单文件

从 R3.5 表演版另存。相机、曲线、三来客、时间轴和片长保持一致。只在构建时引入四鸟实录长混音；它含桥下近声，完整版不构建旧的局部 WAV。R3.5、R3.4b 是独立可回退的视觉版，没有四鸟长混音。不要把外置 MP3、完整 HTML、原录音或授权附件提交到 Git，也不公开分发这个审阅包。

构建前校验音轨 SHA-256 为 59b312089917f41c9916c3e43ab6bc77674e90777e69f994bd41d1c1f962b34b。用 `REACH_SOUND_MP3="本地四鸟全长声场.mp3" node scripts/reach-preview.mjs --complete`。输出 `artifacts/夜鹭-沿水-完整版.html`。署名和许可是与该文件一同交付的外部附件，不写入画面。此混音按用户确认仅限非商业用途。

第一个手动播放启用声音，静音记住本次页面内的选择；拖动或点定格立即暂停，播放时按原片时钟对齐。显示时长 04:41，不能根据 MP3 封装时长 281.04 秒重采样、拉伸或偏移。听声起点：1:28、3:04、4:17，池鹭及白鹭鸣声刻意在画外。验证受控时间下原机位画面，以及真实时间与真实 MP3 的变速、拖动、切换、静音、片末及重播。抽查软件渲染图不代表用户硬件上的帧率。

## 可复验的播放控制

完整版使用浏览器已解码的媒体时间决定画面位置，不将慢镜所用的二次变速套到声音上。普通延迟自然追到音频位置；一次阻塞超过 650 ms 时，保留最多 150 ms 的真实动作推进，把唯一声源重新对齐，不让一次卡顿跳过整拍。切去后台会暂停，静音不切断媒体时钟。若浏览器无法解码，保留静音画面的计时回退和错误提示。

- 历史动作版：在 fb4114a 上运行 `node scripts/reach-preview.mjs --r35`，再用 `REACH_PATCH=35 REACH_REFERENCE=artifacts/r34b-final/proof.json python scripts/check-reach-r34.py [赤麻鸭批准图]` 对照已过的 d4b722c 版本。若无历史目录可省略 REACH_REFERENCE；原桥脚 WAV 仍按 docs/BIRD-STAGING.md 提供。
- 完整版：在本分支运行开头的构建命令；`REACH_SOUND_MP3="本地四鸟全长声场.mp3" REACH_REFERENCE=artifacts/r35-final/proof.json python scripts/check-reach-complete.py`。使用 Python Playwright / Pillow，并设置 CHROMIUM_PATH。可指定 `--transport` 只跑播放器、媒体与跳转，不重画高分辨率锚点。
- `check-reach-complete.py` 通过用户播放器控制真实时间下的 MP3，传输测试阶段不为每个回调绘图；独立画面阶段在同一文件的原机位上按给定时码显式绘制，不伪称 60 fps 满速播完或在 Mac 上实测。
- 交付时使用《夜鹭-沿水-完整版-独立署名与许可.txt》附件（SHA256 bb9007a73e438f95547d439b9bd37696ecacfaea62aafd610ff691dbfbc53c47），只对应 V2 四鸟长混音。单文件 HTML SHA256 4b27ab345201b41898ce520a87438b099b1f143eb982cd2869ac6d8a0dbf69bf。
