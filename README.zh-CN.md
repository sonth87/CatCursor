<a id="readme-top"></a>
<div align="center">
  <img src="docs/images/icon.png" alt="Cat Cursor 应用图标" width="96" height="96">
  <h1>Cat Cursor</h1>
  <p>跟着鼠标跑的小动物。移动时它会追上来，拖动窗口时它会伸爪抓住，停下来就趴着睡觉。支持 macOS，另有 Windows 测试版。</p>
  <p>
    <a href="https://github.com/sonth87/CatCursor/releases/latest"><img alt="最新版本" src="https://img.shields.io/github/v/release/sonth87/CatCursor?color=21564d&amp;label=download"></a>
    <a href="https://github.com/sonth87/CatCursor/actions/workflows/macos.yml"><img alt="构建状态" src="https://github.com/sonth87/CatCursor/actions/workflows/macos.yml/badge.svg?branch=main"></a>
    <img alt="macOS 14 或更高版本" src="https://img.shields.io/badge/macOS-14%2B-353535?logo=apple">
    <img alt="Windows 10 或更高版本，测试版" src="https://img.shields.io/badge/Windows-beta-0078d4">
    <a href="#许可"><img alt="应用代码采用 MIT 许可" src="https://img.shields.io/badge/app_code-MIT-d79626"></a>
  </p>
  <p>
    <strong><a href="https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-macOS-universal.dmg">下载 Mac 版 ↓</a></strong>
    · <strong><a href="https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-Windows-x64-setup.exe">Windows 测试版 ↓</a></strong>
    · <a href="README.md">English</a>
    · <a href="README.vi.md">Tiếng Việt</a>
    · <a href="https://github.com/sonth87/CatCursor/issues/new?template=bug.yml">反馈问题</a>
    · <a href="https://github.com/sonth87/CatCursor/issues/new?template=idea.yml">提出建议</a>
  </p>
  <img src="docs/images/demo.gif" width="880" alt="橘猫喵喵叫，黑猫追着光标跑，点击时伸出爪子。">
</div>

<details>
  <summary>目录</summary>
  <ol>
    <li><a href="#关于项目">关于项目</a></li>
    <li><a href="#安装">安装</a></li>
    <li><a href="#使用">使用</a></li>
    <li><a href="#从源码构建">从源码构建</a></li>
    <li><a href="#计划">计划</a></li>
    <li><a href="#参与贡献">参与贡献</a></li>
    <li><a href="#许可">许可</a></li>
    <li><a href="#联系与致谢">联系与致谢</a></li>
  </ol>
</details>

## 关于项目

Cat Cursor 用一个支持点击穿透的透明浮窗，让小动物跟着鼠标穿梭在不同应用之间。正常点击、选字、拖文件仍由下面的应用处理。

<img src="docs/images/animals.png" width="880" alt="十五种动物，包括仓鼠、水牛、老虎、猫、龙、蛇、独角兽和螃蟹。">

- **54 种外观**：十二生肖及其近亲、猫、狗、螃蟹、章鱼和十种交通工具（包括会撞上冰山的泰坦尼克号），动作和声音各不相同。
- **可佩戴的小物**：橘子、小鸭子、帽子、眼镜、车顶警灯等等。
- **7 种脚下特效**：光带、闪电、火焰、冰雪、震波、暗影和星尘，疏密可调。
- **自定义工作室**：可更改毛色、眼睛、耳朵、尾巴、配饰和气泡文字，也可以随机生成花纹并保存。

