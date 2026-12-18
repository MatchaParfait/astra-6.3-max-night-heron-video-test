# 制作过程 / Production notebook

这是一份材料导航，不是旧的 Git 日志。保留了 **51 个分支、1 个标签与可达中间版本的源码内容**。快照按作品阶段整理，文件内容去重：同一份文档不会因为曾出现在十个分支而复制十次。不附旧提交对象、提交作者邮箱、完整私聊、录音或参考视频。花絮文档仍有仅围绕该片动作的匿名反馈摘句。

## 顺着作品看

- **01 · 最初的“五团东西”**：[59 秒初版分镜](../docs/SHOT-SCRIPT.md) · [最初的场景入口](../src/main.ts)
- **02 · 大头、缩颈、红眼**：[成鸟材质拆分](../docs/ADULT-DETAIL.md) · [褐羽幼鸟](../docs/YOUNG-HERON.md)
- **03 · 脚步不能像机甲**：[身体与头一起送出](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-GAZE-CARRIED.md) · [岸边表演](../docs/JUVENILE-SHORE-ACTING.md)
- **04 · 羽林、林线与河岸**：[地形草木](../docs/FEATURE-TERRAIN.md) · [草岸修订和漫游](../docs/WETLAND-EXPLORER.md)
- **05 · 群鸟出场**：[大白鹭模型](../studies/variants/review--great-egret-model/docs/GREAT-EGRET.md) · [赤麻鸭泳姿](../studies/variants/review--ruddy-shelduck-approved/docs/RUDDY-SHELDUCK.md)
- **06 · 一滴水交给鸟眼**：[另一种水花机位](../studies/variants/review--reach-alternate-shoal-splash/docs/ALTERNATE-SHOAL-SPLASH.md) · [最后采用的前景交焦](../docs/SHOAL-HANDOFF-CAMERA.md)
- **07 · 检查与翻车**：[独立看片与退修](../docs/REVIEW-AND-ITERATE.md) · [原始笑点和版本证据](../studies/variants/review--reach-makingof-bloopers/docs/REACH-BLOOPERS-EVIDENCE.md)
- **08 · 玩家的机位**：[跳舞与 WASD 的修复](../docs/WETLAND-DANCE-AND-MOTION-REPAIR.md) · [固定拍摄与自由观察的交接](../studies/variants/review--reach-makingof-bloopers/docs/MAKINGOF-AND-FINAL-EXPLORER.md)

## 如何取一个实验版本

列出阶段，以文件形式恢复，不连接旧仓库：

```sh
python3 scripts/restore-study.py --list
python3 scripts/restore-study.py review/reach-juvenile-gaze-carried ../juvenile-gait-study
```

目的目录须为空、在本项目之外。此工具只复制这个版本的代码、文档与入口，不会生成 `.git`，也不会自动执行任何历史脚本。未随包分发录音、旧视频和旧渲染件；历史文件对这些材料的描述是制作记录，不是公共下载地址，也不保证每个旧版的全部检验都能独立复现。请用发布根目录运行现在的导演版和漫游。

## 阶段目录

下面列出历史阶段及最有区分度的文档。标记「沿用基线」的阶段也可通过上面的命令还原其源文件。无单独分支名的中间版本用 `stage-XX` 标记；不包含原始提交信息。

