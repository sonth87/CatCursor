# Animals that live on the desktop

As released in 3.0.0 on 31 December 2026, for whoever goes on with it. The animals, their things and their habits are shared by both systems; where this names Swift files, `windows/ui/scene.js` and `things.js` do the same on Windows.

## What there is

Three manners, chosen in the menu: *roam* (the animals live by themselves and ignore the pointer), *near* (they run after a pointer that is close and lose it when it gets away) and *follow* (as before). Up to six animals at once. Each can be picked up, thrown and put down; a setting lets clicks go through them.

| | Postures and habits | Things |
|---|---|---|
| Cats | 60 | 12 |
| Dogs | 49 | 12 |
| Big cats | 37 | 4 to 5 |
| Horses, goats, sheep, apes, cattle | 24 to 27 | 3 to 6 |
| Fowl, pigs, rodents, European dragon | 19 to 22 | 3 to 5 |
| Crab, octopus, snake, Asian dragon | 11 to 14 | 3 |
| Vehicles | 3 | 2 to 3 |

Six tempers (lazy, playful, curious, shy, sweet, grumpy) decide how active an animal is and what it likes.

## Rules to keep

- Every species moves and behaves like its own kind. Animals of one group (all dogs, all cattle) may share movements; nothing of a cat on a dog, a bird or a car.
- Nothing is scripted: no fixed order, number or length. What comes next depends on temper, energy, needs, place, company and what it did just now, and it may be broken off.
- An animal rests facing the way it already faced. It never turns to the viewer to sit, wash or sleep.
- An animal put down on a thing of its own uses it from there. On the things of others it just lands.
- Two animals are never drawn on top of each other for long.
- Each thing is offered only while an animal that uses it is out (`CatFurniture.suits`).
- Playful and curious animals are the most active, lazy ones the least.
- Reference pictures are for learning a posture only; everything is drawn in the style of the app. No emoji.
- `ThirdParty/CatCursor` stays as it is.

## Where things are

| File in `Resources` | What it does |
|---|---|
| `roam.js` | The life of one animal: tasks, tempers, being carried and thrown, what the others are told about it (`card`) |
| `instincts.js` | What it feels like next: needs, moods, what it did lately, getting from one posture to another |
| `moves.js`, `postures.js` | Postures and habits of the cats |
| `kinmoves.js` | The same for all other kinds |
| `pastimes.js` | House, box, bowls, balls, butterfly, leaves |
| `playground.js`, `dens.js` | Tower, bed, tunnel, feather, cloth mouse, catnip, cushion, rope, hydrant: how they are used and drawn |
| `haunts.js`, `lands.js`, `yard.js` | Places of the other species: pond, sand, mud, hay, drum, campfire and so on |
| `pairs.js` | Games between two animals |

In `Sources/CatCursor/Motion`: `Furniture.swift` (which things there are, for whom, where they start), `LooseToys.swift` (what can be thrown and carried), `OnTheWind.swift` (butterfly, leaves), `Pet.swift` and `Roaming.swift` (one window for each animal).

A new thing needs: a drawing in `home.js` or `dens.js`, a case in `CatFurniture` with `suits` and its names in `CatLang`, a task, a wish and a case for being put down on it in `playground.js`, its weight in `instincts.js`, and lines in `TestPlayground.cjs` and `InputTests.swift`.

## How to check

- `scripts/dev/life.cjs`: what the animals do in a few minutes, as text and in per cent.
- `scripts/dev/film.sh`: sheets of pictures of a habit, a thing, a place or a game, without the app.
- `scripts/dev/cpu.sh`: what one and five animals cost in processor time, in the built app. **Actions → macOS → Run workflow** on a branch does this too, with the smoke test and pictures of the screen, for whoever has no Mac at hand.
- `scripts/dev/test-swift.sh`: the Swift tests on a Mac without Xcode.
- The tests in `CONTRIBUTING.md`. Their chance is fixed (`PACK_SEED`, `CHANCE_SEED`), so that they say the same every time; another seed may now and then find two animals too close for a third of a second. `TestPack`, `TestYard` and `TestHaunts` take ten minutes or more each; run them once at the end, and only the part concerned after a failure (`TestHaunts` and `TestPlayground` take a part as an argument).

## Open

- **CPU:** still the largest item. `show` in `overlay.js` keeps the last picture while nothing on it has moved visibly (`STIR`), which halves what one animal costs (0.38 to 0.19 cores on a GitHub Mac) but does little for five (0.70 to 0.67), who are drawn only thirty times a second anyway; what the animal decides goes on in every frame as before, so never save time by calling `step` less often: that changes what they do. What is left is the drawing itself, 2 to 7 ms a picture.
- **main 2.0.1 is merged in**, with its pointer gap of up to 100 px. That gap is only for *follow*: `setRoom` in `overlay.js` makes the canvas larger for it, and an animal on its own always has the usual 480 (`setRoom(0)` in `roam.js`, `place` in `Pet.swift`).
- `evict` (taking somebody's bed) and `herd` (a dog and its flock) pass their tests but have not been looked at in pictures.
- The menu and the settings window were made for one animal and are out of date. A new design has been put off; it should not look like ordinary software.
- The scratching post and climbing are in the code but not offered.
- Nothing of this is on Windows.
