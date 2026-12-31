<a id="readme-top"></a>
<div align="center">
  <img src="docs/images/icon.png" alt="Cat Cursor app icon" width="96" height="96">
  <h1>Cat Cursor</h1>
  <p>A little animal that chases your pointer, catches what you drag, and falls asleep when you stop. For macOS, with a Windows beta.</p>
  <p>
    <a href="https://github.com/sonth87/CatCursor/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/sonth87/CatCursor?color=21564d&amp;label=download"></a>
    <a href="https://github.com/sonth87/CatCursor/actions/workflows/macos.yml"><img alt="macOS build" src="https://github.com/sonth87/CatCursor/actions/workflows/macos.yml/badge.svg?branch=main"></a>
    <img alt="macOS 14 or later" src="https://img.shields.io/badge/macOS-14%2B-353535?logo=apple">
    <img alt="Windows 10 or later, beta" src="https://img.shields.io/badge/Windows-beta-0078d4">
    <a href="#license"><img alt="MIT for the app code" src="https://img.shields.io/badge/app_code-MIT-d79626"></a>
  </p>
  <p>
    <strong><a href="https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-macOS-universal.dmg">Download for Mac ↓</a></strong>
    · <strong><a href="https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-Windows-x64-setup.exe">Windows beta ↓</a></strong>
    · <a href="README.vi.md">Tiếng Việt</a>
    · <a href="README.zh-CN.md">简体中文</a>
    · <a href="https://github.com/sonth87/CatCursor/issues/new?template=bug.yml">Report a bug</a>
    · <a href="https://github.com/sonth87/CatCursor/issues/new?template=idea.yml">Suggest a feature</a>
  </p>
  <img src="docs/images/demo.gif" width="880" alt="The orange tabby meows, the black cat chases the pointer and swats at a click.">
</div>

<details>
  <summary>Table of contents</summary>
  <ol>
    <li><a href="#about">About</a></li>
    <li><a href="#getting-started">Getting started</a></li>
    <li><a href="#usage">Usage</a></li>
    <li><a href="#building-from-source">Building from source</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
    <li><a href="#contact">Contact</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>

## About

Cat Cursor lives in your menu bar, or in the tray on Windows. Move slowly to take a walk, flick the pointer across your desktop to start a chase, or drag a window and watch the paws hold on. The transparent overlay lets clicks and drops reach the app underneath.

<img src="docs/images/animals.png" width="880" alt="Fifteen of the animals, among them a hamster, a buffalo, a tiger, a cat, a dragon, a snake, a unicorn and a crab.">

