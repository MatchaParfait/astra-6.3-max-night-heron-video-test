# 水边有五团东西

TypeScript + Three.js 的一镜到底夜鹭短片。当前主线以选定的 A 自然版为基础，五只鸟共用几何和转向/动作接口。

```sh
npm ci
npm run build
npm run dev
```

按开发服务器地址打开主预览；`/plumage.html` 是模型审查页，可以切换五款冠羽。
需要离线审查时，运行 `node scripts/model-preview.mjs` 导出单文件 HTML。实时预览不等于最终成片。正式输出的逐帧审查、影片、带许可的实录原文件均保存在独立媒体档案，不纳入 Git 历史；混音使用的七个输入可从之前交付的完整源码包 `media/` 恢复，其来源见 [声音署名](docs/SOUND-CREDITS.md)。

阶段约定：先审核模型和五只的识别特征；模型锁定后，先做短动作样片验证共用接口，再按五只鸟分配独立动作。单一场景、镜头主路径、灯光与拍点由主线统一控制，不按 Agent 拆成五段视频。评审资料见 [59 秒分镜](docs/SHOT-SCRIPT.md) 与 [实拍参考](docs/REFERENCE-REVIEW.md)。
