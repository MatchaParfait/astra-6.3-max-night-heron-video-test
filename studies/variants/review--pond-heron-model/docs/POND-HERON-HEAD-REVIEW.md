# 池鹭头形复核 · 旧新同机位

基线 `de6290d` 与 2K 旧入口 SHA-256 `33f11ae6aaeeaa6cb771f5a2d831f0749255528a3dab4de89defe044d772d7f5`。用户在同尺对照里觉得池鹭头扁。不是把它放大成夜鹭：先看原版正面/侧面/前斜，再核对成鸟繁殖羽实拍。目测侧面冠顶、眼喙夹角和枕部走向；不把不同焦距/姿态的画面误当头骨测绘。独立参考 Agent 与建模作者先比照片再动网格，复验冻结版本。

## 这次修订哪儿

1. 原版三段冠顶高度 1.550 / 1.552 / 1.552（局部雕塑坐标），侧面有一段几乎平直的帽檐，再向后猛转，和场景曝光无关。修改中后颅轮廓，使最高点向眉后移，只略抬顶，让冠弧过后脑顺回上颈。沿用池鹭横截面宽度，不改变两种鸟的头宽关系。
2. 原版看着眼靠上、嘴插得偏低。眼窝从壳面顺到下前，眼缘嵌入高光不过度，黄绿裸眼先从眉后搬到眼至喙根这段。上/下喙包络与长度不变，只将两个鼻孔收回喙壳。收薄颊下三角、下颌到上颈走平缓过渡，短饰羽同壳面跟随。
3. 仍是原繁殖羽配色、程序化细羽材质和资产装配，仅重新定位头部裸皮色区。翅、脚、小体型标尺、下颈至身体的非头部网格、夜鹭与赤麻鸭不改。两个候选都仍是池鹭一个生长期；不合入正片。

## 实拍核对

- Charles Lam [繁殖羽侧脸](https://commons.wikimedia.org/wiki/File:Summer_Look_(5658726939).jpg) 与 [斜前 Full Summer Look](https://commons.wikimedia.org/wiki/File:Full_Summer_Look_(3701755253).jpg)，[CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)；以及 uncle [繁殖成鸟站姿](https://commons.wikimedia.org/wiki/File:Chinese_pond_heron.jpg)，同许可。其原图已在原池鹭参考目录保存，见 `docs/POND-HERON.md`。这些画面对冠顶弧度、耳后轮廓、眼前裸肤接喙分区有直观依据。
- Dinkun Chen [照片 17 · 正侧](https://commons.wikimedia.org/wiki/File:Ardeola_bacchus_(17).jpg)、[照片 18 · 转头](https://commons.wikimedia.org/wiki/File:Ardeola_bacchus_(18).jpg)，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)；同地点同拍摄序列相隔 58 秒，无法鉴定是否同一只。两图作为不同角度补证，不取比例测绘。作者线程下载了原件作局部实看，未分发照片或改作贴图。原件 SHA-256 分别 `8996cc86a735e551cc28032bd9f66816f8e3871207d004bd1c624b6d668f4beb` 和 `bdf4333bd2ebb098305fdff566f3ef7c1ca1bae32ec1bd6419727ee276eba942`。
- 香港观鸟会 [识别图文](https://avifauna.hkbws.org.hk/species/0170/022900)只作图文佐证，不另存或打包受限图。研究对照不足以给出这个姿态真实颅宽的通用绝对数值。

## 使用与验证

```sh
node_modules/.bin/tsc --noEmit
node scripts/pond-heron-review.mjs
python scripts/check-pond-head.py
```

独立文件 `artifacts/沿水-池鹭头形-旧新对照.html`。切「原版头形 / 修订头形」时焦距、角度、灯光、标尺不变；「正侧近看」「前斜近看」可明确比较轮廓与眼喙关系。旧受审文件单独保留。审阅页面并不验证影片入镜。


## 冻结验收

- 最终文件 575187 B，SHA-256 `326694c86e804e73971ec3ff158affc2f88c98b17db943e585e417616399dd12`。实际离线 Chromium 2560 × 1440；原/改同预设切换、侧/正/前斜、两种灯、完全伸颈检查、鼠标拖转与滚轮缩放、恢复默认均通过；无外部请求、脚本或 WebGL 错误。A→B→A 或恢复默认不改变同状态帧像素。
- A 的默认侧面 2K 图与 de6290d 原 HTML 实帧 SHA-256 完全一致（`f6911de66ada40b392667e923e388deea2a5dcf0b7a0ccaafecb453d5e105fd9`）。在同尺度双物种侧面与正面，右半夜鹭全部像素相同。近看档只看池鹭，并保留同档旧新镜头。
- 默认姿势头顶峰值在局部 z 0.2336→0.3639，y 1.5561→1.5737。池鹭宽 0.5512、喙至尾 1.592843、夜鹭喙至尾 2.101197、47/62 标尺和脚底 y=0 各自如前。检验位串覆盖除头/上颈/连着的饰羽之外的躯干、折翼、腿脚及网格变换；旧新相同。没有凭照片宣称测出真正的厘米颅宽或角度。
- 非作者参考 Agent 实际对照正面、正侧、前斜、宽河段照明和轻伸颈实图后放行「头扁」修订。特写的虹膜下缘比部分实拍略贴近喙根，为不影响头形验收的微差；不是整片加鸟、运动或最终观感放行。
- 验收记在 `artifacts/proof-head-final/proof.json`，同目录 `03-profile-{A,B}.png`（正侧）和 `04-oblique-{A,B}.png`（前斜）为同焦距实际画布，A 旧、B 修订。
