# 沿水 · A3 浅滩吞咽（试镜，未入正片）

冻结 A2：`f4c91793e3975d5f13daade3d517ca356bc03b7f`，页 SHA-256 `17f1ae109bfd2518b97d9a273e9e90d34ef08d205958fb584f5cd254dce3d7eb`。不覆盖 A2、不改相机、场景/脚步/其他鸟/配乐/时长。A3 与同刻 A2 共用旧片 00:46.80–00:56.80。独立页无声，默认 A3，支持 0.5× / 1× / 3×、拖动和同帧切换。

## 先对动作实拍

- [里斯本实拍夜鹭吞鲤五连拍，Jules Verne Times Two，CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Sequence_of_a_night_heron_(Nycticorax_nycticorax)_eating_a_carp_(Cyprinus_carpio),_Gulbenkian_Park,_Lisbon,_Portugal_(PPL3-Altered)_julesvernex2.jpg)。直接看了五格：斜/近竖直夹持鱼 → 开喙把鱼翻向里 → 抬头推进 → 喙边仅剩鱼尾 → 收喙，颈伸高稳定。原文件为连拍拼图，背景曾填补，没有可用的逐格时间码。参考姿态关系，不复刻这条鲤鱼的体积和抬颈角度。
- [Daniela Siel、Manuel Uribe 的智利亚成体实拍，Michael Haslam 文内的第一段](https://heron-sealion-ezkg.squarespace.com/blog/black-crowned-night-heron-twig-fishing)。解码到 25.191833 秒，粗看全片，再按 10 帧/秒复核第 6.9–9.2 秒；约 07.4–08.4 可见迅速起颈、再压回，但背向镜头且鱼/喙被遮，不把它当成能逐帧看清吞咽的录像。文章说明有吞食及随后取龙蜓，仅用于低姿态和姿势起落的参考。
- [Richard Dashnau，Brazos Bend，成体捕获大型暖口太阳鱼](https://www.rickubis.com/rick/brazbird6.html)（页面 04/15/2012 条目的 [124.69 秒原片](https://www.rickubis.com/rick/black_crowned_041412.mp4)）。可见鱼大时夹持与短调向；约 1:20 后带鱼离开，未拍到吞，排除作吞咽参考。
- 所有实拍仅做动作参考，缩图和原片不嵌入交付，也不提交外部素材。

## 动作范围

- 鱼沿长轴放大 14%、厚/宽加 10%，保持 A2 拾取点与受光。52.10 下喙入水 → 52.21 夹住 → 52.293 抬出水，三点不改。大小对比可停 52.79。
- 53.36 后一次调整：先将鱼从侧夹送为头先进喙，53.69–53.90 小段内移、短止；随后一次抬喙把鱼顺轴送入，喉下滚过一次短促形变。鱼网格不缩成零，不脱离嘴，尾部越过喙根之后才关闭显示。54.7 左右喉部回顺。
- A3 不是替代 A2 或新成片，只有实看觉得更自然才升级。

## A3 数值与复核

`node_modules/.bin/tsc --noEmit`、`node scripts/fishing-cut-a3.mjs`。生成 `artifacts/catch-a3/沿水-A3-捕鱼吞咽对比-10秒.html`。A2 不由该脚本写入。

`node scripts/check-fishing-cut-a3.mjs`：全窗口 601 组按 60 Hz 的 A2/A3 同位比较，503 组非吞咽时的褐羽头和喙完全一致，242 组 49 秒前/55 秒后全复原，镜头、脚、四只原鸟和水滴均相同。追加抓取段 180 Hz 检真实沙床，最近下喙约 +0.01875、鱼网格 +0.03313（场景单位）；鱼夹点与上下颚之间的偏差为零；鱼头进入后没有再次出喙。隐藏前最后可见时刻 54.33–54.348 内鱼体最大本地 z = -0.0733，已低于喙铰链的 z = 0.107 此模型位置。游离/倒拖及吞段关键时点另复核。几何校验不代替原机位实看。

换夹期 53.35–53.96 秒采 53 次，鱼壳到至少一侧喙表面的最近顶点距离上界为 0.000963。额外打开的是上喙空间，鱼靠下喙过渡，并非腾空。

`python scripts/check-fishing-cut-a3.py` 对离线 HTML `78fa28e7b0a5cd823aac717dd8495026b96b6d42f4bea910c3334f729ab3203b` 实际渲染 11 帧 544×306，A3 的 1× 依次观察 52.43 入水后带鱼、52.79 夹持、53.60 开喙调整、53.82 顺喙、54.08 递入、54.23 余尾、54.36 收喙、54.61 稳住。A3 反拖回 54.08 逐像素一致；A2 52.79 与已批准原页抓帧逐像素一致，另取 54.23 同刻对照。无 JS/网络错误。短样不能代表所用 Mac 的现场帧率或整片审美判定。

## A3b 局部回修

A3 首版源提交 `685979b168576d4e988d99da3998fa2b4811124e`、离线页 SHA-256 `78fa28e7b0a5cd823aac717dd8495026b96b6d42f4bea910c3334f729ab3203b` 原封保留。独立复审发现 53.60 的鱼腹投影与下喙外侧贴边，虽数值在接触，但看起来像稍微滑开。A3b 仅缩小 53.39–53.84 的第一次张角，53.52 起早点沿喙向里调整，让下喙边缘托住鱼；身体/头颈动作、鱼大小、52 秒捕捉和 54 秒后的吞咽不变。

补看 [Marc Plomp / Natuur Digitaal、Stichting Natuurbeelden，2007，CC BY-SA 3.0 NL，`Juveniele kwak`](https://commons.wikimedia.org/wiki/File:Juveniele_kwak-4961798.webm) 的原视频：13.50–18.50 秒按 8 帧/秒复核。约 13.5–16.5 秒幼鸟仍低伏，喙边有暗色猎物，约 16.75–17.5 秒短拉起颈并合喙，随后不再见于喙外。原档只称 prey，画面不足以确认鱼的种类。这段与里斯本连拍交叉提供动作参考，未把它嵌入版本。

A3b SHA-256 `04d12121530602e83d4c4c1f4493267160bc101af061b450db1cd9875a0a94bb`，对应 `node scripts/fishing-cut-a3.mjs` 生成的独立 `artifacts/catch-a3b/沿水-A3b-捕鱼换夹对比-10秒.html`。在该分支重跑 TypeScript、`node scripts/check-fishing-cut-a3.mjs` 601 组回归、180 Hz 真实床面检查与 53 组换夹几何支持，仍通过（喙壳距离上界 0.000801、鱼/喙最近沙床余量与 A3 相同）。此轮 `python scripts/check-fishing-cut-a3.py` 只复核四张 544×306 原速实帧 53.49 / 53.60 / 53.72 / 53.82，无网络请求或 JS 报错。A2 与 A3 均未覆盖，不修改正片/主干或代替用户选择。
