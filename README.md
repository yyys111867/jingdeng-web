# 井灯 · 潮回 · 六井篇（网页版）

**点击即玩**：<https://yyys111867.github.io/jingdeng-web/>

《井灯 · 潮回 · 六井篇》的单屏竖井街机平台网页版：用 Godot 4.6.3 导出为 Web（WebGL 2 / WebAssembly，单线程构建），在浏览器里直接运行，支持 **桌面键盘 / 鼠标** 与 **手机触屏虚拟按键**。

- 原项目（源码、设计稿、Windows 试玩包、Unity / Godot / JS 三套源码）：[yyys111867/jingdeng-ai-pilot](https://github.com/yyys111867/jingdeng-ai-pilot)
- 本仓库只放网页版导出产物与必要说明，游戏内容与主仓库 `JingDengGodot/` 一致，另做了以下适配：内置中文字体（跨平台外观一致）、Web 单线程导出、分数缩放（手机横屏铺满高度）、触屏虚拟按键与暂停/选关/结算触屏操作。

## 玩法

- 每口井至少带回一枚灯芯才过关；每趟最多带回 3 枚，六关最佳成绩合计 18 枚会点亮「十八芯齐明」，同分记更快的回程。
- 取芯前水位静止；取第一枚灯芯后潮水上涨，拿得越多涨得越快。带着灯芯回到「归」字井口按 **E**（网页按钮「取」）带回。
- 青灯每趟限用一次，借灯飞跃时可撞散追人的水鬼。
- 上篇：苔井、悬桥、沉钟；下篇：霜泉（取芯后碰冰印冻结 4 秒）、风窟、月蚀（看顶部风向借力）。

## 操作

**桌面**：`A / D` 或 `← / →` 移动，`空格` 按住跳高、点按跳低，`S / ↓` 穿过平台，`E` 取芯 / 回井，`F` 或点击青灯飞向亮灯，`Esc` 选关，`R` 重开，`M` 静音，`F11` 全屏。按任意键后虚拟按键自动隐藏。

**手机**：屏幕虚拟按键——左下 ◀ ▶；右下「跳」「取」「飞」「下」；右上暂停键开选关（点关卡卡片直接开始）；结算面板用「继续 / 重试 / 选关」。

## 说明与已知限制

- 首次加载需下载约 37 MB 的 WebAssembly 引擎（GitHub Pages 自动 gzip 压缩，实际传输约十几 MB），之后走浏览器缓存。单线程构建不需要 COOP/COEP 响应头，GitHub Pages 可直接托管。
- 存档在浏览器 IndexedDB（`user://`）；清浏览器缓存、换浏览器或无痕模式会丢档。
- 建议使用 Chromium / Firefox 内核的浏览器（需 WebGL 2.0 + WebAssembly）。iOS Safari 上 Godot Web 导出存在已知兼容问题，不保证体验。
- 浏览器禁止自动播放音频，首次点击 / 触屏后才会出声。
- 保存产物内不含源码工程；源码见主仓库 `JingDengGodot/`（Godot 4.6.3 标准版，GL Compatibility）。

## 目录

| 文件 | 说明 |
|---|---|
| `index.html` `index.js` `index.wasm` `index.pck` 等 | Godot 4.6.3 Web 导出产物（单线程、无 GDExtension） |
| `index.audio*.worklet.js` | Godot Web 音频 Worklet |
| `fonts/OFL.txt` | 随包中文字体（Noto Sans SC 子集，wght 550）的 SIL OFL 1.1 许可 |
| `THIRD-PARTY.md` | 第三方组件与许可说明 |
| `LICENSE` | 代码 MIT 许可 |

## 许可

- 代码与导出产物：MIT（见 `LICENSE`）
- 字体：Noto Sans SC，SIL Open Font License 1.1（见 `fonts/OFL.txt`）
- 引擎：Godot Engine 4.6.3，MIT（见 `THIRD-PARTY.md`）
- 美术与音频：AI 生成，随项目作为展示素材提供，不额外附加使用限制；权利归属与可商用性以生成平台条款为准。
