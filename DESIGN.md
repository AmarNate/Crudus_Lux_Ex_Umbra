# Crudus Lux <> Ex Umbra · DESIGN

Written 7 Dec 2026 from the step 1 boards Nate passed (sheets 1 to 7 in `boards/`); rules 14 to 16 added 20 Dec 2026 (α0.3), rules 17 to 20 the same night (α0.4); rules 29 to 34 added 27 Dec 2026 (α0.6), when he handed the whole layout and motion over: where they and an older rule disagree, they win. Every rule here was born from this app, not borrowed. Where a value says "measured", it was taken from his own pictures; where it says "on his phone", the real number is set there in step 2.

## The world

The app is a chamber made of Shadow. The dark is not a background, it is the substance. **There is one light in the whole app: the Core**, the colour on the pen, sitting bottom centre. Every control is lit by it and by nothing else: the side of a control that faces the Core catches its colour, the side turned away falls into shadow. Change the colour and the chamber relights. One light, one material, the same way his drawings work.

The shelf spells the name: **Lux** on the left (the light pens), **the Core** in the middle (the <>), **Umbra** on the right (the dark tools).

## The rules

1. **Nothing is a box.** Controls are lamps: glyphs drawn only where light lands. No outlines, no panels. The one exception is a menu, which is a membrane (rule 9).
2. **Lamps switched off keep their colour.** An idle control is teal in the dark: body `#2c4a4e`, edge `#3f6b70`, the catch on its Core side `#8fc9ce`. The tool in use is lit in the pen's colour. **No white anywhere in the chrome.**
3. **The lamps never out-shine the canvas.** Only the Core and the tool in use glow; everything else is a seam.
4. **Finger down, lamps off.** Every control fades out while a finger is on the canvas and comes back on lift. Nothing moves unless he is using it.
5. **Shadow pools where the lamps sit.** A floor of dark rises 210 px from the bottom of the view (0 → 72% → 90%) and a ceiling falls 86 px from the top (80% → 0), so the lamps read over any drawing. Darker field, never brighter chrome.
6. **The shelf** (α0.3: the basin's slope) sits on an ellipse around the Core (rx 128, ry 70): pencil 184°, glow pen 146°, mesh marker 66°, shadow tool 32°, eraser −6°. Glyphs are drawn at 1.45×; every touch target is at least 44 × 44 and no two overlap (centres at least 44 apart). The one exception is the brightness seam: a 24 px strip along the left edge, 200 px long, so it never steals a stroke that starts near the edge.
   - pencil: a flat chisel of solid colour, hard edges
   - glow pen: a needle of light with its bloom
   - mesh marker: a knot of crossing strands
   - shadow tool: a crescent moon of its own shape, thick at its back and thinning to two tips (α0.3: no disc laid over a ring, so it reads on any background)
   - eraser: an empty, broken ring
7. **The top row** (α0.3) keeps only what is rare: the book (the guide) top left, the menu-tone moon top centre, save top right, and since α0.4 **the link** just left of save (the two halves of the <> joined by a seam, lit in the pen's colour while linked). View brightness is one seam on the left edge, from 36% to 56% of the view height.
8. **The Core** is a focused lamp: a pale tinted centre, a tight glow, a wider faint halo and its seam. Its colour is the pen's. When the colours fan out, **the scoop** sits 64 px above the Core inside the inner arc: a drop holding the last colour it scooped. In scoop mode the shelf fades to 10% and the drop hangs 74 px over the finger, its point aimed at the spot it reads, so the finger never covers the colour.
9. **Menus are membranes**, rounded 10, their edge lit on the left and top only. Two tones, both dark, switched by the half moon (half lit, half dark):
   - **deep** (the default): face `#03080a` at 88%, edge `#2c4a4e`, words `#5b8a8f`, headings `#3f6b70`
   - **dusk**: face `#24393d` at 62%, edge `#5f9095`, words `#a9cfd3`, headings `#7fb0b5`. Lifted to the teal's dark step and see-through, so a menu separates from the field.
   The tone covers every menu: layers, save, the pen strings, the colour ramp and the pool around the Core.
10. **Words are few and coloured.** System sans, sentence case, 11 px at the smallest, numbers in tabular figures. A selected word is lit in the pen's colour; an idle one wears the tone's word colour. Never white, never grey.

11. **The shelf's edge** (α0.2), now **the basin's seam** (α0.3): an arc round the Core, 0.6 view-widths wide, as tall as it must be to clear every lamp's touch box by 6 points at that lamp's own x (the wall lamps' outer corners included). Lit in the pen's colour at its middle, cooling to nothing toward the walls. It is where drawing stops being safe from the lamps; it never brightens the canvas and goes out with the lamps while a finger is down. On his phone it gives the sides back to the canvas (the seam meets the walls lower than the old straight edge) and takes about 14 points over the Core.
12. **A pen is named when it is picked** (α0.2): its name above the Core for a moment, in the catch colour. Shadow and eraser both look like black on black; the name is how he knows which he holds.
13. **The finger / pen switch**: a fingertip in finger mode, a nib in pen mode, lit by the Core when it is pen mode. Since α0.3 it stands on the basin's rim (rule 14).
14. **The basin** (α0.3, his 9 Dec note: the lower part of the screen was under-used). The bottom is a basin round the Core, with its lamps at three depths: the Core on its floor, the five pens on its slope, and on its rim, up the two walls, what he reaches for mid-drawing: **undo** (low) and **redo** (high) on the left wall, **layers** (low, its count just above it) and **the finger / pen switch** (high) on the right wall, 30 points in from the side, 30 and 82 points up from the bottom. The rim stands furthest from the light, so it catches the least of it; what is in use catches more. The rim goes out (and cannot be pressed) while the strings, the colours, a ramp or the scoop are open. The layers rise from their lamp and stop 10 points above the seam.
15. **REAL LUX: obsidian and one light** (α0.3, his yes 20 Dec). The chamber's own finish, from his REAL LUX words ("the gradient depth of the background and those sleek lines", lines that "flow gradient like", "shiny but matte-ish", "even though it's a 2D, it feels alive").
   - **Depth outside the drawing.** The floor under the basin falls away from the Core, tinted by the pen's colour at its very lowest (a radial glow from the bottom centre, 0.3 at most, through the pen mixed into the deep teal `#0c1718`, to nothing); the ceiling over the top row falls away in the deep teal (0.85 at the top edge to nothing). Both live only outside the story frame and fade to nothing at its edge, so **behind the drawing it is pure black, always**.
   - **Lamps are black glass with a satin face**: across a lamp, from its far side to the side facing the Core, the paint runs a shade under the body, the matte body, then over a short step (52% to 64% of the way) one sharp catch of the Core's light.
   - **Menus are smoked membranes**: a real shadow under them (0 10 22 at 55%), a face that smokes denser toward its foot, a fine teal grain in it (kept faint, under the words, never over them), and an edge lit on the left and top only, running from the pen's colour where it faces the Core into the teal. The pen strings and the colour ramp wear the same membrane, drawn in the chamber.
   - **Every lit line carries its colour along it**: the pen strings run from the pen's colour at the pen end into the teal at the bead; "save to photos", the guide's and the tour's lit words and "draw" on the home run the pen's colour at their middle into the teal at their ends; the basin's seam the same.
   - **It relights**: change the colour and the floor, every seam, every catch and every membrane edge change with it. **Nothing moves at rest.** **No font change** (19 Dec): the type is one scale, 11 for tags and counts, 13 to 14 for what you press and read, 15 for titles, a breath of tracking on the small words, even-width numbers wherever something counts.
16. **The guide** (α0.3, his words: "no blocks of text, i like the style of help we have in Prism directive"). The book opens a card per room: the chamber, a pen's strings, the colours, layers, save, pen mode. A card is folded to its name and tag ("guide · new room", or "index · what is here" once toured); open, it shows one line saying what the room is for, numbered steps with short titles, and "take the tour" (or "replay the tour") with "skip · make it an index". Tapping a step lights just that control with one plain sentence and "got it". The tour opens what each step needs (the strings, the colours, a menu), closes the dark round one real control at a time (its outline lit in the pen's colour) with a small membrane card (back, next / done, end), and turns the card into an index when done, remembered on the phone. Two live examples: a glow pen line drawing itself (once, on opening; a tap plays it again), and the shadow tool beside the eraser with an on black / on teal switch. Every technical word is explained in brackets or not used. The feedback box and the build page sit at the guide's foot.

17. **The big screen** (α0.4, the PC). The same app opened on the PC is a window onto the phone's piece, never a second piece: the phone holds the whole piece and stays the source of truth, the PC redraws every line with the same engine from its points and seed (no video). A fixed 1920 × 1080 stage scaled to the window (statute Art. 8): the story frame in the middle at 980 tall, pure black behind the drawing, its four corner ticks; the floor carries the pen's colour at its lowest and the ceiling the deep teal, across the whole window and only outside the frame. Left, the link as a smoked membrane: the code to scan (dark squares on a lit teal plate, a camera needs dark on light; no white), its six letters, then once linked how it is doing (direct, the round trip, touch → light, what the phone shows). Right, what is in his hand: the Core in the pen's colour, the pen's strings lit to their values, the pen's name, the layer, the version. Held sideways, the phone turns the frame with it (it lies across the middle at 1100 wide, clear of the two sides); the piece itself stays as it is. Words on the stage are 14 at the smallest, so they stay at least 11 at his smallest window. Nothing moves at rest; the turn eases over 0.35 s because he turned.
18. **The link** (α0.4). The link lamp opens a membrane: one line saying what the link does, "scan the PC's code" (the app's own scanner: the camera reads the code and goes off the moment it is found; on the iPhone allowing it is also what lets the two devices link directly), and the phone's view: **the drawing** or **a pad** (the drawing goes dark on the phone, every touch still draws, he watches the PC). Linked: the round trip and "unlink". Lines go device to device; the handshake helper only introduces the two devices, and no relay is ever set up.
19. **Sideways** (α0.4, his words: "Need special hud layout for 16:9 cause … canvas stays 9:16 and hud is discombobulating"). Held sideways with rotation unlocked, the 9:16 piece **lies across the screen**, its top toward the side the phone's top points to, as big as the safe view allows (the piece itself never changes: turned back, his sideways writing reads sideways, as when he flips a story in Instagram). A touch is turned back into the piece's own upright coordinates, so the line lands under the finger. The HUD has its own seats: the top row across the top inside the safe sides, the basin flattened along the bottom (the pens' ellipse 210 × 60, angles pencil 190°, glow 150°, mesh 58°, shadow 30°, eraser −10°, so no two touch areas meet), the rim on the side walls, the seam 0.9 view-widths wide. Menus hang from the top row and reach down to the seam where they stand; the long ones scroll. The PC turns with the piece (from the screen's own turn, no motion permission needed).
20. **The light pen** (α0.4, his pick: "A pen like IG's"). The glow pen gets a **core**: a chip under its dab in the strings. Tap it and the colours fan out for the core ("for the core" where the scoop sits); the colour picked becomes the core and the strings come back. White is the neon as it always was; black or any colour makes a light pen: the core covers what lies under it and the pen's own colour stays its edge and glow, so a black core with a purple pen is a dark line giving off purple light. The shelf stays five pens.

21. **The lock and drawing here** (α0.4.1, his words: "leave layers visible but disabled, so i can draw without affecting them"). Each layer row carries the eye over a padlock. A locked layer is seen and never drawn on, and the mesh never catches its lines; the row of the layer drawn on says **drawing here** in the pen's text colour. Nothing that stalls the line runs while a line is down: saves wait for the lift, and the menus vanish at once instead of fading under the pen.

22. **Zoom** (α0.4.2, his words: "in order to get the character right i'd have to zoom in"). Two fingers pinch (to 6×) and drag; one finger draws. Zoomed in, a line is the same size on screen and lands finer in the piece; a word over the drawing ("3.0× · whole piece") says how far in and brings the whole piece back. The phone's view only: the PC always shows the whole piece. In pen mode (α0.4.3) a pinch is only two touches landing together; a hand resting since before is never one of them.
23. **The lever** (α0.4.2, his words: "a lever to pull down the lower ui"). A short bar lit in the pen's colour sits above the seam's crest, clear of the Core's reach. Pulled down or tapped, the basin slides off the bottom in 0.22 s and the bar waits 10 points above the bottom edge; pulled up or tapped, the basin slides back.
24. **The blend brush** (α0.4.2, his words: "there shouldn't be a hard line, there should be a gradient"). The sixth lamp, at 106° on the basin's slope (104° sideways), between the glow pen and the mesh: two drops of light running into each other. It is a finger in wet paint, never a blur (α0.9, his words, 30 Dec: "need it to blend not blur"): colour mixes only with colour, empty space weighs nothing so outer edges stay as drawn, one pass leaves a gradient over most of the brush's width, and the colour comes along with the hand. A hairline gap between two colours closes; a gap he can see stays. Its strings: size, softness, strength.
25. **When something isn't kept** (α0.4.4). Two short lines in the menus' smoke, under the top row: what is wrong in the catch light, the way out in the pen's colour. One at a time, only while it is true, never over the basin, never a blocking window. A tap does what the second line says.
26. **Whose PC** (α0.4.4). A link opened from outside never links by itself: the six letters stand large in the pen's colour, and "not my PC" stands under "link to this PC", the same size.
27. **The PC he knows** (α0.4.5). Linked once, a PC stands in the link menu by its six letters, one tap, above "scan another code". The PC shows its code whenever no phone is there and hides it whenever one is; the last picture stays either way. One phone at a time: the newest wins, the other is told in words, and nobody is thrown about.
28. **The shapes** (α0.5, his words: "stamp a little … hexagon or like a ball … feather from the edges … 3D but on 2D"). A shape is a **tip** of a light pen, never a lamp of its own: the shelf is full. The tips stand in a small smoked membrane above the strings (beside the dab when sideways): each a small thing lit from its top left, the one in hand in the pen's colour, one line under them saying how to lay it. The lamp of a pen that holds a shape carries it at its end.
   - **One rule of light: it lands where the finger is.** The ball's lit side faces the finger; the hexagon points a corner at it and its light stands a little to one side of that corner, so no two of its six faces match. Tapped, a ball is lit from its top left and a hexagon stands on its point.
   - **Depth is light falling off**, in the pen's own colour: no outline, no grey. The pencil's ball has one soft sheen and a little light coming back round its dark side, so its outline holds on black; its hexagon is a cut stone, a flat table and six faces, a soft lit seam between them. Black stays solid black.
   - **The glow pen's shapes give light off.** The ball is white-hot where it leans to the finger and its own colour at the limb; the hexagon is lit glass, its table and seams the brightest. The glow starts at the limb's own brightness, so no ring shows, falls fast and ends long. A dark core makes an eclipse.
   - **The feather** on the pencil runs from the edge inward, steep at the edge and flat where it ends: the outline stays readable and no ring shows inside.
   - Placed, never drawn over: until he lifts, nothing is laid. The edge is under the finger. Everything a line does, a shape does.

29. **The lamps are things** (α0.6, his words: "You're officialy overhauling layout and animations"). Each lamp is a solid made of Shadow, seen only where the Core's light lands on it: the pencil a cut chisel, the glow pen a glass tube with light in it, the blend brush two drops running together, the mesh a woven web, the shadow tool a moon with a bite out of it, the eraser a ring broken in eight; undo and redo bent arrows, layers three sheets with the middle one lit, a fingertip with its ridges or a nib, the book, the half moon, the two halves of the <>, the arrow over its tray. The one in use gives light off; the rest only take it, brightest on the side that faces the Core. All of it is one shader per lamp (`js/chamber-glsl.js`), so no picture can go stale. The old drawn lamps stay as the stand-in for a screen whose graphics are taken away.
30. **Shadow is cloth.** The basin is black satin drawn in round the Core in broad folds, no two alike; the Core's light only catches the crests. The veil is the same cloth climbing: over the whole drawing behind a pen's room and the guide, just past the outer arc behind the colours. The dark half of the home is the same cloth, caged in the mesh. Menus are sheets: they swing in on the edge nearest their wall, one after another, and fold back when closed.
31. **The light travels.** Every change is the light going somewhere: picking a pen, it runs from the Core to the lamp, which catches when it lands; picking a colour, the drops fall into the Core, and the new colour rolls out through the folds and relights each thing as it passes; a string let go hums. A press gives under the finger.
32. **It never gets in the way** (rule 4 and "nothing may run under the pen" stand). A line down: everything is out at once and nothing of this runs. After the lift it waits a breath, so quick lines never light it, then comes back from the Core outward. Touch areas are live from the first moment of any movement. Nothing moves at rest, and nothing is drawn: one last picture at full sharpness, then still. Frames running late lower the sharpness while it moves, never the picture at rest. With reduced motion asked for, everything is simply there.
33. **A pen's room** (α0.6). No box: over the strings the pen lays a **swash** by itself, at its real size (`js/swash.js`; the dark tools and the blend brush get a band of colour to cross). Under it the tips in one row (seven on the pencil, eight on the glow pen since heat; two rows of four where the phone is too narrow to keep them 44 apart), one line saying how to lay the one in hand; then the strings across the whole width, rising out of the pen's own lamp, each with a drop of light on it; the core chip stands last in their row. Sideways: swash and tips left, strings right. The brightness seam goes while anything is open.
34. **The drawing steps back** (α0.6). Layers, save and the link stand beside the drawing, not over it: it draws in to the left, whole, its edge just catching the light, and comes forward when the menu closes. A line begun meanwhile finds it already in place.
35. **Flat shapes** (α0.6, his words: "just 2 d pen shapes too … bokeh can only be 2d"). Light out of focus is printed in the shape of the lens's opening, so it has no side to turn and no light falling across it: **disc**, **ring** (a mirror lens), **hexagon** (six blades), **cat's eye** (a disc near a photo's edge). One even sheet of light. Softness blurs the edge both ways, as focus does; **rim** gathers the light toward the edge, up to a soap bubble, and lets go as the edge blurs. On the glow pen they add up where they cross; on the pencil they cover. Placed like any shape.

36. **The colour circle** (α0.7, his words, 30 Dec: "i need red red", "make it even a circle if you can", "i don't know codes and don't wanna always interrupt the flow"). It opens with the colours, over the dots, so there is nothing more to find. It is the Core's light, split: a glass ring holding every colour, red at the very top; one beam from the drop in the middle to the colour in hand; and two glass rods, **pale to vivid** and **dark to light**, each showing what every place on it would give.
   - **The pen takes the colour while he slides.** Nothing to confirm, no numbers, no codes. The drop, or a tap on the drawing, goes back to drawing.
   - **The ring gives what it shows**: sliding it gives the full colour, until he slides a rod himself; from then on it keeps his rods for as long as the circle is open. On white, grey or black it never does nothing.
   - **The drop is true**: the very brightness the pencil lays, not the chamber's dimmer light.
   - While he slides, the chamber simply is that colour; the run of light (rule 31) is for a colour picked.
   - A colour held shows its ramp, and the circle steps aside for it. Sideways the circle stands left of the dots, the rods right of them.
37. **It says what it is** (α0.7, his words: "how was i supposed to know if it's not clear, not good ux … nothing is telling you to do that"). Under the Core stands the word **colours**, lit with the lamps; over the dots, that they can be held; the word is part of what it names, so pressing it works; round the circle, what each end of a rod is. A control whose use can't be seen gets its word on the screen, not only in the guide.
38. **A shape too small to see is a stray touch** (α0.7): a tap that would lay one under 1.2 points from its middle to its edge (a speck) lays nothing and says "drag out to size it". From there up, the pens' starting sizes included, a tap stamps.
39. **The pen's line is his, without the glass** (α0.8, his words, 30 Dec: "i can't even draw a 2cm line without a wave"). Steady takes out what the glass adds and nothing he drew: hills, corners and small round strokes stay. It is up from the start, in pen mode only. The switch says **finger** or **pen**, and steps aside while the colours are open.
40. **The heat pen** (α1.0, his yes, 31 Dec: "Ooh! Okay, do the heat pen. I love it."). It lays warmth, not a colour, and the warmth picks the colour, the way a thermal camera does: black, red, orange, yellow, white in the middle.
   - **Heat is time and touch.** A quick line is red; slower is hotter; over a line again is hotter still; held still it climbs by itself and spreads as it does. The same hand gives the same heat on every phone, whatever its frames.
   - **It only warms.** Over his other pens it adds to the light that is there and covers nothing. A colour between black and white on that way counts as heat already; the rest of it stays under.
   - **Never off the way**: no green, no blue, no hard step, and white heat is warm and stays under the screen's own white.
   - **It is a guest on the glow pen's lamp**, the last of its tips, with its own strings: size, softness and **climb**, how fast it heats. The lamp carries its sign, three warmths one inside the other.
   - **While he holds it the chamber is an ember** (`#ff6a1c`), so he sees which pen he has. It has no colour to pick: asking for one puts the glow pen back in his hand, in that colour.
41. **The photo he draws over** (α1.1, 1 Jan 2027: "I can't draw if I can't import a pic"). It is **ground**, like the black and the teal: under every layer, out of the history, out of the piece.
   - **His light alone is what gets saved.** Only "on the photo" in save puts the two together, and then exactly as he sees them.
   - **His light reads over it.** It comes in at a little over half; a slide says how much of it shows. While it lies there the basin's cloth closes, so the words on it still read.
   - **Placed by hand, never by numbers:** while its menu is open the drawing itself is the handle. The menu stands low, over the basin, out of the way of a face.
   - **One lamp:** a small frame in the top row, across from the link. Tap for its menu, hold to put the photo out and back. It says "photo" until he has used it once.
   - **It stays on the phone.** The PC shows the piece without it.
42. **Heat in colours** (α1.2, 1 Jan 2027: "I wanted the whole spectrum, though … the heat doesn't have to be orange only", "make a specific wheel for the heat pen"). Replaces what rule 40 says about heat's colours; how it heats stays.
   - **Three kinds of heat** (`js/hues.js`): the whole spectrum, as a heat camera shows it, and the one it starts with; **ember**, the black-to-white through orange of α1.0; and heat in any one colour, from its own deep dark through itself to white.
   - **Its wheel:** the drop in the middle is his heat as it burns; the ring picks one colour; the spectrum and ember stand on its two sides where the other pens have their rods. No rods, no ramps and no black: heat runs from dark to white by itself.
   - **Picking a colour never takes the pen away.** Heat keeps its own colour, apart from the other pens'.
   - **Heat always reads.** Over his other lights, and over a lighter ground or a photo, what is under it gives way as it gets hot.
   - **A layer remembers its heat**, so going over it warms it on, and a spot that was erased or covered since is cold again.

## The home and the way in (α0.6)

The order he passed stays: the Core lights, the light half is drawn out of it, the dark half and its mesh, the name, "draw". Now the light half fans out in raw rays from the Core to its edge, and the dark half unfolds as cloth with the mesh riding on its folds. **"draw"**: the halves part like a curtain, the light hangs between them, falls to its seat with a tail, and the chamber lights up round it. 1.35 s, and a touch at any moment of it simply draws.

## The states

- **Resting:** the shelf, the Core, the top row, the brightness seam.
- **Finger down:** the drawing, the dark and the stroke. Nothing else.
- **Pen settings** (hold a pen): the pen's room, rule 33. The rest of the shelf dims to 16%.
- **Colours** (tap the Core): the Core grows, a pool of the tone gathers around it, and the colours fan out of it in two arcs. Inner (r 118, 190° → -10° since α0.7): his own. Outer (r 182, 166° → 14°): Instagram's nine. Spaced so every colour has its own 44 px target. The colour in use carries a ring.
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
| red red | `#ff0a14` | his ask, 30 Dec: "I need red red" |
| crimson | `#c8001e` | the same evening |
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
- the basin's seam runs above every lamp's touch box at that lamp's own x (α0.3)
- the top row holds only the guide, the moon and save; the rim lamps stand on their walls (α0.3)
- behind the drawing it is pure black: with nothing drawn, every pixel of the story frame above the seam is black (α0.3)
- the floor carries the pen's colour and relights when it changes; the ceiling carries the deep teal (α0.3)
- every lamp's paint has its satin step; every drawn membrane has its grain and its lit edge (α0.3)
- every room's tour lights each real control, its card on screen and off the control (α0.3)
- linked, the phone and the PC end with the same picture, pixel for pixel, after every kind of change and after a drop (α0.4, `tools/link_check.py`)
- the PC layout at 1904 × 901, 1729 × 927 and 2133 × 1012: no overlap, nothing off screen, words at least 11 px (α0.4)
- no relay in the link's config (α0.4)
- sideways at 874 × 402, 852 × 393 and 932 × 430: the piece lies across the screen, a line lands under the finger, every lamp on screen with no two touch areas meeting (real shapes), every menu on the screen (α0.4, `tools/land_check.py`)
- the light pen: a dark core with the pen's coloured glow around it; white puts the neon back (α0.4)
