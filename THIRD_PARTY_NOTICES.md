# Credits and third-party notices

## Cat cursor by @bitan_builds

The [Cat cursor playground](https://cat-cursor-xi.vercel.app/#play), its cat designs and its animation engine are the work of [@bitan_builds](https://x.com/bitan_builds). The macOS companion uses the original animation system. Images and motion examples in the documentation show the cats in use.

The four JavaScript files in [ThirdParty/CatCursor](ThirdParty/CatCursor) are unmodified animation modules extracted from the original playground. They are included with redistribution permission. [SHA256SUMS](ThirdParty/CatCursor/SHA256SUMS) records the specific snapshot used by this version. The two portraits in `Resources/Portraits` and the cat imagery in the demo and screenshots are rendered from that engine.

The MIT license in this repository applies to the macOS integration and original contributions. It does not grant rights to the author’s animation code or characters. Contact the original author regarding reuse of those works. This project is independent and does not imply endorsement by the original author.

## Pointers from Fletch

The pointer packs in [Resources/Pointers](Resources/Pointers) come from [Fletch](https://github.com/dttdrv/fletch). Each pack keeps its own licence: CC0 1.0, MIT, X11, CC BY 3.0 or CC BY 4.0. [NOTICES.txt](Resources/Pointers/NOTICES.txt), which is also inside the app, names the authors, the sources and the changes and holds the licence texts. Packs under the GPL, the LGPL or CC BY-SA are not included. `scripts/dev/pointers.py` makes the files.

`Sources/CatCursor/App/PointerRecolor.swift` is adapted from Fletch and used under this license:

```
MIT License

Copyright (c) 2026 Fletch contributors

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

## Documentation

The README structure is adapted from [Best-README-Template](https://github.com/othneildrew/Best-README-Template) by Othneil Drew, released under the [Unlicense](https://github.com/othneildrew/Best-README-Template/blob/main/LICENSE.txt).
