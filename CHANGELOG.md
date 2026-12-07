# Changelog

## α0.1 · the first version · 7 Dec 2026

What was asked: build α0.1 from the passed step 1 boards, all of it, while Nate sleeps; push it if the repo is there, otherwise leave it in the fallback folder. Proofs folded into the build as readouts. Rulings tonight: pressure = the line is as wide as he sets it, plus a taper (a lift while moving thins the tail); the book lamp holds the guide and a feedback box; the smallest pen size is hair thin.

What was done:
- **The light.** Strokes are kept in 16-bit floating buffers, so light piles up past full brightness and is bent toward near-white only at the end, keeping its hue. Nothing reaches flat white.
- **The clean line.** Every touch point is used (coalesced events), nothing is smoothed or rounded; a stroke is drawn into its own buffer with MAX blending, so overlaps inside one stroke never bead and its ends never blob.
- **Five pens:** pencil (flat, full), glow pen (core, glow, seam), mesh marker (strands that cage the light; low opacity is a dark cage, high a shinier strand), shadow tool (edge from defined to muted), eraser.
- **Strings** on every pen: size (down to a hair), softness, opacity, taper, as the pen needs them, with a dab showing what the pen lays.
- **Colours:** his eight nearest the Core, Instagram's nine around them, and a black → colour → white ramp on every colour (the teal's ramp is the one measured off his crop).
- **Layers:** up to the phone's ceiling (measured at start, capped at 12), each with its own glow; the eye; hold to remove; the sketch layer (never in the piece, saves on its own); the background under them all (black, the teal's dark step, none).
- **Undo and redo** for every stroke and every layer added or removed, pixel for pixel.
- **The piece saves as he draws** and reopens where he left it. A piece that cannot be read is never saved over.
- **Save to photos:** the story picture, 1206 × 2144 PNG, whole piece / this layer / sketch layer, as drawn / see-through / on black, through the share sheet; the picture itself to press and hold when the sheet isn't there.
- **The chamber** from DESIGN.md: the lamps go out while a finger is down, the half moon (deep / dusk), the brightness seam, the book (guide + feedback box), the readout (frames a second, touch to light, touch points, layer ceiling, storage, last save).
- **The icon** (A, the diamond) and CuL<>ExU under it on the home screen.

Beyond the ask: none, apart from what the cold reviewer found (below).

Defaults taken (named so they can be changed): the starting sizes and softness of each pen; the glow's core strength and halo; where bright light starts bending (0.78); the taper's length; a hold is 380 ms. All in `js/db.js` under FEEL, for the feel strips.

Found and fixed before shipping:
- the shadow tool's and the eraser's touch targets overlapped (the dark side of the shelf is spread a little; DESIGN.md updated)
- the brightness seam took strokes that started near the left edge (it is now a 24 px strip; DESIGN.md names it as the one exception to the 44 px rule)
- the colour fan's targets overlapped (the arcs are wider; DESIGN.md updated)
- a white pen put white into the chrome (every colour the chrome shows is capped below white)
- from the cold reviewer: the eye and remove buttons on a layer row did nothing; the faded chrome still took a second finger mid-stroke; the share sheet could be refused by Safari (the picture is now made before the tap); a see-through save could write flat white; drawing on a hidden layer was invisible; a piece that failed to load could be saved over; a lost WebGL context left a black screen (it now reopens); vertical slides could be cancelled as a page pan; the last touch point at the lift was dropped; the stroke buffer was cleared whole for every stroke (now only where the last stroke reached); every layer was redrawn every frame while drawing (what is under and over the layer is now set aside once, and only the stroke's box is redrawn)

Not touched: anything not in α0.1 (drawing past the edge and the post cut, golden centre lines, the backup file, placing a Blind, replay). Visibility and background changes are not undo steps.

Needs his hands: the line keeping up with his finger; frames a second on his phone in the heaviest state; the share sheet saving to his camera roll; the home-screen app keeping the piece; copy for Claude; the feel of the glow, the mesh and the shadow edge.

## Step 1 · the look and the layout · 7 Dec 2026

What was asked: start the approved plan at step 1, with three changes to the plan (the eraser moves into α0.1; the sketch layer can be saved on its own, since comp sketches are pieces; layers are in α0.1).

What was done:
- Lived inside the app first: a chamber of Shadow with one light, the Core. The shelf spells the name: Lux, <>, Umbra.
- An inline layout sketch (four states); Nate passed the direction.
- Boards at real iPhone 16 Pro size for every state, in the home-screen app and in Chrome: resting, finger down, pen settings, colours, a colour's ramp, layers, save.
- Fixed before he saw them: lamps lost over a busy drawing (Shadow now pools under the shelf and the top row), tools too small, lit words drawn black (a colour bug), the layers icon not drawing at all (a filter on a flat line).
- His correction: menus were the same black as the field. Added the dusk tone and the half moon toggle; deep stays the default.
- The icon: three concepts; he picked A, the diamond. Label: CuL<>ExU.
- DESIGN.md written from the passed boards.

Rulings taken on the way: two dark tools (the mesh marker and the shadow tool); the pencil as its own pen; every colour gets a black → colour → white ramp; his colours and Instagram's nine measured off his own pictures; always two hands when drawing (shelf bottom centre).

Not touched: anything under the hood. That starts in step 2.