本应用的创意、最初的小猫与动画引擎均来自 [@bitan_builds](https://x.com/bitan_builds) 及其 [Cat cursor 网页](https://cat-cursor-xi.vercel.app/#play)。

Mac 版使用 Swift、AppKit、SwiftUI 和 WebKit，Windows 版使用 Rust 和 Tauri。

## 安装

### macOS

适用于 **macOS 14 Sonoma 及以上**。Apple 芯片与 Intel Mac 使用同一个安装包。

1. 下载 [DMG 安装包](https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-macOS-universal.dmg) 或 [ZIP 压缩包](https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-macOS-universal.zip)。
2. 打开磁盘映像或解压 ZIP，将 **Cat Cursor.app** 拖入「应用程序」。
3. 启动后，在菜单栏寻找动物头像。应用没有常驻的 Dock 窗口。

#### 如果 macOS 只提示“移到废纸篓”

首次打开 Cat Cursor 时，macOS 会提示无法验证此应用，并建议**移到废纸篓**。应用并没有损坏，只需操作一次：

1. 在提示中点击**完成**，不要点击“移到废纸篓”。

   <img width="260" alt="“Cat Cursor”未打开的提示，包含“移到废纸篓”和“完成”两个按钮，已标出“完成”（1）" src="docs/images/macos-not-opened.png">

2. 打开**苹果菜单 → 系统设置 → 隐私与安全性**。
3. 向下滚动到**安全性**，在 Cat Cursor 已被阻止的提示旁点击**仍要打开**。此按钮只保留约一小时；如果没有看到，请再打开一次 Cat Cursor，然后回到这里。

   <img width="600" alt="系统设置：在侧边栏选择“隐私与安全性”（2），然后点击 Cat Cursor 被阻止提示旁的“仍要打开”（3）" src="docs/images/macos-open-anyway.png">

4. 再次点击**仍要打开**，并输入密码或使用触控 ID 确认。之后即可正常打开。

> **为什么需要这样做？** Apple 只验证付费 Apple Developer 计划成员的应用。Cat Cursor 是免费的业余项目，我暂时负担不起年费，因此安装包**没有 Developer ID 签名，也未经 Apple 公证**。给你添麻烦了，感谢理解。请仅在从本仓库下载并信任此应用时这样操作。全部源代码都在这里，你也可以[自行构建](#从源码构建)。

### Windows（测试版）

适用于 64 位 **Windows 10 和 11**。

1. 下载并运行[安装程序](https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-Windows-x64-setup.exe)。
2. 在系统托盘中寻找 Cat Cursor 图标（可能在 **^** 里），点击后选择**自定义...** 打开工作室，也可以直接在菜单里选择动物、特效和大小。

> 安装程序**没有签名**，SmartScreen 可能会发出警告。如果你信任此下载，请选择**更多信息 → 仍要运行**。Windows 版刚刚推出，测试很少，暂时不会隐藏系统光标。[欢迎反馈问题](https://github.com/sonth87/CatCursor/issues)。

<details>
<summary>如何校验下载文件</summary>

将同一版本的 [SHA256SUMS](https://github.com/sonth87/CatCursor/releases/latest/download/SHA256SUMS) 和安装包保存在「下载」目录。在终端运行以下命令。若下载 ZIP，请将命令里的 dmg 换为 zip。

```sh
cd ~/Downloads
grep '  CatCursor-macOS-universal[.]dmg$' SHA256SUMS | shasum -a 256 -c -
```

输出末尾应该显示 `OK`。在 Windows 上，请将 PowerShell 中以下命令的结果与文件中的对应行比较：

```powershell
Get-FileHash $HOME\Downloads\CatCursor-Windows-x64-setup.exe
```

校验和可以检查文件是否完整，无法证明开发者身份。

</details>

## 使用

<img align="right" width="420" src="docs/images/settings-zh.png" alt="自定义工作室：舞台上的老虎、各种滑杆，以及下方的动物列表">

点击**菜单栏头像 → 自定义...** 打开工作室；在 Windows 上，点击**托盘图标 → 自定义...**。选择动物、更改外观、挑选脚下特效，并调整大小、间距和速度，设置会自动保存。在 Mac 上按 **⌃⌥⌘C** 可显示或隐藏小动物。

想让它追着光标跑，可以把最大跟随速度往左调，再快速移动鼠标。拉到最右端就是即时跟随。

拖拽时，双爪会贴住真实拖拽点。需要结束时，在菜单中选择「退出」。

<br clear="right">

| 操作 | 小动物的反应 |
| --- | --- |
| 慢慢移动、快速移动 | 散步、奔跑、跳跃；蛇和龙会蜿蜒前进 |
| 左键、右键、中键 | 单爪或双爪拍击 |
| 长按并拖动 | 前爪抓住 |
| 鼠标滚轮、触控板滚动 | 翻滚或刨地 |
| 调节输出音量（Mac） | 发出叫声 |
| 轻摇、快速来回摇晃 | 打呼噜转圈、转晕跌倒 |
| 启动其他应用（Mac） | 短暂显示等待动画 |
| 停止移动、再次移动 | 玩耍、坐下、睡觉、醒来 |

**隐私**　所有内容均随应用内置，可离线使用。应用在本机读取指针位置、按键状态和滚动事件；Mac 版还会读取应用启动事件、输出音量变化和键盘按键次数，但不会读取按了哪个键。不会读取被拖动文件的内容、录音、记录输入的文字或发送使用统计。

## 从源码构建

**macOS**：需要 Xcode 26 或更高版本、Swift 6.2 或更高版本和命令行工具。

```sh
git clone https://github.com/sonth87/CatCursor.git
cd CatCursor
swift test
./scripts/build.sh
open "dist/Cat Cursor.app"
```

运行 `./scripts/package.sh` 可在 `dist/` 生成通用 DMG、ZIP 及校验文件。更多细节请看[开发指南](CONTRIBUTING.md)。

**Windows**：需要 Rust 和 Node，步骤见 [windows/README.md](windows/README.md)。

## 计划

- [x] 十二生肖、脚下特效和自定义工作室
- [x] 首个 Windows 测试版
- [x] Windows 版自定义工作室
- [ ] 为两个系统的安装包签名

## 参与贡献

欢迎提交范围明确的改进。可以先阅读[贡献指南](CONTRIBUTING.md)，或在 [Issues](https://github.com/sonth87/CatCursor/issues) 里反馈问题。

## 许可

应用代码采用 [MIT 许可](LICENSE)。原作者的猫咪设计和动画引擎经授权随应用分发，不在本项目 MIT 许可范围内，详见[第三方声明](THIRD_PARTY_NOTICES.md)。

## 联系与致谢

- 维护者 [sonth87](https://github.com/sonth87) · [反馈与建议](https://github.com/sonth87/CatCursor/issues) · [发布记录](https://github.com/sonth87/CatCursor/releases)
- 感谢原作者 **[@bitan_builds](https://x.com/bitan_builds)** 创作了这两只猫和灵动的动画。[原版 Cat cursor](https://cat-cursor-xi.vercel.app/#play) 是这个项目的灵感来源。
- 感谢 **[@dttdrv](https://github.com/dttdrv)** 以及为 [Fletch](https://github.com/dttdrv/fletch) 绘制指针的各位作者。每款指针的作者见 [NOTICES.txt](Resources/Pointers/NOTICES.txt)。
- 本文档采用 [@othneildrew](https://github.com/othneildrew) 的 [Best-README-Template](https://github.com/othneildrew/Best-README-Template) 结构。

<p align="right"><a href="#readme-top">回到顶部 ↑</a></p>
