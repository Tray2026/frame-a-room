# Frame a Room

A hands-on wood-framing lesson for construction interns. It runs in the Meta Quest 3 browser, with no app install and no desktop. It also plays on a phone, tablet or computer.

## Play in VR

1. Host `index.html` at an `https://` address. This repository uses GitHub Pages: https://tray2026.github.io/frame-a-room/
2. On the Quest 3, open the browser and go to that address.
3. Select **Enter VR**.

| Action | Controllers | Hands |
|---|---|---|
| Grab a piece | Point, hold the trigger | Point, pinch and hold |
| Place it | Aim at the outline, let go | Same |
| Turn | Thumbstick left or right | Turn your body |
| Move | Push thumbstick forward, let go | Pinch an orange floor ring |
| X-ray (after step 20) | A or X button | Button on the sign |

## Change it

- `src/steps.js`: lesson text, choices and answers
- `src/building.js`: the room and what the crew adds
- `src/world.js`: materials and surroundings
- `src/main.js`: controls, sign and movement

`npm install`, then `node build.mjs` writes `index.html`, a single self-contained file.

## Test

- `node test/flat.cjs <output folder>`: full playthrough with a mouse
- `node test/xr.cjs <output folder>`: full playthrough in an emulated Quest 3

This is a learning aid, not safety training. Plans and local code decide real sizes, spacing and fastening.
