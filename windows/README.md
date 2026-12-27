# Cat Cursor for Windows (beta)

An animal that follows the pointer, its paw effects, its voice, and a tray menu to change them. There is no studio window yet.

- `ui/`: the page. `ui/data` is written by `scripts/export.sh` on a Mac from the Swift sources; run it again after changing animals, words or voices, and commit the result.
- `scripts/assemble.mjs`: copies the page and the shared drawing code (`Resources`, `ThirdParty/CatCursor`) to `dist/`. Run it before every build.
- `scripts/test.cjs`: checks the assembled page without Windows.
- `src-tauri/`: the window, the pointer and the tray (Rust, Tauri 2).

Build on Windows with Rust and Node installed:

```
node windows/scripts/assemble.mjs
cd windows
npx @tauri-apps/cli@2 icon ../docs/images/icon.png
npx @tauri-apps/cli@2 build
```

GitHub builds the same installer for changes on `main` (artifact `cat-cursor-windows`) and for every release. It is not signed, so Windows warns before running it.

The drawing code in `ThirdParty` has its own terms: see [the notices](../THIRD_PARTY_NOTICES.md).