- `production-baseline`：无独立新增文档；可还原完整源码快照。
- `adult-detail`：无独立新增文档；可还原完整源码快照。
- `docs/review-and-iterate`：[REVIEW-AND-ITERATE](../studies/variants/docs--review-and-iterate/docs/REVIEW-AND-ITERATE.md)
- `feature/script-r3`：无独立新增文档；可还原完整源码快照。
- `feature/wing-shake`：[WING-SHAKE](../studies/variants/feature--wing-shake/docs/WING-SHAKE.md)
- `review/great-egret-model`：[GREAT-EGRET](../studies/variants/review--great-egret-model/docs/GREAT-EGRET.md)
- `review/juvenile-shoal-accent-approved`：[REACH-ACTION-TIMING](../studies/variants/review--juvenile-shoal-accent-approved/docs/REACH-ACTION-TIMING.md)
- `review/pond-heron-model`：[POND-HERON-HEAD-REVIEW](../studies/variants/review--pond-heron-model/docs/POND-HERON-HEAD-REVIEW.md)，[POND-HERON](../studies/variants/review--pond-heron-model/docs/POND-HERON.md)
- `review/reach-airborne-passage`：[AIRBORNE-PASSAGE](../studies/variants/review--reach-airborne-passage/docs/AIRBORNE-PASSAGE.md)，[AIRBORNE-RIG](../studies/variants/review--reach-airborne-passage/docs/AIRBORNE-RIG.md)
- `review/reach-alternate-shoal-splash`：[ALTERNATE-SHOAL-SPLASH](../studies/variants/review--reach-alternate-shoal-splash/docs/ALTERNATE-SHOAL-SPLASH.md)
- `review/reach-bridge-droplet-feather-light`：[BRIDGE-SPARK-STUDY](../studies/variants/review--reach-bridge-droplet-feather-light/docs/BRIDGE-SPARK-STUDY.md)
- `review/reach-egret-liftoff-leg-clearance`：[EGRET-LIFTOFF-LEG-CLEARANCE](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-LIFTOFF-LEG-CLEARANCE.md)，[EGRET-OUTLET-SCALE](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-OUTLET-SCALE.md)，[EGRET-SHALLOW-LIFTOFF](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-SHALLOW-LIFTOFF.md)
- `review/reach-egret-outlet-scale`：[EGRET-OUTLET-SCALE](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-OUTLET-SCALE.md)
- `review/reach-egret-shallow-liftoff`：[EGRET-OUTLET-SCALE](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-OUTLET-SCALE.md)，[EGRET-SHALLOW-LIFTOFF](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-SHALLOW-LIFTOFF.md)
- `review/reach-egret-trailing-leg-settle`：[EGRET-LIFTOFF-LEG-CLEARANCE](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-LIFTOFF-LEG-CLEARANCE.md)，[EGRET-OUTLET-SCALE](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-OUTLET-SCALE.md)，[EGRET-SHALLOW-LIFTOFF](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-SHALLOW-LIFTOFF.md)，[EGRET-TRAILING-LEG-SETTLE](../studies/variants/review--reach-egret-trailing-leg-settle/docs/EGRET-TRAILING-LEG-SETTLE.md)，[EGRET-VENTRAL-LEG-EXIT](../studies/variants/review--reach-egret-trailing-leg-settle/docs/EGRET-VENTRAL-LEG-EXIT.md)
- `review/reach-egret-ventral-leg-exit`：[EGRET-LIFTOFF-LEG-CLEARANCE](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-LIFTOFF-LEG-CLEARANCE.md)，[EGRET-OUTLET-SCALE](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-OUTLET-SCALE.md)，[EGRET-SHALLOW-LIFTOFF](../studies/variants/review--reach-egret-liftoff-leg-clearance/docs/EGRET-SHALLOW-LIFTOFF.md)，[EGRET-VENTRAL-LEG-EXIT](../studies/variants/review--reach-egret-trailing-leg-settle/docs/EGRET-VENTRAL-LEG-EXIT.md)
- `review/reach-juvenile-gaze-carried`：[JUVENILE-FORWARD](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-FORWARD.md)，[JUVENILE-GAZE-CARRIED](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-GAZE-CARRIED.md)，[JUVENILE-LEG-COUPLING](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-LEG-COUPLING.md)，[JUVENILE-REFERENCE-WALK](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-REFERENCE-WALK.md)，[JUVENILE-SHORE-SHOULDER](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-SHORE-SHOULDER.md)
- `review/reach-juvenile-leg-coupling`：[JUVENILE-FORWARD](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-FORWARD.md)，[JUVENILE-LEG-COUPLING](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-LEG-COUPLING.md)，[JUVENILE-REFERENCE-WALK](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-REFERENCE-WALK.md)
- `review/reach-juvenile-observation`：[JUVENILE-FORWARD](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-FORWARD.md)，[JUVENILE-GAZE-CARRIED](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-GAZE-CARRIED.md)，[JUVENILE-LEG-COUPLING](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-LEG-COUPLING.md)，[JUVENILE-OBSERVATION](../studies/variants/review--reach-juvenile-observation/docs/JUVENILE-OBSERVATION.md)，[JUVENILE-REFERENCE-WALK](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-REFERENCE-WALK.md)
- `review/reach-juvenile-reference-walk`：[JUVENILE-FORWARD](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-FORWARD.md)，[JUVENILE-REFERENCE-WALK](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-REFERENCE-WALK.md)
- `review/reach-juvenile-shore-shoulder`：[JUVENILE-FORWARD](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-FORWARD.md)，[JUVENILE-LEG-COUPLING](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-LEG-COUPLING.md)，[JUVENILE-REFERENCE-WALK](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-REFERENCE-WALK.md)，[JUVENILE-SHORE-SHOULDER](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-SHORE-SHOULDER.md)，[JUVENILE-STEADY-GAZE](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-STEADY-GAZE.md)
- `review/reach-juvenile-steady-gaze`：[JUVENILE-FORWARD](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-FORWARD.md)，[JUVENILE-LEG-COUPLING](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-LEG-COUPLING.md)，[JUVENILE-REFERENCE-WALK](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-REFERENCE-WALK.md)，[JUVENILE-STEADY-GAZE](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-STEADY-GAZE.md)
- `review/reach-late-juvenile-forward`：[JUVENILE-FORWARD](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-FORWARD.md)
- `review/reach-makingof-bloopers`：[JUVENILE-FORWARD](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-FORWARD.md)，[JUVENILE-GAZE-CARRIED](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-GAZE-CARRIED.md)，[JUVENILE-LEG-COUPLING](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-LEG-COUPLING.md)，[JUVENILE-OBSERVATION](../studies/variants/review--reach-juvenile-observation/docs/JUVENILE-OBSERVATION.md)，[JUVENILE-REFERENCE-WALK](../studies/variants/review--reach-juvenile-gaze-carried/docs/JUVENILE-REFERENCE-WALK.md)
- `review/reach-mid-juvenile-acting`：[MID-JUVENILE-ACTING](../studies/variants/review--reach-mid-juvenile-acting/docs/MID-JUVENILE-ACTING.md)
- `review/reach-shoal-catch`：无独立新增文档；可还原完整源码快照。
- `review/reach-shoal-catch-camera`：无独立新增文档；可还原完整源码快照。
- `review/reach-shoal-catch-reseat`：无独立新增文档；可还原完整源码快照。
- `review/reach-shoal-droplet-macro`：[SHOAL-MACRO](../studies/variants/review--reach-shoal-droplet-macro/docs/SHOAL-MACRO.md)
- `review/reach-shoal-eye-pressure`：无独立新增文档；可还原完整源码快照。
- `review/reach-shoal-handoff-camera`：无独立新增文档；可还原完整源码快照。
- `review/reach-shoal-lift-macro`：无独立新增文档；可还原完整源码快照。
- `review/reach-shoal-long-bullet`：[SHOAL-LONG-BULLET](../studies/variants/review--reach-shoal-long-bullet/docs/SHOAL-LONG-BULLET.md)
- `review/reach-shoal-mouth-clearance`：[SHOAL-CATCH-MOUTH](../studies/variants/review--reach-shoal-mouth-clearance/docs/SHOAL-CATCH-MOUTH.md)
- `review/reach-shoal-splash-field`：[SHOAL-SPLASH-FIELD](../studies/variants/review--reach-shoal-splash-field/docs/SHOAL-SPLASH-FIELD.md)
- `review/reach-shoal-sweep`：[SHOAL-B-SWEEP](../studies/variants/review--reach-shoal-sweep/docs/SHOAL-B-SWEEP.md)
- `review/reach-solar-veil`：[REACH-SOLAR-VEIL](../studies/variants/review--reach-solar-veil/docs/REACH-SOLAR-VEIL.md)
- `review/reach-wetland-dance-and-roaming`：无独立新增文档；可还原完整源码快照。
- `review/reach-wetland-explorer`：[WETLAND-EXPLORER](../studies/variants/review--reach-wetland-explorer/docs/WETLAND-EXPLORER.md)
- `review/reach-wetland-explorer-surface`：无独立新增文档；可还原完整源码快照。
- `review/ruddy-shelduck-approved`：[RUDDY-SHELDUCK](../studies/variants/review--ruddy-shelduck-approved/docs/RUDDY-SHELDUCK.md)
- `review/wide-reach-complete`：无独立新增文档；可还原完整源码快照。
- `review/wide-reach-r2`：无独立新增文档；可还原完整源码快照。
- `review/wide-reach-r3`：无独立新增文档；可还原完整源码快照。
- `review/wide-reach-r32`：无独立新增文档；可还原完整源码快照。
- `review/wide-reach-r33`：无独立新增文档；可还原完整源码快照。
- `review/wide-reach-r34b`：无独立新增文档；可还原完整源码快照。
- `review/wide-reach-r34`：[BIRD-STAGING](../studies/variants/review--wide-reach-r34/docs/BIRD-STAGING.md)
- `review/wide-reach-r35-picture`：无独立新增文档；可还原完整源码快照。
- `story-detail`：无独立新增文档；可还原完整源码快照。
- `young-heron`：无独立新增文档；可还原完整源码快照。
- `tag-model-natural-final`：无独立新增文档；可还原完整源码快照。
- `stage-01`：无独立新增文档；可还原完整源码快照。
- `stage-02`：无独立新增文档；可还原完整源码快照。
- `stage-03`：无独立新增文档；可还原完整源码快照。
- `stage-04`：无独立新增文档；可还原完整源码快照。
- `stage-05`：无独立新增文档；可还原完整源码快照。
- `stage-06`：无独立新增文档；可还原完整源码快照。
- `stage-07`：无独立新增文档；可还原完整源码快照。
- `stage-08`：无独立新增文档；可还原完整源码快照。
- `stage-09`：[FEATURE-INTEGRATION-R1](../studies/variants/stage-09/docs/FEATURE-INTEGRATION-R1.md)
- `stage-10`：[WING-SHAKE](../studies/variants/stage-10/docs/WING-SHAKE.md)
- `stage-11`：[WING-SHAKE](../studies/variants/stage-10/docs/WING-SHAKE.md)
