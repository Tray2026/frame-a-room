# Frame a Room

Hands-on construction lessons for interns, in two categories. **Residential** (19 lessons) follows a house from site prep to the final walkthrough. **Commercial** (16 lessons) covers how large jobs run, steel, concrete, block, flat roofs, building systems, fire protection, accessibility and closeout. Each lesson teaches a topic before asking about it. In **Build your own**, players design a house or a commercial building with the same systems, walk through it at full size, and have it inspected. It runs in the Meta Quest 3 browser, with no app install and no desktop. It also plays on a phone, tablet or computer.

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
| Sit or stand | Lessons, then Height | Same |
| X-ray (once unlocked) | A or X button | Button on the sign |

## Build your own

Pick Residential or Commercial. In VR the lot sits on a table as a small model. **Step inside** makes it full size. On a screen, drag beside the lot to turn it, and use the wheel or a pinch to zoom.

| Action | Controllers | Screen |
|---|---|---|
| Place a part | Pick it on the sign, point, pull the trigger | Pick it, then click |
| Lay floors, long walls | Hold the trigger and drag | Click and drag |
| Turn a part | A or X button, or Turn it | R key, or Turn it |
| Move a part | With no part picked, hold the trigger on it | Click and drag it |
| Turn the model | Right stick | Drag beside the lot, or a right-button drag |

Pipes, wires and ducts connect on their own once a source is placed. **Inspect** lists what is missing, points to it, and names the lesson that teaches it. One building per mode is saved in the browser.

**Location** moves the lot to a suburb, city, country, desert, beach or mountain setting, each with its own neighboring buildings and a note on how that place affects construction. Neighbors can be turned off. On a screen, neighbors that block the view of the lot are hidden until the camera moves.

## Job sites and sound

Residential lessons take place on a neighborhood street, next to a house that is being framed. Commercial lessons take place downtown, next to a steel frame and a working tower crane.

Each category has its own background music and job site ambience. Placing a piece sounds like its material: wood, metal, masonry, wet concrete, glass and so on. **Sound**, in the main menu, sets the music and the effects to off, low, medium or high. All of it is generated in the browser, so there are no audio files.

## Graphics

Surfaces use generated color, relief and roughness textures. A cloud sky lights the scene and reflects in glass, and buildings, trees and grass cast or catch real shadows. Computers also get ambient shading, bloom and film-style color. Headsets and phones skip that last step to keep the frame rate up.

**Graphics: high / fast** is in the main menu. If the game runs slowly for a few seconds it switches to fast by itself, unless the player has picked a setting.

## Change it

- `src/lessons.js`: the lesson list, and the foundation, plans and hazards lessons. Add a new lesson to the list at the bottom.
- `src/more.js`: residential teaching pages shown before each question, plus extra steps
- `src/trades.js`: the site, floor, stairs, roofing, window, brick, plumbing, electrical, heating and cooling, insulation, drywall, painting, flooring, cabinet and walkthrough lessons
- `src/commercial.js`: commercial job basics, safety, structure and exterior lessons, with their teaching pages
- `src/commercial2.js`: commercial systems, interior and closeout lessons, with their teaching pages
- `src/steps.js`: the wall framing lesson
- `src/building.js`: the room and what the crew adds
- `src/parts.js`: build mode catalogue, with every part, finish and roof
- `src/plan.js`: build mode rules, automatic pipe and wire routes, the inspector, and the two finished examples
- `src/build.js`: build mode drawing, pointing, editing and menus
- `src/places.js`: build mode locations, neighboring buildings, streets and scenery
- `src/gfx.js`: surface textures, sky, lighting, computer-only film effects and the graphics setting
- `src/nature.js`: trees, bushes and grass
- `src/jobsite.js`: the residential and commercial lesson surroundings
- `src/audio.js`: music, ambience and sound effects
- `src/world.js`: materials and the practice slab
- `src/main.js`: controls, sign and movement

`npm install`, then `node build.mjs` writes `index.html`, a single self-contained file.

## Test

- `node test/play.cjs flat plumbing`: play one lesson with a mouse, wrong answers included
- `node test/play.cjs xr plumbing`: the same in an emulated Quest 3
- `bash test/all.sh`: every lesson in both modes, plus walking and height
- `node test/build.cjs flat 0`: build mode, `flat` or `xr`, `0` for residential or `1` for commercial
- `node test/audio.cjs`: sound levels, the Sound menu, and the right tune for each category
- `node test/walk.cjs`: walking, turning and floor height

This is a learning aid, not safety training. Plans and local code decide real sizes, spacing and fastening.
