# 《沿水》｜赤麻鸭单镜试演 · R3.3 旁支

## 放行前的检查项
基线 d5942dc，成片入口 SHA-256 b942ef5812da4ee3d6909f50d8e522f5c6d14962ba414c103a76e8b97425dc47。只制作 03:15–03:22 独立静音小样，入口停在用户截图的 03:18.64。不开新镜头、不改夜鹭、桥脚声、原有浮游夜鹭或 281 秒成片。近看机位只在模型审阅中出现。
- 先看侧游、折翼、正面实拍，再定模型。黑窄颈环的雄鸟，淡头、黑喙及蹼、低胸高尾，折起的赤褐肩羽不能直接画成飞行时的大白翼。头颈和胸腹必须一体，不要立着的球和鞋底。
- 与同景成鹭核对实物长度、身体宽度、画布投影，不以缩模代替景深。核查前景、岸线和头部可见性。水面只允许一只赤麻鸭，不遮挡原表演。
- 复用原片水面倒影和时间，脚后压水、收蹼、滑行、躯干与稳头不应完全同步。水纹必须随行并从已划水处扩散；倒拖不改变姿势。核查起止前后时刻是否有突然出现的模型。
- 最终离线页测试同帧原画/试演、1×、3×、倒拖、近看拖动、2560×1440 和较小画布；实帧和数据均检查。记录未测试项；请未写补丁者另审，不合正式片。

