# 雪夜网球 · Snow Tennis

一个在浏览器里玩的 3D 网球小游戏。雪夜、灯光、企鹅裁判，四位对手：雪人、驯鹿、圣诞老人，和戴护目镜的小帝企鹅年糕。

A small 3D tennis game for the browser, set on a snowy night. The interface is in Chinese.

## 怎么运行

不需要安装依赖，也没有构建步骤。在这个文件夹里起一个静态服务器：

```bash
python3 -m http.server 8000
```

然后打开 http://localhost:8000 。需要联网，three.js 和字体从 CDN 加载。直接双击 `index.html` 时，浏览器一般会拦住录音文件，所以建议用服务器打开。

## 操作

| | 键盘 | 手柄 | 鼠标或手指 |
|---|---|---|---|
| 跑位 | 方向键或 WASD | 左摇杆 | 自动；触屏可按住左下角摇杆自己跑 |
| 击球 | 按住空格蓄力，松开击球 | A | 按住蓄力，松开击球 |
| 选落点 | 蓄力时按左右键 | 蓄力时推摇杆 | 左右拖动 |
| 短球 / 高球 | C / V | B / Y | 往下拖 / 轻点 |
| 发球：平击 / 侧旋 / 上旋 | 空格 / C / V | A / B / Y | 按住 / 往下拖 / 往上拖 |
| 暂停 | P | Start | 右上角按钮 |

## 有什么

- 正反手、切削、截击、扣杀、短球、高球，三种发球。旋转和空气阻力影响飞行与弹跳。
- 跑动有惯性，够球会变弱；体力会消耗，也会恢复。
- 四位对手打法不同，各有三档难度；年糕的速度、技术、稳定、力量可以自己调。
- 快赛、短盘、整盘三种赛制，有占先、抢七和擦网重发。
- 慢动作回放，压线球看鹰眼，裁判用英文报分。
- 背景音乐是为这个游戏写的原创小曲，由代码生成，有击球声时会自动放低。

## 文件

| 文件 | 内容 |
|---|---|
| `index.html` | 页面、样式和说明文字 |
| `game.js` | 规则、物理、对手、计分、声音和输入 |
| `scene.js` | three.js 画面：场景、人物、镜头、回放 |
| `ball.wav`、`crowd.wav` | 剪辑过的击球、落地和观众录音 |

## 素材来源

录音都以 CC0（公有领域）发布，经过剪辑和响度处理：

- 击球：[Freesound 439340](https://freesound.org/s/439340/)、[Freesound 439338](https://freesound.org/s/439338/)，itsadrizzit
- 落地：[BigSoundBank 0584](https://bigsoundbank.com/tennis-ball-bounce-s0584.html)，Joseph Sardin
- 叹气与欢呼：[Freesound 763880](https://freesound.org/s/763880/)、[Freesound 763829](https://freesound.org/s/763829/)，ShangusBurger
- 掌声：[BigSoundBank 3522](https://bigsoundbank.com/applause-from-40-people-6-s3522.html)，Joseph Sardin

3D 使用 [three.js](https://threejs.org/) r147，字体为 Google Fonts 的站酷庆科黄油体。人物和场景都由代码生成。
