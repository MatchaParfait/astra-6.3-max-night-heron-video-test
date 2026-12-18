# 宽河段桥脚 · 真实记录裁切试听

对齐 cut-c e175d8e。影片 123.100 秒起、130.200 秒止；无声版保持默认。只用项目已有、有署名许可的原录音，不使用之前的合成木/翼候选，不造鸟叫，不配乐。湿草上的轻接触是湿苇撞残木的**声音代理**，不是实录湿苇撞木；同样用砂石草的一小段贴回石。没有确认可用的夜鹭近翼同期声，127.356 秒首下拍处宁可只留该段真实底声。

计划以 R3 当前 `closeBridgePhysics(BASE + t - REACH_WING_CUE)` 直接反解到影片时间。只有近声事件的起点跟着动作走，取样片段本身不拉长、不降调。两条产物从 123.100 对齐：dry 无环境，试听混音用同一 dry 加水环境并平滑起止。不要叠两份或循环到其他片段。

## 选段与署名

表中增益是对裁切、均衡后的录音施加的单轨增益（未含声像）；峰值是该段加入混音前的双声道最大样本。声位来自当前相机和响点的相对角度。

| 用处，影片起音 → 峰值 | 录音、源起点 / 时长 | 增益 / 最终峰值 |
|---|---|---:|
| 湿苇碰木代理，124.600 → 124.629 | LukaCafuka，[Walking on pebbles and grass](https://freesound.org/people/LukaCafuka/sounds/752867/)（[CC0](https://creativecommons.org/publicdomain/zero/1.0/)），22.708 / .113 秒 | −5.19 / −19.33 dBFS |
| 第一个水点，124.646 → 124.669 | Joao_Janz，[Small Water Splash 1_2](https://freesound.org/people/Joao_Janz/sounds/478704/)（CC0），.126 / .133 秒 | +3.49 / −29.25 dBFS |
| 第二个水点，124.804 → 124.813 | qubodup，[Small Water Splash](https://freesound.org/people/qubodup/sounds/737233/)（CC0），.344 / .091 秒 | −30.15 / −35.39 dBFS |
| 脚回湿石，127.888 → 127.915 | LukaCafuka，同一砂石草实录，24.548 / .142 秒 | −16.61 / −26.75 dBFS |
| 远岸环境，123.100–130.200 | Dsw4，[Water on Rocks](https://commons.wikimedia.org/wiki/File:Water_on_Rocks.ogg)（[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)），40.650 / 7.100 秒，Lake Ontario | +7.23 dB/ −19.11 dBFS |

实录有选段、均衡、音量、声像和淡入淡出。水底在中段平滑降低 4.1 dB 后恢复，不拉长、不改音调；无鸟、风乐、合成木共振或合成翅声。四段近声的录音地点不是同一个现场，首次使用时保留署名。无可据的现场翼拍素材，干轨在下拍时 127.356±.167 秒为零。独立混合空处仍有远水，不代表给翅膀配了音。

## 接入与实测

- `node scripts/reach-bridge-field.mjs`，要求已有项目 node_modules、ffmpeg、Python NumPy/SciPy。缺共享符号链接时可传 `--media <真实项目录音目录>`。在 `artifacts/reach-bridge-field` 生成四件。所有 WAV 48kHz、2ch、16-bit、340800 样本，123.100 起；默认关闭，由用户主动开启。
- `bridge-field-local.wav`：单段试听直接用（水底和近声，SHA-256 `af27eb0e3b25952896b7136a98cab9c80243fd8f4169ba2accfa0143bc667ca6`）。
- `bridge-field-dry.wav`：片中已经有统一环境时只加这一条（无底，SHA-256 `464f2df28a6e3726996d45a1066e0e0b8e84fa7c6b77bbe3f8ccf18e5a1a27ee`）。另外有 `bridge-field-water.wav` 和 `cue-sheet.json`。
- 已用 ffprobe/ffmpeg 解码，所得单轨可以与水底等时相加还原试听混音（量化余量最多 1 个样本单位）；两端样本归零；下拍区验证仅录音的水底。试听真峰 −18.0 dBFS，综合约 −34.6 LUFS，不削波。素材自然感仍需人耳实听。这里未接 UI，也未做浏览器停播与回拖；由总成分支负责。