## 资料与授权
香港观鸟会 [赤麻鸭](https://avifauna.hkbws.org.hk/species/0010/000900)及 [BirdNET+](https://birdnet.cornell.edu/taxonomy/species/Tadorna%20ferruginea)：全长 58–70 cm，成雄的淡头和橙褐体羽之间可见黑颈环。康奈尔 [夜鹭](https://www.allaboutbirds.org/guide/black-crowned_night-heron/id)：58–66 cm。全长不是两者同一姿态的躯干长或高度；片中标尺为艺术校准，不据此宣称体积或游速实测。Macaulay/eBird 入口未成功打开，不作为已观看的依据。以下照片已下载至不提交的 artifacts/refs 并实际查看。只看轮廓与结构，不采样作贴图或打包照片；本地原文件未修改。

|本地名、原作与创作者|许可|用途及 SHA-256|
|---|---|---|
|lesbos.jpg · [Casarca - Ruddy Shelduck - Tadorna ferruginea](https://commons.wikimedia.org/wiki/File:Casarca_-_Ruddy_Shelduck_-_Tadorna_ferruginea.jpg) · Bouke ten Cate|[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)|希腊莱斯沃斯岛水库的雄鸟侧泳，胸吃水、淡头、深尾、分层赤褐肩羽及折翼末端。a418cbfc176ebed7eb4047003690fdf39347e46e3327fb0b009edbeee7056040|
|male.jpg · [Male Ruddy Shelduck (Tadorna ferruginea) (39756793285)](https://commons.wikimedia.org/wiki/File:Male_Ruddy_Shelduck_(Tadorna_ferruginea)_(39756793285).jpg) · Loco Steve|[CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)|浅水站立的雄鸟，侧后肩羽遮蔽关系、黑喙缘和鼻孔。f9ac889aa4f1ad4533a9d840a08f030565651531b3359513f26ae602d7bdd704|
|moscow.jpg · [Ruddy Shelduck (1)](https://commons.wikimedia.org/wiki/File:Ruddy_Shelduck_(1).jpg) · Didlis|[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)|正面临水低头姿态，只参考横向体积、尾端上翘和波纹，不据照片推断游速、性别或时序。fab2cf042890162fa593de96543c7efc07bd8c98dd5ec694500293bed4dfb4c8|

## 如何复现

```sh
node_modules/.bin/tsc --noEmit
node scripts/shelduck-review.mjs
node scripts/check-shelduck-timing.mjs
python scripts/check-shelduck.py ../nightwatch3d-reach-r33/artifacts/夜鹭-沿水-宽河段-R3.3审阅版.html
```

最后一条需 Playwright、Pillow 和支持 WebGL2 的 Chromium，可通过 CHROMIUM_PATH 指定。R3.3 文件路径参数可省略；省略就不做基线离线页逐像素比对。小样内不含任何实拍照片、原片音频或网络载荷。用户入口是 `artifacts/沿水-赤麻鸭过河-独立小样.html`，基于 Three.js r180，进入时暂停在 03:18.64。按「从头原速看」检查完整 7 秒；「原画」只去掉鸭与尾迹；「水面近看」与「模型与水线」是单独的可绕视审阅相机，透明圆盘代表平均水线，非成片特效。

## 实施约束及退修
- 只新增独立入口和模型：`ruddy-shelduck.ts` 是以局部 +Z 为前方的连续躯干，肩、翼、尾共 162 片真实羽片（不把尾芯算羽片），2048 × 1536 羽区色场和微起伏，沿用项目羽片 UV 图集约定，另制赤麻鸭的散向羽枝纹理、暗飞羽与少量翼镜。扁喙分上下颌，有鼻孔和前端喙甲；两脚蹼均在水下。没有用照片代替三维结构。
- 退修 1：初版近看有黑飞羽从金色肩羽中穿出，尾端出现梳子形细条。把初级飞羽埋进肩羽下的几何包络、减少尖端穿插，并用实心尾芯和扇状尾羽相接；旧候选不作为放行依据。退修 2：肩羽重复斜纹过强，降低纹理振幅，做局部非周期偏转以弱化机械重复。重新核对原机位、同灯近景、中性水线视图。
- `shelduck-swim.ts` 使用不等时的划蹼、收蹼和滑行动作；单次转头、眨眼、身体轻摇与稳头各自随时间计算。倒影走项目原有平面反射；水线、两侧尾迹与脚蹼脉冲均只在原水面片元着色器的局部生效。近看不靠额外聚光或改原片镜头。
- 以后如合片：在原来的 `makeSwimWake().effect` 旁边合并独立的 `shelduckWake().effect`（uniform / declarations / slope / shade 都要保留两套），只创建一个水面。传入的是正片时码，不再叠加桥岛慢放时差；设置 `AMBIENT` 外不可见且清空尾迹。此片段独立展示 195–202 秒；如果接进主片，鸭随真实视锥进出，约 189.83–201.72 秒涉画，必须另查 03:09–03:15 段、旧浮游夜鹭及新旧动作组合，不可因试演通过就直接合片。

## 交付核对 · 不代表全片合入

- 冻结离线页 748630 字节，SHA-256 `765e36dc6826a948aeca42b52c26864fa7aed49c320e02601f59812bb4919e91`。无外网请求、无页面或着色器报错。相机、演员、灯光、地形和声音原文件均不修改。总负责人独立看过该文件的 2K 原机位、近看、水线模型和原速时间序列，放行这份独立小样。
- 03:18.64，2560 × 1440。原画按钮和旧 R3.3 离线页的实际画布 PNG 均为 `ea1a9dc4d3eef7606960b519f1706eb0e9470c60b22e69d327f7711ba5cee4a6`，RGB 最大差 0。开启赤麻鸭后的变化矩形只在背后水面，x = 481…914、y = 425…583，包含真实倒影与扰动，未碰前鸟。原机位新帧 SHA-256 `72a2f543a1a1c4a26b5e60fd76d70b11c6458ff61209fadd00dabc40ffc4deba`。
- 同一帧按各自局部前后轴测量网格并计入对象比例，鸭长度 2.455，宽 .987；前成鹭 2.329 × .98 ≈ 2.282，宽 1.027 × .98 ≈ 1.007。两者同量级，鸭更横卧；到相机原点距离分别为 21.40 和 7.95，水面以上赤麻鸭投影宽约 248 px，前成鹭约 570 px。异姿态的投影宽度不能直接用作现实长度比例。
- 768 × 432，真实控件固定时钟 1× 顺序采样 12 帧覆盖 195–202 s。初始、1×、倒拖、3×、模型返回在 198.64 s 都得到同一 PNG `f23cb59f7c9a7484e86172002231d86b0395e1702b1171526d57032f59197626`；模型鼠标拖拽前后实帧发生变化。可见段抽查头部视线无阻，所有落位均为水面。
- 60 Hz 数值检查覆盖 7 秒含两端 421 点，以及前后保护区共 1285 点。倒放重算姿势和水纹参数逐项一致；位移一直向前；另查实蹼网格在 7 秒内最高 y 约 −.0198（低于水面）。这是受控时钟与真实画布采样，不代表用户设备实测帧率。未改动或重新验收整段 4:41，也未导出 MP4。
