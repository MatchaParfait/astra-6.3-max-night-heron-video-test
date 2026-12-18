# 06 · 年轻夜鹭，幼羽型

制作单 · 2026-12-16 · 独立角色审看，以 68ae83b 为基线。不是片内新镜头，不改旧版 104 秒、五只成鸟、站位或声音。

## 造型依据

选保留棕斑幼羽的未成年夜鹭（*Nycticorax nycticorax*），对应[康奈尔图鉴](https://www.allaboutbirds.org/guide/Black-crowned_Night_Heron/id)标注的 Juvenile；不是背冠已经转灰黑、颈纹渐淡的后期过渡羽。不推算月龄。保持现有 A 自然版的体量、轮廓、脚点、颈部连续曲面及姿态系统。第六只不加成鸟那两根长白饰羽。

开工前查看的实拍（按本地编号，照片许可 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)，仅观察，不嵌入、采样或改编照片）：

1. [Alpsdake，爱知，侧身](<https://commons.wikimedia.org/wiki/File:Nycticorax_nycticorax_(juvenile_Nictitating_membrane).JPG>)：灰褐翼底，沿覆羽成弧的奶油色水滴，向飞羽留出整片深色。瞬膜盖眼，不用作虹膜参考。
2. [Dr. Raju Kasambe，马哈拉施特拉，脸与胸](<https://commons.wikimedia.org/wiki/File:Black-crowned_Night_Heron_Nycticorax_nycticorax_juvenile_by_Dr._Raju_Kasambe_DSCN3837_(5).jpg>)：琥珀眼、暗上喙和暗尖，浅黄下喙基部。头冠浅细笔，颈胸纵纹较粗。不把暖光当作身体固有色。
3. [AjithU，喀拉拉，展开的翼](https://commons.wikimedia.org/wiki/File:Black-crowned-Night_Heron-juvenile-Kuniyan.jpg)：覆羽端有成排的浅斑，飞羽底色深，沿外缘只有少量浅笔。
4. [The night heron guy，台中，缩颈正面](<https://commons.wikimedia.org/wiki/File:Juvenile_black-crowned_night_heron_(Nycticorax_nycticorax)_at_the_Botanical_Garden_of_NMNS.jpg>)：原说明称亚成个体。颈胸粗纵纹不完全对称，向腹部淡出，腿脚偏黄绿。

## 验收目标

- 同一相机、同一尺寸、同灯光，侧看读出浅翼斑，正看读出纵纹，斜前看出眼和喙。允许拖动和复位，切换单只近看。
- 同一毫秒无关帧率，直接拖到相同姿态构图不变；缩颈、直立、伸颈检查下颌连续，展翼斑纹随翅膀。成鸟五种造型用旧审看页并列回归。
- 单文件 file:// 断网复查，仅输出静态验看帧，不启视频渲染。

## 新镜头如何调用

在第六只被排入新场景时，单独引入工厂，不把现有五只中的某只换色。构造参数与成鸟头四项相同，返回的 root、anchor、head、billWorld()、pose(p,t) 与成鸟完全共用。不要只传数字 ID 5。

```ts
import {makeYoungHeron} from './young-heron';
const young = makeYoungHeron(scene, bankAnchor, heading, 1);
young.pose({neck: 0.07, pitch: 0.093, body: -0.018}, storyTime);
```

幼羽贴图只在首次调用工厂时生成。躯干按连续羽衣的肋位和周向绘制；折翼按原形网格在变形前展开，斑列跟随叠羽与展翼形变，飞羽另着色。眼、喙、腿、足使用同一套几何位置，换独立的颜色属性；第六套喙角质细痕也独立。不同机位和时间不重新随机羽纹。

## 复查

```sh
npm ci
npm run build
node scripts/young-preview.mjs
# 生成 artifacts/夜鹭-幼羽与成羽-离线对照.html，可断网打开
python scripts/check-young.py --browser /path/to/chromium --swiftshader
# 可选：将基线 68ae83b 的 scripts/model-preview.mjs 输出另存为 before.html，再比五个成鸟样本
node scripts/model-preview.mjs
python scripts/check-young.py --browser /path/to/chromium --swiftshader --adult-baseline /path/to/before.html
```

本次在 Chromium / SwiftShader 用 file:// 断网实测：

- 2048 × 1110 默认并排、1380 × 810 侧面 / 正面 / 头部 / 单只，以及 390 × 844 上下排列，页面无网络调用。拖动旋转有效，复位回到原画面。
- 直立时 41% → 82% → 41% 的同姿态画布 PNG 字节完全一致。目检缩颈、直立伸颈 41%、全伸及展翼，无原先下颌白圈。此项不代表所有连续帧已扫查。
- 成鸟对照：01 缩颈、02 触水、03 直立伸颈、04 展翼、05 含鱼跨步，按每只一个组合在同环境和同分辨率比较，5/5 组画布 PNG 与基线逐字节相同。没有对整部 104 秒逐帧回归，也未重渲或修改成片。
