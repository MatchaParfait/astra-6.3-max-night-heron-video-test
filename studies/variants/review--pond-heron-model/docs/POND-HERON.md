# 《沿水》｜池鹭（Ardeola bacchus）繁殖羽独立模型

## 任务门槛

- 唯一阶段：成鸟繁殖羽。将原来的夜鹭作同一世界标尺与同机位参考，用一次站姿对照和可旋转近看审阅，不改正片或赤麻鸭。先独立修掉明显的羽片穿插、喙脑连接错层、支撑脚悬空等问题。
- 核查站姿较细头颈和占比更长的匕首形黄黑喙、黄虹膜与裸露眼先、酒栗红头胸、灰蓝黑的细长披羽搭在白翼外、浅色腹与短白尾、趾比例。翼为真实折叠结构，不因灰蓝背肩给整个翼染蓝；不做其他季相。
- 47 cm 对 62 cm 是参考个体的全长约 0.758，而不是等比缩小夜鹭或保证两个骨架任何姿势的投影比。两只鸟用同一个摄影缩放和灯，脚都在 Y=0；测喙尖到尾端的三维距离单独验收，并注明不按腿高锁比例。
- 验收入口是离线单页：同光同机位正/侧/背侧，查看头喙和折白翼，再测实际鼠标旋转、缩放、恢复与页面断网可播；独立审过再给用户。模型预览不等于全片合入。

## 实拍与尺度

香港观鸟会[池鹭识别](https://avifauna.hkbws.org.hk/species/0170/022900)：全长 42–52 cm、相对大的喙和脚；[香港湿地公园](https://www.wetlandpark.gov.hk/en/biodiversity/beauty-of-wetlands/wildlife/ardeola-bacchus)核对酒红头颈、灰蓝背和白腹。康奈尔[夜鹭体长](https://www.allaboutbirds.org/guide/Black-crowned_Night_Heron/id)：58–66 cm。eBird 此次访问失败，不作为看过的证据。

以下在不提交的 `artifacts/refs/` 保留原图，仅在本地看结构和光色；不将图像剪贴、投影或嵌入网页。未做照片改作或分发。

| 原图 / 作者 | 许可 | 作为何种观察及本地 SHA-256 |
|---|---|---|
| [Chinese pond heron](https://commons.wikimedia.org/wiki/File:Chinese_pond_heron.jpg) / uncle | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | side.jpg，繁殖成鸟高站姿、灰蓝披羽及线条、白腹、脚趾。729f57dcfa11e0a372573764441472f363618d229684e8630d330a26d2d75b52 |
| [Chinese Pond Heron, Mai Po](https://commons.wikimedia.org/wiki/File:Chinese_Pond_Heron_(Ardeola_bacchus)_(5780798814).jpg) / Thomas Brown | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | mai-po.jpg，繁殖羽侧面、灰色披羽悬在白折翼上方、眼位、薄颈弯曲。5171f9258a2979fdc51024b1cffa1c6b98474dbbf9986e8a31b4d0cf2745ad96 |
| [Full Summer Look](https://commons.wikimedia.org/wiki/File:Full_Summer_Look_(3701755253).jpg) 与 [Summer Look](https://commons.wikimedia.org/wiki/File:Summer_Look_(5658726939).jpg) / Charles Lam | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | summer.jpg 正面偏侧、胸前黑红羽缘。87c430f48ccaf1855b036582df8db207b653fe807ead1012c0ce5be3158e0b2e；summer2.jpg 同季近头，微绿裸眼先、黄虹膜、上下喙接缝、额和下颌羽的交界。ece37732f2d265d25b0ce9733b10c0be075b869c0876ad3d015e115a1aecb8f5 |
| [Flying](https://commons.wikimedia.org/wiki/File:Flying_(6455992187).jpg) / Charles Lam | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | flying.jpg 非繁殖羽展翅，仅对照白飞羽与重叠方向；不用于此模头颈和喙色。0a1c799e5e738c004274af6a4fe714c4fecb8bc58ca4723f93bbc65bd06e55d6 |

另排除已查阅的非繁殖羽脸部参考：[Calling](https://commons.wikimedia.org/wiki/File:Calling_(5586971035).jpg)、[Head On Ardeola bacchus](https://commons.wikimedia.org/wiki/File:Head_On_Ardeola_bacchus.jpg)，均 Charles Lam，[CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)；它们不为该模型提供脸色纹样。

## 建模与退修

- `src/pond-heron.ts` 是可复用 Three.js 资产。纵向手工连续放样从短白尾进到胸腹、喉和额；其独立的白翼盖羽和深色披羽共 182 片实体羽片，再加贴颈窄饰羽。纹理由代码生成，2048 × 1536 独立的连续身体色场、漫反射和起伏，翼羽代码以共享羽轴/羽枝图集约定作细节，但白翼、尾、肩形和色块均不使用现成夜鹭几何。实际实例的整体比例通过喙至尾测量绑定到公共世界标尺。
- 裸眼先、金色虹膜、喙尖暗带、鼻孔、上下喙和足的鳞片、细长趾与爪分别成立体结构。脚下以同地板的实际接触点归零，不拿贴图影子假装同比。
- 旧稿明显的离体饰羽，在正侧及头喙近照中可见几根垂下的硬条；修成与后颈共用表面坐标、仅羽尖浮出。翼羽缩小交叠台阶和背线边缘，并加入不规则的羽枝法线。将过亮的眼缘压小、把腿部与腹交界修为羽裹层。终检核对了正、侧、背侧、局部头喙和轻伸颈实图。
- 参考夜鹭是现有 R3.3 的成年「双白」，应用已选的「细羽微光」，仅在审阅页设置站姿。默认中性灯和右侧同用同灯；「宽河段灯光」复用室外 key 色、方向、亮度和半球填光，不代表模型放入正片原场景。

## 验证方式

```sh
node_modules/.bin/tsc --noEmit
node scripts/pond-heron-review.mjs
python scripts/check-pond-heron.py
```

测试需 Playwright、可运行 WebGL2 的 Chromium，可设 `CHROMIUM_PATH`。离线 HTML 只含场景、网格和程序纹理，不联网载图，未生成视频，也未改正片或赤麻鸭。此验收不声称验证飞行、行走或用户设备帧率。

- 试演文件 572847 B：`artifacts/沿水-池鹭繁殖羽-体型对照.html`；SHA-256 `33f11ae6aaeeaa6cb771f5a2d831f0749255528a3dab4de89defe044d772d7f5`。
- 样本在同一个正交相机的 2560 × 1440 画布，两侧各 1280 × 1440；基准三维近似全长：池鹭 1.592843，夜鹭 2.101197，比例 0.7580645，脚下 y 均为 0。随单看的轻展颈，喙尾三维距离改变而脚下不动；默认 47 cm 只标记参考姿态，不替每个姿势标记同长度。
- 实际控件验收：正面/背侧/头喙、两种照明、鼠标拖转、滚轮变焦及轻展颈；两种回到默认方法的 2K 画布像素相同，`01-same-scale.png` 与 `08-reset.png`、`10-neck-reset.png` 同哈希。430 CSS 像素窗口可上下按同尺展示。离线无网络、程序、WebGL 错误。
- 实帧及详细元数据位于 `artifacts/proof-pond/`（不提交大图）。小样没有完整版 R3.3 的整片内容；源码留在独立分支，不自动合入。

总负责人在相同冻结文件的实际画布上独立审过同尺侧、正、背侧，头喙，两种灯和轻展颈；通过这一站姿模型的小样。未声称已经过影片环境与动作集成验收。
