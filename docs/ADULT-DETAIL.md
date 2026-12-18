# 成年夜鹭 · 羽衣细节审看单

2026-12-16 · 在 ef6532a（幼羽模型已单独验收）上另起工作树。五只成鸟均提升近景细节；之前 104 秒和幼羽交付不覆盖，不加角色、换动作或出片。

- 以现有自然版轮廓和已用的成鸟实拍为基准。蓝黑冠背看得见相互掩映的细羽；暖白颊胸有柔和的层次，仍是白衣而非幼羽纵纹；灰翼的覆羽、次级飞羽、外侧初级飞羽读得出重叠方向和羽缘。不要加墨线、白羽点或把胸画成鳞片。
- 同一姿势与光照做成鸟原版、成鸟细节版并排，并提供相同机位的幼羽比较。同一物理灯光切两版眼喙与羽衣，再看深色冠背在影子里的可读性。
- 五只各保留冠羽、相对体型、已有喙沿磨损、浅斑或泥痕，优先保留 2 号喙尖触水和 5 号衔鱼的既有接触点。材质提升不得改静止或变形中的顶点、轮廓尺寸、关节与踩地。幼羽不加白长冠羽，本轮不制造第二只幼鸟。
- 断网 Chromium 实测单文件：五只切换、对比/单只、视角旋转、伸颈重现；保留缩颈、直立伸颈、展翼证据。对照脚本核查五只成人的喙/脚/冠与动作锚点、幼羽不变。允许提供静帧，不启视频渲染或远端提交。

实拍观察（署名保留，照片只供观察，不作贴图）：
- [Alpsdake · 日本夏羽侧面](https://commons.wikimedia.org/wiki/File:Nycticorax_nycticorax_jp1.JPG)（[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)）：黑冠细羽顺头顶向后，背上黑羽有细小的长羽叠压；翼尖较暗。喙上有零星浅角质斑，而非整面反光。
- [GerifalteDelSabana · 折翼近景](https://commons.wikimedia.org/wiki/File:Black-crowned_Night_Heron_--_Nycticorax_nycticorax.jpg)（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）：领侧白羽顺着弯颈散开，灰翼有软渐层和少量连续细边，没有规则横纹。
- [Charles J. Sharp · 展翼](<https://commons.wikimedia.org/wiki/File:Black-crowned_night_heron_(Nycticorax_nycticorax)_in_flight.jpg>)（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）：翼根羽短，外飞羽轴和薄缘方向一致，略见磨过的淡羽尖，不加幼羽的浅色水滴斑。

## 实现与复查

细节版由 `makeDetailedHeron(scene, anchor, heading, size, id)` 单独开启。没有复制或重搭骨架，动作函数保持原样；原版入口 `makeHeron` 与幼羽入口 `makeYoungHeron` 仍各自不变。

- 冠背和白颈在连续体表的展开坐标里分区。较长的黑背羽盖住下层，冠部和颈胸改用细羽，白处只做柔和层次，不复制幼羽的棕纹。
- 折翼和展开翼均沿用原来每片羽的真几何。每一片用自己的羽轴、细羽枝和羽缘坐标加入颜色、微凹凸及局部粗糙度；没有位移、没有叠加第二套翅膀。微表面纹理跟随真实翼的折叠与伸展。
- 五套旧喙的磨损、泥污遮罩仍独立不变，另补角质细纹；脚上只是鳞片表面的微凹凸，没有改足骨。冠羽没有重做。图上个体用同一尺度审材质；原场景尺度仍为 1.04、1.01、0.98、1.00、0.96。
- 一只原定幼羽保留全身造型和暗黄喙，无成鸟长白饰羽；若以后要区分多只幼羽，优先分别设计喙沿泛白和泥痕，不复制成年冠羽。

```sh
npm ci
npm run build
node scripts/adult-preview.mjs
node scripts/adult-rig-audit.mjs
node scripts/young-preview.mjs
python scripts/check-adult.py --browser /path/to/chromium --swiftshader --young-baseline /path/to/original-young.html
```

产出为 `artifacts/夜鹭-五只成鸟羽衣-离线对照.html`。用支持 WebGL 2 的浏览器打开。代码与测试均可离线使用；Python 测试需要 Playwright 和 Pillow。原版与新版互换场景时仍用同一站位、尺度和姿态。没有整片渲染或实录声音改动。

2026-12-16 实测记录：
- 断网 Chromium / SwiftShader 本地打开，初视、同步转动、定点旋转时保持头部近景、五只身份切换、原版与幼羽两种比较、仅看成鸟以及手机竖屏布局均可用；伸颈 41% → 84% → 41% 和复位都回到相同画布 PNG。看过缩颈、直立、全探颈和展翼样帧，未见原来的白圈缝。
- 五只各有一张前后渲染，颜色有变化、透明轮廓逐像素相同。另核对 41 组姿势中的 2,894 个部件矩阵、约 707 万基础顶点、311 万变形顶点及冠羽与双喙磨损遮罩，几何与旧版完全相同。第 2 只在 24.20 秒接触原水面锚点，测得差 0；第 5 只衔鱼停步的四个时刻和进出三个时刻脚点相同，鱼夹持点误差不超过 1.8×10⁻¹⁵ 场景单位。
- 原幼羽对照入口的斜前、正面、展翼三张画布 PNG 与 ef6532a 逐字节相同。旧 104 秒故事未改、未做全片运行或新的视频导出。
