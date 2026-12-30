# Frame a Room

Hands-on building lessons for construction interns: frame a wall, pour a foundation, read the plans, and spot the hazards. It runs in the Meta Quest 3 browser, with no app install and no desktop. It also plays on a phone, tablet or computer.

## Play in VR

1. Host `index.html` at an `https://` address. This repository uses GitHub Pages: https://tray2026.github.io/frame-a-room/
2. On the Quest 3, open the browser and go to that address.
3. Select **Enter VR**.

| Action | Controllers | Hands |
|---|---|---|
| Grab a piece | Point, hold the trigger | Point, pinch and hold |
| Place it | Aim at the outline, let go | Same |
| Walk | Left stick, any direction | Step, or pinch an orange floor ring |
| Turn | Right stick left or right | Turn your body |
| Teleport | Push right stick forward, let go | Pinch an orange floor ring |
| X-ray (once unlocked) | A or X button | Button on the sign |

## Change it

- `src/lessons.js`: the lesson list, and the foundation, plans and hazards lessons. Add a new lesson to the list at the bottom.
- `src/steps.js`: the wall framing lesson
- `src/building.js`: the room and what the crew adds
- `src/world.js`: materials and surroundings
- `src/main.js`: controls, sign and movement

`npm install`, then `node build.mjs` writes `index.html`, a single self-contained file.

## Test

- `node test/play.cjs flat 0`: play lesson 0 with a mouse, wrong answers included
- `node test/play.cjs xr 0`: the same in an emulated Quest 3
- `node test/walk.cjs`: walking, turning and floor height

This is a learning aid, not safety training. Plans and local code decide real sizes, spacing and fastening.
