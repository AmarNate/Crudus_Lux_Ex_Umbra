# Crudus Lux <> Ex Umbra · DESIGN

Written 7 Dec 2026 from the step 1 boards Nate passed (sheets 1 to 7 in `boards/`). Every rule here was born from this app, not borrowed. Where a value says "measured", it was taken from his own pictures; where it says "on his phone", the real number is set there in step 2.

## The world

The app is a chamber made of Shadow. The dark is not a background, it is the substance. **There is one light in the whole app: the Core**, the colour on the pen, sitting bottom centre. Every control is lit by it and by nothing else: the side of a control that faces the Core catches its colour, the side turned away falls into shadow. Change the colour and the chamber relights. One light, one material, the same way his drawings work.

The shelf spells the name: **Lux** on the left (the light pens), **the Core** in the middle (the <>), **Umbra** on the right (the dark tools).

## The rules

1. **Nothing is a box.** Controls are lamps: glyphs drawn only where light lands. No outlines, no panels. The one exception is a menu, which is a membrane (rule 9).
2. **Lamps switched off keep their colour.** An idle control is teal in the dark: body `#2c4a4e`, edge `#3f6b70`, the catch on its Core side `#8fc9ce`. The tool in use is lit in the pen's colour. **No white anywhere in the chrome.**
3. **The lamps never out-shine the canvas.** Only the Core and the tool in use glow; everything else is a seam.
4. **Finger down, lamps off.** Every control fades out while a finger is on the canvas and comes back on lift. Nothing moves unless he is using it.
5. **Shadow pools where the lamps sit.** A floor of dark rises 210 px from the bottom of the view (0 → 72% → 90%) and a ceiling falls 86 px from the top (80% → 0), so the lamps read over any drawing. Darker field, never brighter chrome.
6. **The shelf** sits on an ellipse around the Core (rx 150, ry 62): pencil 168°, glow pen 136°, mesh marker 58°, shadow tool 26°, eraser −14° (spread so no two touch targets overlap). Glyphs are drawn at 1.45×; every touch target is at least 44 × 44. The one exception is the brightness seam: a 24 px strip along the left edge, 200 px long, so it never steals a stroke that starts near the edge.
   - pencil: a flat chisel of solid colour, hard edges
   - glow pen: a needle of light with its bloom
   - mesh marker: a knot of crossing strands
   - shadow tool: a crescent, hard edge on one side fading on the other
   - eraser: an empty, broken ring
7. **The top row:** undo and redo top left; the menu-tone moon top centre; save and layers (with the layer count under it) top right. View brightness is one seam on the left edge, from 36% to 56% of the view height.
8. **The Core** is a focused lamp: a pale tinted centre, a tight glow, a wider faint halo and its seam. Its colour is the pen's. When the colours fan out, **the scoop** sits 64 px above the Core inside the inner arc: a drop holding the last colour it scooped. In scoop mode the shelf fades to 10% and the drop hangs 74 px over the finger, its point aimed at the spot it reads, so the finger never covers the colour.
9. **Menus are membranes**, rounded 10, their edge lit on the left and top only. Two tones, both dark, switched by the half moon (half lit, half dark):
   - **deep** (the default): face `#03080a` at 88%, edge `#2c4a4e`, words `#5b8a8f`, headings `#3f6b70`
   - **dusk**: face `#24393d` at 62%, edge `#5f9095`, words `#a9cfd3`, headings `#7fb0b5`. Lifted to the teal's dark step and see-through, so a menu separates from the field.
   The tone covers every menu: layers, save, the pen strings, the colour ramp and the pool around the Core.
10. **Words are few and coloured.** System sans, sentence case, 11 px at the smallest, numbers in tabular figures. A selected word is lit in the pen's colour; an idle one wears the tone's word colour. Never white, never grey.

11. **The shelf's edge** (α0.2): one seam just above the lamps' touch reach, lit in the pen's colour at its middle and cooling to nothing at the sides. It is where drawing stops being safe from the lamps; it never brightens the canvas and goes out with the lamps while a finger is down.
12. **A pen is named when it is picked** (α0.2): its name above the Core for a moment, in the catch colour. Shadow and eraser both look like black on black; the name is how he knows which he holds.
13. **The finger / pen switch** sits in the top row beside save (set once and left): a fingertip in finger mode, a nib in pen mode, lit by the Core when it is pen mode.

