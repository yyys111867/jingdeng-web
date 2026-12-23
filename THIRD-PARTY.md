# 第三方组件与许可

本仓库的网页可玩版通过 Godot Engine Web 导出生成，运行时会加载以下第三方组件：

## Godot Engine 4.6.3

- 项目：<https://godotengine.org> / <https://github.com/godotengine/godot>
- 许可：MIT License
- 说明：`index.wasm` / `index.js` 等文件为 Godot Engine 4.6.3 官方 Web 导出模板（单线程、无 GDExtension）与项目资源包；引擎以 MIT 许可分发。

```
Copyright (c) 2014-present Godot Engine contributors (see AUTHORS.md).
Copyright (c) 2007-2014 Juan Linietsky, Ariel Manzur.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Noto Sans SC（中文字体）

- 项目：<https://github.com/notofonts/noto-cjk> / <https://fonts.google.com/noto/specimen/Noto+Sans+SC>
- 许可：SIL Open Font License 1.1（全文见 `fonts/OFL.txt`）
- 说明：从 Noto Sans SC 可变字体子集化并实例化为 `wght=550`，仅包含游戏界面用到的字符，随资源包（`index.pck`）内置，用于替换桌面版原先依赖系统字体的渲染方式。

## 其他随包内容

- 游戏美术（像素角色帧、背景等）与背景音乐 / 音效：原项目 AI 生成素材，随项目作为展示素材提供，不额外附加使用限制；权利归属与可商用性以生成平台条款为准（详见主仓库 README）。
- 游戏逻辑与代码：见本仓库 `LICENSE`（MIT）。