- **54 looks**: the twelve animals of the zodiac with their relatives, cats, dogs, a crab, an octopus and ten vehicles, the Titanic among them. Leave her alone and she meets her iceberg. Each moves and sounds in its own way.
- **Things to wear**: a tangerine, a duckling, hats, glasses, a siren for the roof and more.
- **7 paw effects**: light ribbon, lightning, fire, ice, earthquake, shadow and stardust, from sparse to dense.
- **Kitty**, **Toe Beans** and **Boop**, a black cat and two paws that are full sets of 23 pointers, and **171 more** from [Fletch](https://github.com/dttdrv/fletch), and simple shapes in any colour, instead of the system arrow (Mac).
- **22 click effects**: water ripples, cracked ground, rays, swirling streamers, maple leaves, twigs, hearts, confetti and more (Mac).
- **A studio**: change the coat, eyes, ears, tail, accessories and speech bubble, throw a random coat and keep the ones you like.

The idea, the original cats and their animation engine come from [@bitan_builds](https://x.com/bitan_builds) and the [Cat cursor playground](https://cat-cursor-xi.vercel.app/#play).

**Built with** Swift, AppKit, SwiftUI and WebKit on the Mac, Rust and Tauri on Windows, and Canvas on both.

## Getting started

### macOS

One download works on **Apple silicon and Intel Macs running macOS Sonoma 14 or later**.

1. Download the [DMG](https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-macOS-universal.dmg) or [ZIP](https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-macOS-universal.zip).
2. Open the disk image or extract the ZIP. Drag **Cat Cursor.app** to **Applications**.
3. Open **Cat Cursor**. Look for an animal's face in the menu bar. There is no Dock window.

#### If macOS only offers “Move to Trash”

The first time you open Cat Cursor, macOS says it could not verify the app and offers **Move to Trash**. The app is not broken. Do this once:

1. In that message choose **Done**, not *Move to Trash*.

   <img width="260" alt="The message “Cat Cursor” Not Opened with the buttons Move to Trash and Done; Done is marked (1)" src="docs/images/macos-not-opened.png">

2. Open **Apple menu → System Settings → Privacy & Security**.
3. Scroll down to **Security**. Beside the line saying that Cat Cursor was blocked, choose **Open Anyway**. The button stays for about an hour. If it is missing, open Cat Cursor once more and come back.

   <img width="600" alt="System Settings with Privacy & Security selected in the sidebar (2) and the Open Anyway button beside “Cat Cursor” was blocked (3)" src="docs/images/macos-open-anyway.png">

4. Confirm with **Open Anyway** and your password or Touch ID. From then on the app opens normally.

> **Why is this needed?** Apple only verifies apps from members of its paid Developer Program. Cat Cursor is a free hobby project and I cannot afford the yearly fee yet, so the app is **not signed with a Developer ID and not notarized by Apple**. Sorry for the extra steps, and thank you for understanding. Only do this if you downloaded the app from this repository and trust it. The source code is all here, and you can [build it yourself](#building-from-source).

### Windows (beta)

For 64-bit **Windows 10 and 11**.

1. Download the [installer](https://github.com/sonth87/CatCursor/releases/latest/download/CatCursor-Windows-x64-setup.exe) and run it.
2. Look for the Cat Cursor icon in the tray, possibly behind the **^** arrow. Click it and choose **Customize…** to open the studio, or pick an animal, an effect and a size straight from the menu.

> The installer is **not signed**, so SmartScreen may warn. If you trust the download, choose **More info → Run anyway**. The Windows version is new and barely tested. It does not hide the system pointer yet. [Tell us what goes wrong](https://github.com/sonth87/CatCursor/issues).

<details>
<summary>Verify your download</summary>

Save [SHA256SUMS](https://github.com/sonth87/CatCursor/releases/latest/download/SHA256SUMS) beside the file from the same release. For the DMG, run the following in Terminal. Substitute `.zip` for `.dmg` if needed.

```sh
cd ~/Downloads
grep '  CatCursor-macOS-universal[.]dmg$' SHA256SUMS | shasum -a 256 -c -
```

The result should end in `OK`. On Windows, compare the output of this command in PowerShell with the line in the file:

```powershell
Get-FileHash $HOME\Downloads\CatCursor-Windows-x64-setup.exe
```

Checksums verify file integrity, not developer identity.

</details>

## Usage

<img align="right" width="420" alt="The studio: a black cat on its stage, sliders for size, opacity, gap and speed, and the gallery of animals below" src="docs/images/settings.png">

Click the **face in the menu bar → Customize…** to open the studio, or on Windows the **tray icon → Customize…**. Pick an animal, change how it looks, choose a paw effect, and set the size, gap and speed. Changes are saved automatically. On the Mac, **⌃⌥⌘C** shows or hides the animal.

**Try a chase.** Drag **Max follow speed** to the left, then move the pointer quickly. Your animal runs to catch up. Move the slider all the way right for instant tracking.

While you drag, the paws stay at the actual grab point. To stop the app, choose **Quit** from the menu.

<br clear="right">

| Try this | What it does |
| --- | --- |
| Move slowly, then quickly | Walks, runs and bounds; snakes and dragons undulate |
| Click, right-click or middle-click | Swats with one paw or both |
| Hold and drag | Holds on with its front paws |
| Scroll | Rolls or digs along with the wheel or trackpad |
| Change output volume (Mac) | Calls out: meows, barks, moos, roars… |
| Shake gently or vigorously | Purrs and turns, or spins and tumbles |
| Launch another app (Mac) | Briefly shows a waiting animation |
| Leave the pointer still, then move | Plays, sits down, naps and wakes up |

**Privacy.** Everything is bundled for offline use. The app observes pointer position, button state and scrolling, and on the Mac also app launches, output volume changes and how many keys were pressed, never which ones. It does not inspect dragged files, record audio, collect typed text or send usage analytics.

## Building from source

**macOS**: a Mac with Xcode 26 or later, Swift 6.2 or later and the Xcode command-line tools.

```sh
git clone https://github.com/sonth87/CatCursor.git
cd CatCursor
swift test
./scripts/build.sh
open "dist/Cat Cursor.app"
```

Run `./scripts/package.sh` to generate the universal DMG, ZIP and checksums in `dist/`. See [CONTRIBUTING.md](CONTRIBUTING.md) for the rendering tests.

**Windows**: Rust and Node. The steps are in [windows/README.md](windows/README.md).

## Roadmap

- [x] The twelve zodiac animals, paw effects and a studio
- [x] First Windows beta
- [x] A studio on Windows
- [ ] Signed downloads for both systems

## Contributing

Small, focused contributions are welcome. Start with the [development guide](CONTRIBUTING.md) or [open an issue](https://github.com/sonth87/CatCursor/issues).

## License

The app code is available under the [MIT License](LICENSE). The original cat designs and animation engine are redistributed with permission and are not covered by this MIT license. See [third-party notices](THIRD_PARTY_NOTICES.md) for attribution and scope.

## Contact

[sonth87](https://github.com/sonth87) · [Issues and feedback](https://github.com/sonth87/CatCursor/issues) · [Releases](https://github.com/sonth87/CatCursor/releases)

## Acknowledgments

- Thank you to **[@bitan_builds](https://x.com/bitan_builds)** for the cats, their expressive animation and the [playground](https://cat-cursor-xi.vercel.app/#play) that inspired this project.
- Thank you to **[@dttdrv](https://github.com/dttdrv)** and everyone who drew for [Fletch](https://github.com/dttdrv/fletch), for the pointer packs. Who made which pack is in [NOTICES.txt](Resources/Pointers/NOTICES.txt).
- README adapted from [Best-README-Template](https://github.com/othneildrew/Best-README-Template) by [@othneildrew](https://github.com/othneildrew).

<p align="right"><a href="#readme-top">Back to top ↑</a></p>
