# Cat Cursor for Windows (beta)

The same app as on the Mac: animals that follow the pointer or roam the desktop, their things and friends, pointers, click effects, a menu at the tray and a studio.

- `ui/`: the pages. `app.js` is the animal over the desktop, `scene.js` and `things.js` the animals that roam and what they own (each animal is a `pet.html`), `effects.js` the clicks, `pointers.js` makes `.cur` and `.ani` files, `studio.js` is the studio, `stage.html` the drawing inside it, `menu.js` the menu at the tray, `controls.js` what the two share, `shared.js` the settings and voices of all. `ui/data` is written by `scripts/export.sh` on a Mac from the Swift sources; run it again after changing animals, words or voices, and commit the result.
- `scripts/assemble.mjs`: copies the page and the shared drawing code (`Resources`, `ThirdParty/CatCursor`) to `dist/`. Run it before every build.
- `scripts/test.cjs`: checks the assembled page without Windows.
- `scripts/smoke.cjs <app.exe>`: starts the built app on Windows and uses it with the real mouse: following, picking up, pointers, studio, menu, quitting. It moves the mouse and changes settings of the app, so rather run it on GitHub than on your own computer.
- `src-tauri/`: the windows, the pointer and the tray (Rust, Tauri 2).

What it touches in Windows: a mouse hook for the wheel and for clicks on an animal, the time of the last input to tell that somebody is typing (no key is read), the output volume, the entry `Cat Cursor` under `HKCU\…\Run` when it opens at login, and the system pointers while they are replaced. The pointers are only replaced for the session, never in the registry; they come back when the app quits, at its next start after a crash, or when you sign in again.

Build on Windows with Rust and Node installed:

```
node windows/scripts/assemble.mjs
cd windows
npx @tauri-apps/cli@2 icon ../docs/images/icon.png
npx @tauri-apps/cli@2 build
```

GitHub builds the same installer for changes on `main` (artifact `cat-cursor-windows`) and for every release. It is not signed, so Windows warns before running it.

The drawing code in `ThirdParty` has its own terms: see [the notices](../THIRD_PARTY_NOTICES.md).
