# 沿水 · 掠水衔银｜飞水斜侧试镜

从 `9fe6339` 独立分出，保留同源 A3 捕鱼动作与 `dd93afc` 喙内换夹通道，不换鱼、不改主片或主组试镜。优先让观众读到整件事：一块水片先起来，银鱼从受力的一侧露出，眼与喙还在同框。脱水后镜头顺上去，随鱼换夹和吞咽退远，不压回河面找第二个特写。

- **A**：46.80–56.80 原运镜，1× 物理时钟。**B**：同十秒原片，11.528875 秒时长；0.245× 物理慢放覆盖入水、出水和水束分离，进出曲线速度连续；首尾原机位一致。A/B 在同一原片时刻切换。HTML 默认 B，可拖动、静帧、0.5× / 1× / 3×。没有网络或视频文件依赖；小样无声。
- 真点挂接：原片 **52.100955529** 下喙触水；**52.210** 咬夹；**52.292772656** 持鱼点越水面。两组非对称断片、两条随上提缩细断开的水线、不同粒径的弹道水滴分别依附真实入水与提鱼时点。水片是可随视角变光的透明网格，不是贴片喷溅；原水面已有涟漪的法线和冲量保留，近景只淡化正负环纹的颜料反差。
- **看这里**：原片 52.14–.22 水面起片；**52.34–.46** 褐羽眼、鱼身、水滴同时读得出；52.60 后留鱼和鸟，不把光轴转回入水点；53.63 跟换夹；54.1 给抬头留够画面。保持原光位，不用异色光照亮整个水花。

## 参考与证据

- Richard Dashnau 的 [黑冠夜鹭原片](https://www.rickubis.com/rick/black_crowned_041412.mp4)、[作者页](https://www.rickubis.com/rick/brazbird6.html)：发布时码 42.8–43.3 低起脊、43.8–44.2 偏侧水片，44.60–45.15 水舌、喙、鱼共框，46.25 只余低痕。源已慢放，不能把这里的时码当实际事件秒数。片里绿团混有浮萍。
- [里斯本夜鹭捕鲤连拍](https://commons.wikimedia.org/wiki/File:Sequence_of_a_night_heron_(Nycticorax_nycticorax)_catching_a_carp_(Cyprinus_carpio),_Gulbenkian_Park,_Lisbon,_Portugal_(PPL3-Altered)_julesvernex2.jpg)：借断丝随鱼分离的形状，不照搬大型鱼的水量，作者说明末帧为镜像。
- Deegan 等 [Complex dynamics of drop impact](https://websites.umich.edu/rddeegan/PDF/ComplexSplashRevised.pdf#page=12) 图 11：借片变束、束断成滴的形态，不照搬液滴撞液层的对称性或参数。所有资料仅用于研究，本 HTML 不含这些素材。

## 从源重建与核验

```sh
./node_modules/.bin/tsc --noEmit
node scripts/alternate-shoal.mjs
node scripts/check-alternate-shoal.mjs
python scripts/check-alternate-shoal.py
python scripts/check-alternate-live.py
WIDTH=2560 python scripts/check-alternate-shoal.py 52.356 52.455 54.095
```

浏览器输出为同一版本的顺序实渲抽帧，不把定点 2K/软件显卡渲染称为持续 60 fps。短样未合入正片。

候选 HTML：`c1514320b46694b17338af127fddbed7637416c6eb6aaacfff81399935fbb4eb`（805,414 字节）。
90 Hz 几何检查共 1039 个时间采样，74 个采样鱼、眼、存在的飞滴与入水点共框；转向峰值 8.65°/放映秒，提鱼完成后的最大向下回摆约 0.97°，未再次将构图压回水面；近裁面离岸水净空至少 0.765 场景单位。独审顺序看过 52.145 到 54.095 关键画面，不挡眼、喙、鱼，不裁头顶。