## The states

- **Resting:** the shelf, the Core, the top row, the brightness seam.
- **Finger down:** the drawing, the dark and the stroke. Nothing else.
- **Pen settings** (hold a pen): three strings rise from it, size, softness and opacity, each with a bead; the part of the string below the bead is lit in the pen's colour. A dab beside them shows what the pen lays down right now. The rest of the shelf dims to 35%.
- **Colours** (tap the Core): the Core grows, a pool of the tone gathers around it, and the colours fan out of it in two arcs. Inner (r 118, 168° → 12°): his own. Outer (r 182, 166° → 14°): Instagram's nine. Spaced so every colour has its own 44 px target. The colour in use carries a ring.
- **A colour's ramp** (hold a colour): its ramp slides out as a straight row, black → the colour → white, the step in use larger.
- **Layers** (tap layers): membranes fan in from the right, newest on top. Each row: a thumbnail of its light, its name, an eye. The layer in use has its edge lit in the pen's colour. The sketch layer has a broken edge and "never in the piece" under its name; it still saves on its own. "new layer" sits at the foot of the stack. The background sits under every layer: black, the teal's dark step `#263c40`, or none. The count reads "n of N", with N the ceiling measured on his phone.
- **Save** (tap save): what (whole piece, this layer, sketch layer), background (as drawn, see-through, on black), size (story 9:16). "save to photos" is one lit seam, not a button box.

## Colours

His own, nearest the Core:

| Name | Value | From |
| --- | --- | --- |
| sapphire | `#4a8cff` | his prism |
| amethyst | `#9b5cff` | his prism |
| ametrine | `#d67ac8` | his prism |
| prism orange | `#ffaa46` | his prism |
| citrine | `#ffd64a` | his prism |
| Nate-RGB red | `#ac3827` | measured off the "Tell me under the table" selfie |
| Nate-RGB cyan | `#65c8cf` | measured off the same selfie |
| deep cosmic teal | `#63b8be` | measured off his crop of that selfie (hue about 186°) |

The teal's ramp, measured: `#0c1718` `#263c40` `#476368` **`#63b8be`** `#86bbc0` `#b0d9dd` `#cae9ef`. Every colour gets a ramp the same way (black → the colour → white).

Instagram's nine, measured off his own screenshot: `#ffffff` `#000000` `#4397ef` `#70c050` `#f6ca5b` `#ef8c34` `#eb4856` `#d12d69` `#a320ba`. White on the glow pen lays near-white; real white only ever comes from a placed Blind.

## The icon

**A, the diamond:** the <> closed into a diamond. The left half is light (Nate-RGB red into pink), the right half is Shadow caged in mesh with a teal seam, and the Core sits where they meet. Files in `icons/`. The words under it on the home screen: **CuL<>ExU**.

## The home (α0.1.2)

Every time the app opens: the Core lights in the Shadow; the light half of the diamond is drawn out of it like a glow-pen stroke (top to left to bottom, red into pink, the needle of light at its tip); the mesh weaves in strand by strand from the seam outward and the teal seam lights; then **Crudus Lux <> Ex Umbra** in the tone's word colour and **draw**, one lit seam with its word (touch target 132 x 56). While it waits, a quiet loop: the Core breathes, a spark runs the light edge and cools, mesh strands catch the light unevenly (the only motion at rest in the app, his ruling 7 Dec 2026). The diamond sits on the golden centre (42% down the view), the name at 66%, draw at 73%. Its colours are the icon's; no white. "draw" pulls the home back in 0.4 s and carries on with the piece. Reduced motion: the still, nothing moving. Checked in `tools/check.py` (the home lines).

## The two renderings

- **Home-screen app:** safe area 62 top, 34 bottom.
- **Chrome:** the address bar on top and the toolbar at the bottom. The board uses 62 + 52 at the top and 78 at the bottom, approximate; his phone sets the real values.

The story frame (9:16) is fitted inside the view and marked by four quiet corner ticks, never a box.

## What gets checked on every build of this UI

These are measurable and get a script in `tools/`:

- no `#ffffff` (or anything brighter than 95% white) in the chrome
- every control's touch target ≥ 44 × 44, and no two targets overlapping
- every menu word keeps at least 4 px from its membrane's edge, and is readable on both tones over the brightest part of the stand-in drawing
- finger down: zero chrome pixels drawn
- the shelf matches the angles and radii above
