# Changelog

## α1.2 · heat in colours · 1 Jan 2027

What was asked (1 Jan): "Pen has one color only? If I choose anything other than orange, it goes off"; "I wanted the whole spectrum, though. You know, the heat doesn't have to be orange only"; his picture for it: Kai'Sa in the vogue moment of the FIRESTARTER video, a heat camera's colours. Then: "you can like make a specific wheel for the heat pen … but like make it have colors". The orange alone was Claude's wording in α1.0, not his.

What was done:
- **The whole spectrum** is what the heat pen starts with: black, deep blue, violet, magenta, red, orange, yellow, white (`js/hues.js`, new). **Ember** is the orange it had. And **heat in any one colour:** from that colour's own deep dark, through it, to white.
- **Its own wheel.** The drop in the middle is the heat as it burns, the ring picks one colour, spectrum and ember stand on its two sides. His colours, Instagram's and the scoop work for it too. A chip beside its strings opens it. Picking a colour never takes the pen out of his hand, and heat keeps its own colour apart from the other pens'.
- **A layer remembers its heat**, spot by spot: the light before it, how hot, and which heat, in half the room of a layer. So the same heat over it always goes on warming, another one crosses it clean, and an erased spot is cold again.
- **Heat reads over anything:** what is under it gives way as it gets bright. Until now it only added, which over blue came out pink.
- **Old lines stay.** Each line says which heat it is; one that says nothing is laid by the light of α1.0, to the last bit.
- **Newer than the rest:** a piece with such a line is version 6; the link speaks 6.

Tried and cut: reading the heat back out of the picture by its nearest colour (a blue glow read as heat, and left a red seam); remembering it without which heat it is (two white heats melted into one, with a box round it); heat as a colour of the ordinary circle with its two rods (heat runs from dark to white by itself, so they did nothing).

Not touched: how it climbs, its strings, every other pen.

**The cold review** (somebody who didn't build it) found six, all fixed, each that can be measured with a check line: new heat over an old hot line went cold; heat swallowed the faintest light around it with a hard edge; the memory was twice as big as it had to be, and stayed after its heat was gone; a damaged heat in the pen's settings could stop the app from opening; black from the scoop gave grey heat; without the chamber's light the ring showed a colour he hadn't picked. Found while looking: ember over the spectrum turned green.

Browser guidance: nothing on colour ramps or painting in WebGL.

Checks: the heat pen 89 (28 new, also against α1.0); every function 196 pass, 0 fail, 7 his hands; the photo 55; the shapes 46; the colour circle 57; the blend brush 20; the chamber's light 35; sideways 38; the pen 28; the link when things go wrong 33; finger drawing pixel for pixel against α1.0. The link 53 of 54: "held still, it goes on climbing on the PC" failed because the test machine, drawing both screens without a graphics card, is slower than the pause after which heat stops for a phone that hung; given more patience it passes (the test says so now). Keeping 46 of 47: "full by the browser's own limit" fails the same way on α1.0 untouched, so it is the test browser; the other lines about a full phone pass. What α1.1 owed is paid with this.

His hands: how the spectrum climbs under the pen on his iPhone, and whether its colours are the ones he sees in the FIRESTARTER video.

## α1.1 · a photo to draw over · 1 Jan 2027

What was asked (1 Jan): "can we also do the import picture stuff? Because, like, I can't draw if I can't import a pic."

What the test before touching showed: α1.0 as shipped the day before, 196 pass, 0 fail, 7 his hands (its own release run; nothing changed since).

What was done:
- **A photo under the drawing** (`js/photo.js`, new). The frame at the top, across from the link, opens the phone's own picker. The photo lies under every layer as ground, like the black and the teal: no layer, no line of the history.
- **Placed by hand:** while its menu is open, one finger on the drawing moves it, two size and turn it round the spot between them; near straight is straight. Whole, fill and a quarter turn by button. A slide says how much of it shows. Hold the frame to put it out and back.
- **What is saved is his light alone,** in every way of saving there was. A new one, "on the photo", puts the two together as he sees them.
- **Kept on this phone,** apart from the piece, so an older app still opens the piece. It is made no bigger than 2400 pixels first. Nothing of it goes to the PC.
- **The scoop** takes colours out of it. **The basin's cloth** closes while it lies there, so the words on it still read.

Tried and cut: the photo as a layer (it would be saved, undone and locked like one, and take one of the layers); letting the drawing step back beside the menu as it does for the others (he would place the photo on a small picture).

Not touched: every pen, saving as it was, the PC, the piece's own record. With no photo in, every frame is made by the same steps as before.

**The cold review** (somebody who didn't build it) found nine, all fixed, each that can be measured with a check line: the slide fell to its foot when the chamber drew itself again under his finger; with the phone full, the photo before came back at the next opening, out of place; in pen mode a hand coming to rest moved the photo; turning the phone with a finger on it made it jump; its menu unfolded at the wrong width; a new photo arriving under a finger took on the old one's place; taking it away with a finger still on it threw an error; the slide's keys left the button saying the wrong thing; a bad second pick stopped the first from being kept. Found while checking: a move right before closing the app could be lost (how it lies is now written at once).

Two tabs: each keeps the photo it opened with until it opens again; the newest photo is the one that is kept.

Browser guidance: searched for picking a photo, making it smaller and keeping it; nothing that fits.

Checks: the photo (new, `tools/photo_check.py`) 55; every function 196 pass, 0 fail, 7 his hands; the shapes 46; the colour circle 57; sideways 38; keeping 47; the pen 28; the chamber's light 35 (one line counted the lamps, there is one more now). Owed, and run first in α1.2: the link, the blend brush and the heat pen's held lines again on a quiet machine, finger drawing pixel for pixel against α1.0.

His hands: the real picker on his iPhone, and how dragging and pinching the photo feels.

## α1.0 · the heat pen · 31 Dec 2026

What was asked (31 Dec): "Ooh! Okay, do the heat pen. I love it.", to this: you press and it climbs by itself, black, red, orange, yellow, white in the middle; you draw with warmth instead of colour, and never have to stop and pick anything.

What the test before touching showed: α0.9 untouched, every function 196 pass, 0 fail, 7 his hands.

What was done:
- **The heat pen** (`js/heat.js`, new). It lays heat, and the heat picks the colour. A quick line is red; slower is hotter; going over a line adds to it; held still it climbs to white by itself and spreads as it does. A line keeps how long the hand took from point to point, so the finger, undo, reopening and the PC all make the very same heat.
- **It reads the heat back out of the picture.** Whatever part of a colour lies on the way from black to white counts as heat already there; the rest stays under. So a layer needs no second memory, heat meets his other pens without a seam, and it only ever warms.
- **Its place:** a guest on the glow pen's lamp, the last of its tips, with its own size, softness and climb. The shelf stays six lamps. The lamp carries its sign and remembers it. On phones too narrow for eight tips in a row they stand in two.
- **The chamber is an ember** while it is in hand. Picking a colour, sliding the circle, or tapping its drop puts the glow pen back in his hand in that colour.
- **Newer than the rest:** a piece with heat is version 5, so an app from before leaves it alone; the link says when the other side is older.

Tried and cut: a lamp of its own (the shelf is full, rule 28); heat as one of the colours (it has a size and a speed of its own); laying each line's colours on top of the last (red over red stayed red).

Beyond the ask: heat over his other pens; the climb string; the swash that shows the whole climb.

Not touched: every other pen (finger drawing pixel for pixel against α0.9), steady, the link's timing, keeping.

**The cold review** (somebody who didn't build it) found five, all fixed, each with a check line where it can be measured:
- in pen mode a slow line came out as beads with a hot start, because the line lies behind the hand while steady works and the pen took that for standing still;
- a stop in the middle of a slow line warmed a spot behind the tip first;
- his hand coming to rest while he held the pen still threw the burn away (now the one that lands is set aside, and whichever moves is still the pen), and a line taken back stayed on the screen until the next one ended;
- the mesh was pulled to spots where heat was held;
- a hold added points for ever (it stops long past white).

Found while building: going over a line twice turned it green, because a full red read back as cold (fixed, with a check line).

Browser guidance: searched for a held pointer on a canvas, WebGL drawing and pressed controls; nothing that fits.

Checks, all on the version that ships: the heat pen (new, `tools/heat_check.py`, also against α0.9) 62; every function 196 pass, 0 fail, 7 his hands; the shapes 46; the colour circle 57; the blend brush 20; the chamber's light 35; sideways 38; the pen 28; keeping 47; the link 54 (five new: heat climbs on the PC while the phone is held still, and lands the same to the last bit); the link when things go wrong 33; finger drawing pixel for pixel. Three lines that need builds older than α0.9 (two of the blend brush, one of the shapes) were not run this time. The new file is clean in ESLint; the older files' crowded lines are as they were.

His hands: whether it climbs at the right speed for him, and how it feels under the pen.

## α0.9 · the blend brush blends · 30 Dec 2026

What was asked (30 Dec): "can you check the blend brush? It seems to me like it's a blurring brush not a blending brush"; then "need it to blend not blur". His first ask for it still stands (21 Dec): "there shouldn't be a hard line, there should be a gradient".

What the test before touching showed: α0.8 untouched, every function 196 pass, 0 fail, 7 his hands. He was right: the brush laid one blur over the whole stroke. On two colours side by side, one pass of the biggest brush (240 px) left a gradient 71 px wide with the hard line still standing in it; along an outer edge the empty space was mixed in, so the edge went foggy and dark. The old check only asked whether the hardest step got smaller, and any blur passes that.

What was done:
- **Wet paint** (`js/wet.js`, new). The brush works touch by touch along the line, about ten touches deep. Each one mixes the colours round it a little and carries a little of the colour behind it along with the hand. Colour mixes only with colour: empty space weighs nothing, and every pixel keeps how much is on it, so outer edges stay as drawn.
- **One pass is a gradient** over about 215 of the brush's 240 px, with no step and no grain.
- **The brush fades out past its size** with softness, so a hand that runs beside an edge blends it too.
- **A hairline gap** between two different colours closes (up to 8 px); a gap he can see stays, and so does any gap inside one colour.
- **Old lines stay.** A line drawn from now on carries a mark (`wet`); one without it is laid by the old blur, to the last bit. A piece with the new paint in it is version 4, so an app from before leaves it alone; the link says when the other side is older.
- **Kept light for the phone:** the paint is worked on a small piece of the layer, the smallest the brush fits in, never the whole layer for each touch.

Tried and cut: a wider blur (the hard line and the fog stay); solving the whole gradient at once from the stroke's border (small things under the brush vanish, and the picture would change behind the hand while drawing).

Beyond the ask: the hairline gap; the brush fading out past its size; the guide's words for it.

Not touched: every other pen (to the last bit, checked against α0.8), its three strings and where they start, zoom, the lever, the link's timing.

**The cold review** (somebody who didn't build it) found: two lights of different colours sank into a dark trench where they met, and a pencil beside light went see-through (both fixed, each with a check line); a point that is no number would have hung the app (fixed); and that undoing on a layer with very many blend lines lays them all again, which only his phone can time. The function check found one more: running beside an edge left a hard line (fixed, with a check line).

Browser guidance: searched for painting brushes in WebGL; nothing fitting.

Checks, all on the version that ships: the blend brush (new, `tools/blend_check.py`, against α0.8) 22; every function 196 pass, 0 fail, 7 his hands; the shapes 47; the colour circle 57; the chamber's light 35; sideways 38; the pen 28; the link 49 (the PC's blend is the phone's, to the last bit); keeping 47; finger drawing pixel for pixel. The new file is clean in ESLint; the older files' crowded lines are as they were.

A check that lied: keeping hung or failed in two places on a slow machine, on α0.8 too. It looked for the newest lines in the piece while they lay in the tail, where the app rightly puts them; it now reads what is really kept.

His hands: how it feels under the pen, and whether undo stays quick on a layer with a lot of blending.

## α0.8 · the pen draws straight · 30 Dec 2026

What was asked (30 Dec, mid-sketch): "can you please see the code for the pen, it's too wavy, i can't even draw a 2cm line without a wave", and on the plan: "Yes pls it feels hard to do rn even a sketch feels rough as i have troubles doing hills/slopes )(".

What the test before touching showed, on the five lines he recorded on 19 Dec: the glass feels touch on lines 25 screen points apart and pulls a thin tip toward them, so a slow slant waves about every 6 mm. Steady, which calms that, stood at zero on every pen and worked only in pen mode, and nothing on the screen said either. All the way up it was an average over a stretch: it cut every hill and bracket lower and left the wave on rounds.

What was done:
- **Steady rebuilt** (`js/pen.js`). For every point it lays straight lines and gentle curves through many stretches of the line round it and listens to the longest ones that fit. No stretch reaches across a corner. Small round strokes, which turn far more sharply than the glass's waves, are left as drawn.
- **It starts all the way up** in pen mode. On a phone that has the app already, every pen still at zero goes up once; after that, zero is his.
- **The lift**: with the whole line known, it settles once more, no point by more than 1.5 screen points (a quarter of a millimetre). The mesh keeps its path.
- **A pause** mid-line no longer leaves a spike where the line landed at the tip.
- **The word** "finger" or "pen" on the switch.

Measured, his own wobble laid on known shapes, distance from the true line in screen points (raw / steady all the way up in α0.7 / now): slope 1.9 / 0.9 / 0.9, hill 1.7 / 1.0 / 0.9, ")" 1.9 / 1.2 / 0.8, round 1.8 / 1.9 / 1.1. How far its direction wanders on the same shapes, in degrees: slope 15 / 7 / 6, hill 15 / 7 / 6, ")" 16 / 9 / 7, round 15 / 13 / 8. What gains least: tight S bends, rounds under 5 mm across, and small strokes, which keep the glass's wobble because they are not touched.

Tried and cut: learning his glass's own grid from his lines and taking the pull out directly. On halves of his lines it had not seen, it added nothing reliable.

Beyond the ask: the settle on the lift; the word on the switch.

Not touched: finger mode (pixel for pixel), the raw line at zero, corners drawn without a wave, the link, keeping.

**The cold review** (somebody who didn't build it) found seven: small round strokes were ironed flat (the big one); very long lines came out worse after the lift; a pause left a spike; the trail was described shorter than it is on fast lines (it is 3.5 mm and the gap to the next touch; the words are corrected, the behaviour is as in α0.7); there and back on one line lost its tip; a phone turned mid-line skipped the settle; a phone that cannot remember the one-time raise would raise his zero every time. All but the wording were fixed in the code, each with a check line. The checks found two more: small teeth grew spikes at their tips, and the new word lay on a colour dot at some screen sizes.

Browser guidance: none looked up; nothing here is a browser matter.

Checks, all on the version that ships: the pen (new, `tools/pen_check.py`) 28 pass; every function 196 pass, 0 fail, 7 his hands; the circle 57; the chamber's light 35; the shapes 47; sideways 38; keeping 47; the link 49; the link when things go wrong 33; finger drawing pixel for pixel. ESLint: no new findings.

His hands: how it feels under his pen, and whether he sees the line settle on the lift.

## α0.7 · the colour circle · 30 Dec 2026

What was asked (30 Dec, mid-sketch): "girl how can i make red more red", "it's not really clear how do i choose the color slider", "how was i supposed to know if it's not clear, not good ux … Nothing is telling you to do that", and on the plan: "Yep can you please? I need red red, make it even a circle if you can additionally, i don't know codes and don't wanna always interrupt the flow".

What the test before touching showed: α0.6 untouched, every function 195 pass, 0 fail, 7 his hands. Picking a colour worked, but the palette held no true red (Nate-RGB red leans brick, Instagram's leans pink), nothing on the screen said the light opens the colours or that a colour can be held, and a tap with a small hexagon left a speck 1 to 2 points wide.

What was done:
- **The colour circle** (`js/wheel.js`, new; its light in `js/chamber-glsl.js`). It opens with the colours, over the dots: a glass ring of every colour with red at the very top, two rods (pale to vivid, dark to light), and in the middle a drop in the very colour the pencil lays. The pen takes the colour while he slides; the drop, or a tap on the drawing, goes back to drawing. Opened from the glow pen's core, it gives the core.
- **The ring gives what it shows**: from a dusty pink, sliding to red gives full red, not a dusty one. Once he slides a rod himself, the ring keeps his rods.
- **Two reds**: red red `#ff0a14` and crimson `#c8001e`, on the inner arc, which now holds ten.
- **Words**: "colours" under the light, and its touch reaches over the word; "hold a colour for darker and lighter" over the dots; what each end of a rod is.
- **A speck is a stray touch**: a shape tapped too small to see lays nothing and says "drag out to size it".
- The guide's colours room walks the circle.

Beyond the ask: the crimson; the drop; a pen that is nearly black now lights the chamber as black does.

Not touched: every line of every pen (finger identity), keeping, the link, the PC's layout.

**The cold review** (somebody who didn't build it) found eleven, all fixed, those that change behaviour each with its own check line: a tapped shape was refused at the sizes a new pen starts with (the limit was too high); with the basin pulled down that word never showed; the word "colours" could not be pressed; pulling from the drop to the ring closed the circle; a second finger mid-slide broke it; the phone turned mid-slide gave a wrong colour; put away mid-slide, the colour was not kept; a touch the phone takes away still left a speck; the guide lit only part of the ring; the core's neon showed as the pen's colour; the zoom word covered a line of words on short screens.

Browser guidance: looked up (colour picker, slider, dial); the tool gave nothing back, so built from the app's own strings and engine.

Checks, all on the version that ships: the circle (new, `tools/wheel_check.py`) 57 pass, on eleven screen sizes; every function 195 pass, 0 fail, 7 his hands; the chamber's light 35; the shapes 47; sideways 38; keeping 47; the link 49; the link when things go wrong 33; finger drawing pixel for pixel against α0.6. ESLint: no new findings (166, as before).

His hands: how the circle feels under his finger, and the red on the iPhone's own screen.

## α0.6 · raw light, folded shadow · 27 Dec 2026

What was asked (27 Dec, right after the Scripture Forge): "You're officialy overhauling layout and animations for the other apps that are important", Crudus Lux first; and "for Lux, can we ad just 2 d pen shapes too? Cause like i maybe want to create bokeh and bokeh can only be 2d can't be 3d".

What the test before touching showed: α0.5 untouched, every function 196 pass, 0 fail, 7 his hands; shapes 38; sideways 38; keeping 47.

What was done:
- **The chamber's light** (`js/chamber.js`, `js/chamber-glsl.js`, new). A second WebGL canvas between the drawing and the words. The lamps are solid things (signed distance shapes, one small square of screen each) lit by the Core; the basin is folded black satin; the colours are drops of one liquid; the strings are drawn there too. The interface still places everything and owns every touch area; at the end of each render it hands the light a description of the scene, and the light eases from what was to what is.
- **Movement**: the light runs from the Core to the pen picked; the colours are thrown out of the Core and fall back into it, and the new colour rolls out through the folds; strings rise one after another and hum when let go; undo and redo turn; the eraser's pieces, the drops, the sheets and the book each have their own small movement.
- **The home** is drawn by the same light: raw rays on the left, cloth in its mesh on the right. "draw" parts them and the light falls to its seat.
- **It stays out of the way**: gone at once when a line starts, back 0.09 s after the lift, only drawn while something moves, sharper once it holds still. The plain drawn lamps of α0.5 stay as the stand-in when a screen's graphics are taken away. The build page says which of the two is on.
- **A pen's room** without boxes: a swash laid by the pen itself (`js/swash.js`), the tips in one row, the strings across the screen.
- **Layers, save, the link**: the drawing steps back beside them. Menus unfold as sheets; the real menu is in place from the first moment and a copy does the unfolding, so a tap never misses.
- **Flat shapes**: disc, ring, hexagon, cat's eye, on the pencil and the glow pen, with a string of their own, rim. A piece with one in it says version 3, so an app from before α0.6 refuses to save over it; an older page on the PC is told to reload.

Not touched: every line of every pen (finger identity), the ball and the hexagon, keeping, the link itself, the PC's own layout.

**The cold review** (somebody who didn't build it, running it) found ten, all fixed, each with its own check line: a tap in the dark beside a menu no longer closed it; turned sideways with a menu open, a lit frame stayed round the drawing; squares written as powers, which some phones' graphics answer with no number at all; the graphics lost on the way in from the home left the chamber unseen; the picture to press and hold vanished on a redraw; a black pencil showed nothing over its strings; a lamp touched on the way in opened a menu nobody could see; "draw" tapped before the app had loaded froze the diamond; the basin bounced when redrawn mid-slide; with reduced motion the drawing showed through behind the home. The checks found one more before it: menus could not be pressed while they unfolded. And filming it found one that α0.5 has too: when the screen was drawn again between a press and its lift (a pen's name running out does it), the tap was lost and the pen's strings opened by themselves.

Browser guidance: none looked up for this one; built from the app's own engine and from what the Scripture Forge taught.

Checks, all on the version that ships: the chamber's light (new, `tools/chamber_check.py`) 35 pass; every function 195 pass, 0 fail, 7 his hands (α0.5's 196: two lines about the boxes round the strings and the satin paint became one, the satin now lives in the chamber check); the shapes 47; sideways 38; keeping 47; the link 49; the link when things go wrong 33; finger drawing pixel for pixel against α0.5. ESLint: no new findings (166, as before), none in the new files. Stylelint clean.

His hands: how smooth it runs on the iPhone (the build page has the numbers for lines), and how the bokeh feels under the pen.

## α0.5 · the shapes · 23 Dec 2026

What was asked (23 Dec): "maybe we could also add an option to … change the pen shape", "I could stamp a little like example hexagon or like a ball, but then we could have it like feather from the edges, so when you animate it, it can look like … 3D but on 2D". For keyframes: he draws one moment of a song in layers, Claude animates the seconds after it. The first one: a little ball of light, energy lines round it, growing.

What the test before touching showed (`ball_today.png`): a flat disc or a blur, nothing that isn't round, 240 of the piece's 1206 across at most, and a hard ring inside a half soft dot.

What was done:
- **Tips.** The pencil and the glow pen lay a line, a ball or a hexagon, picked above their strings, remembered per pen. The pen's lamp carries its shape and its name says it. Strings that do nothing for a shape (taper, steady) stay down.
- **Placing.** Touch where it goes, drag out to size it, go round to turn it, lift to lay it; a tap lays it at the pen's size. The edge is under the finger, up to the whole piece and past it. What is seen before the lift is what lands, pixel for pixel, on the PC too.
- **The light** lands where the finger is. The pencil's ball has a lit side, a dark side, a soft sheen and a little light coming back round it; its hexagon is a cut stone, a table and six faces that each take the light differently. All in the pen's own colour; black stays solid black. The glow pen's ball is white-hot toward the finger with its colour at the limb, its hexagon lit glass; with a dark core they are eclipses.
- **The feather** runs from the edge inward on the pencil, with no ring; on the glow pen softness is how far the glow reaches.
- **Everywhere else a shape is a line**: layers, undo, redo, the lock, eraser, blend, shadow, zoom, sideways, saving, the PC. The mesh catches its edge.
- **The dab** for a shape is made by the pen itself, so it is the real light.
- **Older apps.** A piece says version 2 as soon as a shape is in it, so an app from before α0.5 refuses to save over it; without shapes it stays version 1. An older page on the PC would draw a dot instead: the phone says it needs a reload.
- Where the light is worked out: `js/shapes.js`, new. One more shape is an entry in the db, its light there and its glyph in `js/ui.js`.

Not touched: every line of every pen (finger identity). So the ring stays inside a half soft pencil **line**, as it was: changing it would change pieces already drawn.

**The cold review** found five, all reproduced, all fixed, each with its own check line: a finger resting on a pen's lamp could open the strings mid-line and blank the drawing until the lift; a hard edge was jagged and the smallest taps could vanish; the tips were off the screen on short screens; held sideways, a tapped hexagon landed turned from its dab; the guide lost its taper and steady steps while a pen held a shape. The link check found one more: under the finger the PC's shape was 0.0001 of a radian off.

Browser guidance looked up: nothing on drawing gestures into WebGL buffers; built from the app's own engine.

Checks: the shapes (new, `tools/shape_check.py`) 39 pass; every function 196 pass, 0 fail, 7 his hands; the link 49; the link when things go wrong 33; keeping 47; sideways 38; finger drawing pixel for pixel against α0.4.4. ESLint: no new findings (166, as before).

His hands: how a shape feels under the pen and the finger; the glow of a big ball on his screen.

## α0.4.5 · the link settles · 23 Dec 2026

What was asked: the link's own faults from the health check of 22 Dec (C4 to C8), before the pen shapes; and his two asks of 20 Dec still open: the app remembers the last linked PC (one tap, no scan), a link opened in a tab already showing the app gets picked up. Touch → light read 57 to 86 ms on his setup against the probe's 6: measure where it goes before changing anything.

What the test before touching showed: all five faults replayed on α0.4.4 untouched, all five still there. Every function 196 pass, 0 fail, 7 his hands.

What was done:
- **Two phones on one code** (C4, 50 swaps in 20 s). The newer phone takes over; the older one is told, stops, says "another phone took the PC", and can take it back in one tap. Each phone has its own mark, so the same phone coming back after a drop is never taken for another one, and a phone that comes back by itself never pushes out the one linked since.
- **The helper blinks** (C5). Before, any fault of the helper threw the PC's whole link object away, the working link with it. Now the link stays; the PC asks the helper again by itself.
- **The code comes back** (C6). What the PC shows is worked out from the facts every second: a phone is there and heard from, or it is not. After unlink at once; a closed or locked phone after 5 missed beats. The last picture stays.
- **A failed load** (C7) of the link's or the code's library is really asked for again.
- **The PC's graphics taken away** (C8). Given back, every layer is painted again from its lines, and the phone is asked for what came meanwhile. Not given back within 5 s, the page opens itself again and the phone finds it.
- **The last PC**: the link menu offers it by its six letters, one tap. The camera is still asked for, because on the iPhone allowing it is what lets the two link directly.
- **A link opened in an open tab** is picked up without a reload and asks whose PC it is, as on opening.
- **The PC keeps its name.** After a reload or a sleep it asks for the same name until the helper gives it; a second PC tab takes one of its own and leaves the kept one alone.
- **After a lock** the phone waits for the helper before it asks for the PC. Before, that first try was lost and cost 12 s.
- **A dark pad** only while there is a PC to look at.
- **Touch → light, taken apart**: the PC says how much of it is in the phone, on the way and in the PC. Nothing was tuned. In the test browser most of it is in the phone, before the line is sent; his own numbers decide what is done.
- Phone and PC tell each other their version, so an older page can say it needs a reload (used from α0.5 on).

Not touched: every pen, every line (finger identity), keeping, sideways.

**The cold review** found five, all reproduced, all fixed, each with its own check line: a phone waking up stole the PC back from the one linked since; the lost first try after a lock; the PC giving up its name after 9 s; an empty square where the code should be; false zeros in the split with an older phone.

Browser guidance looked up: nothing on data channels, lost graphics or two tabs; built from measurements and the library's own code.

Checks: the link's new check (`tools/link_settle.py`) 33 pass, 21 of its lines fail on α0.4.4; the link 43 pass; every function 196 pass, 0 fail, 7 his hands; keeping 47; sideways 38; finger drawing pixel for pixel against α0.4.4 (its first run failed from the mesh on: the phone's new link mark took a number from the pens' dice; it has its own now); an α0.4.4 phone with this PC and this phone with an α0.4.4 PC end with the same picture. ESLint: no new findings (166, as before). The old C7 script could never pass: it slept in a way that also stopped the test browser's network.

Still open: working without internet (C9), keyboard and screen reader (C14).

## α0.4.4 · nothing drawn gets lost · 23 Dec 2026

What was asked: the health check of 22 Dec found 19 faults in α0.4.3; the ones about keeping his drawing first, then the small ones; the link's own faults as their own version after this one.

What the test before touching showed: every fault below was replayed on α0.4.3 untouched, in the test browser, before anything changed. The full check on α0.4.3 stopped at its zoom lines: on a slow machine the second finger was counted late, so the pinch became a line (mended, below).

What was done:
- **Keeping the piece** has its own file now, `js/keep.js`; `js/store.js` only reads and writes.
- **Sketching without a rest** (C16). A save waited for 0.6 s without a new line, so an hour of quick sketching was never saved. Now the newest lines are written every 5 s at the latest, in the gap between two lines: only those lines, a small quick save, so nothing runs under the pen (his recording of 20 Dec). The next rest saves the whole piece.
- **A full phone** (C2). A full disk ends a save with "abort", which nobody listened for, so the app went on as if it had saved. Now the drawing screen says it, with the way out, and the build page never says "last saved" when it isn't.
- **Two tabs** (C3). Each save carries a stamp; a tab that finds a newer one takes it and lays its own news on it: new lines and layers, and without the lines it took back. The pen in his hand stays his.
- **An app from before α0.4.4** open beside this one, or gone back to: its lines are noticed and kept.
- **The store emptied, or its connection dead**, while he draws: everything on the screen is written again.
- **A damaged piece** (C12) opens with what is sound; what can't be drawn is counted and said; the original is set aside and read back before anything is written. A piece from a newer version is never saved over. Keeping blocked: the app opens, draws, and says so.
- **The saved picture** (C1) was keyed by the number of lines, so an undo and a new line handed over the old picture. It follows every change now.
- **Turning mid-line** (C10) ends the line where it was. **A resting hand** (C11) never dims the light, moves a string or presses a menu row in pen mode.
- **A link from outside** (C13) shows the six letters the PC must show, and "not my PC". Before, one tap sent the whole drawing to whoever made the link.
- **The pinch** counts from when a finger landed, not from when the phone got to it, so a busy moment no longer turns a pinch into a line.
- **Names** (C15): no two layers share one. **Narrow phones** (C18): every colour on the screen, 41 points or more apart from 320 wide up. **What looked live and wasn't** (C17): "story 9:16" is plain words, the only layer has no "remove", the newest version on the build page folds. **Copied** (C19) goes back after a moment and is said to a screen reader.

Not touched: every pen, every line (finger identity), the link itself, sideways.

Still open from the health check: the link's faults (C4 to C8), working without internet (C9), keyboard and screen reader (C14). The link's are next.

Browser guidance looked up: nothing on a full phone, two tabs or crashes; built from measurements.

**The cold review** (someone who didn't write it, running it) found nothing lost while drawing normally in one tab, and 12 faults in the rarer moments: a join dropping a new layer so an eraser reached the real drawing, an old picture in save after another tab drew, lines from the older version overwritten, a store emptied mid-drawing, a damaged original copied aside already changed, and more. All fixed, each with its own check line.

Checks: every function 196 pass, 0 fail, 7 his hands; keeping (new, `tools/keep_check.py`) 47 pass; the link 43 pass; sideways 38 pass; finger drawing pixel for pixel against α0.4.3. ESLint: 12 fewer old findings, none new in `js/keep.js`.

## α0.4.3 · the pen always lands · 21 Dec 2026

What was asked (his live test after α0.4.2, 21 Dec): the app lags to about 4 fps, he can't draw anything; half the time it doesn't register that the pen is on the screen (strokes break off, the pen leaves stray dots); "no background" export comes out completely black. His answers on the card: only the pen (finger fine), PC link off, every pen.

What the test before touching showed: α0.4.2 untouched, 188 pass, 0 fail, 7 his hands; it never replayed a hand resting on the glass.

What his recording showed (16 s, measured frame by frame): the canvas updated 50 to 60 times a second while he drew, new ink growing every frame; the longest gap, 1.35 s, is a pause between lines. The phone was not slow. The readout was: it averaged the last 30 frames including the pauses between lines, so quick strokes read 12 to 15 in the test browser while it drew at full speed (the same counting gave α0.4.1's "39, 20, 11, 6").

What the replays showed (pen mode, a hand resting, lines laid of 5; α0.4 / α0.4.2): a hand that lands small and spreads into a palm 5 / 0; a hand that lands mid-line 5 / 1; a hand edge resting before the pen 1 / 1. Cause (α0.4.2, the zoom): every touch was kept for the pinch, the hand included, so the next pen touch became a pinch, and once the palm undid it, the palm's id blocked every pen touch until the hand lifted. The edge case was older, and the lever made it common: with the basin pulled down, the hand rests on the drawing instead of the basin.

What was done:
- **The pen always lands** (pen mode only). A pinch is two touches landing together; a hand resting since before is never one of them. A touch that spreads into a palm leaves the count. A contact that has sat still since it landed (over 0.25 s, under 10 points) is the hand: when another contact lands, the hand's dot is taken back and the new one draws. Whichever contact moves is the pen: if the pen paused as the hand landed, the pen takes its line back from where it landed. A hand that shifts or spreads between lines never draws.
- **The readout tells the truth.** Frames a second counts only frames while a line is down; a slow frame while drawing still counts, so real lag would show.

The black export: not changed. The see-through PNG was read back in the test browser on α0.4 and α0.4.2: every empty pixel has zero cover, lines keep full colour. The iPhone's Photos app shows see-through as solid black (dark mode) or white, and some apps flatten it when taken from Photos. Asked him where he saw it black.

Found by the cold reviewer and fixed (each with a check line): a resting hand that shifted between lines could start a line; a swap could swap straight back; the first readout fix skipped slow frames.

Named, not changed: a pen held still over 0.25 s at the moment a hand lands, and lifted without moving, loses that dot. Finger mode untouched (finger identity: pixel for pixel).

Checks: 196 pass, 0 fail, 7 his hands (α0.4.2's 188 kept, 8 new: the hand lines and the readout line, each failing on α0.4.2); finger identity pixel for pixel against α0.4.2; frame cost while drawing unchanged from α0.4 (same 66.7 ms median in the software test browser); ESLint clean on every line this build wrote (102 old findings, 103 before).

## α0.4.2 · zoom, the lever, the blend brush · 21 Dec 2026

What was asked (21 Dec, 00:59): "can we add option to zoom in on a layer? Cause like i was thinking i wanna draw a large scene but in order to get the character right i'd have to zoom in"; "can we introduce a lever to pull down the lower ui? It's very awkward trying to draw over it." Then (01:08): "an option to blend colors for a gradient effect": "i draw one larger circle, then a smaller circle inside of a different color, but there shouldn't be a hard line, there should be a gradient. So i think a brush? But whatever you think best". His picks on the card: two-finger pinch; a line the same size on screen; a small handle stays; the PC keeps the whole piece.

What was done:
- **Zoom.** Two fingers pinch to zoom (up to 6×) around where they are, and drag to move. One finger still draws. A line the first finger only just began (under 0.22 s) is taken back when the second lands; a line well under way is not stopped. Zoomed in, a line keeps its size on screen, so it lands finer in the piece (it carries its zoom, so the PC, undo, redo and reopening draw it the same); steady and taper follow the zoom too. A word over the drawing says how far in; a tap on it brings the whole piece back. The whole piece shows each pixel as before; zoomed in, the picture is read smoothly between its pixels. The PC always shows the whole piece. The limit, said to him: the piece is 1206 × 2144, so zoom makes fine placing precise but adds no pixels.
- **The lever.** A short lit bar on the basin's crest. Pull it down (or tap it) and the whole basin slides off the bottom: the pens, the seam, the rim and the Core. The bar waits at the bottom edge; pull it up (or tap it) and the basin comes back. Remembered on this phone.
- **The blend brush.** A sixth lamp, between the glow pen and the mesh: two drops of light running into each other. Drawn over where two colours meet, it melts them into a gradient, on the layer drawn on; strength (its opacity) says how far, softness how gently it fades into what it leaves alone. Undo and redo give the very same melt.
- The guide's chamber has steps for the blend brush, the lever and zoom.

Not touched: every line drawn without zoom (finger identity), the link, sideways (its own seats for six lamps).

## α0.4.1 · clean curves, the lock · 20 Dec 2026

What was asked (his recording, 20 Dec, 10:04): "i cant drraw an arch"; "regular pen should have softness"; the eye socket light's lines behaving weird; the mesh "just follows its own way", the face coming out squarish. And: "are we able to leave layers visible but disabled, so i can draw without affecting them"; "you can't select which one you want to draw on … You can disable the first one, but then I don't see where the socket's supposed to go."

What the test before touching showed: steady is not the cause (at steady 0 his round blobs still came out as rounded boxes; a slow wavy arch through steady at 1 stays within 3.6 story px of the true arch). His readout dropped to 39, 20, 11 and 6 frames a second while he drew, at the moments the boxes were drawn: the phone then hands over a few points of the line and they are joined straight. Two things ran under his pen: a save 0.12 s after every line, which landed inside the next quick line (the whole piece written out, its mesh strands included), and the menus fading out under the pen (their glows redrawn every frame of the fade). Layer picking was there (tap a row) but nothing said which layer was drawn on, and a touch that slid a hair could lose the tap to the list's scroll.

What was done:
- **Clean curves.** A save never runs while a line is down; it waits for the lift (600 ms after a line, and again 500 ms later if another line has started). Closing or hiding the app still saves at once, a line ended as the app goes away included. The menus vanish at once when a line starts and fade back after it; each is its own layer for the phone to fade.
- **The lock.** A padlock under the eye on every layer row. A locked layer stays in sight, no line lands on it, and the mesh never catches its lines. Locking the layer drawn on moves the pen to the nearest open one; the last open layer cannot be locked. Kept with the piece.
- **Drawing here.** The row of the layer drawn on says so; a tap picks a row (on a click, which a finger that slides a hair still gives); a tap on a locked row lights its lock for a beat.
- **Pencil softness.** The pencil gets the softness string the other pens have, at zero by default; at zero the line is exactly what it was.
- The guide's layers room has a step for the lock.

Found by the cold reviewer and fixed: a locked layer brought back by undo took the pen (it now goes to the nearest open layer; check line). Also tightened: the eye and the lock sit 4 px apart; the armed remove has its own backing so it never sits on a label; a line ended as the app goes away is saved at once.

Not touched: every pen's look at its current values (finger identity), steady, the link, sideways.

## α0.4 · the link · 20 Dec 2026

What was asked: the phone as a drawing tablet, the PC as the big screen (his point 4 of 20 Dec). His rulings on the card, 20 Dec: PeerJS's free public helper for the handshake ("the recommended one"), its address in the db so it can be swapped for his own; the PC on cable, the phone on Wi-Fi, same router; his screen at 120 Hz; the one-device rule waived for this if it gets in the way. After the probe: the app scans the PC's code itself, first ("First, but both could be great tbh"); held sideways, the PC's view follows ("i flip 16:9 draw save and then flip"); the palm's stray lines named (pen mode already drops them before they are sent).

What the test before touching showed: α0.3 untouched, 167 pass, 0 fail, 7 his hands.

What the probe showed on his devices (`proof/link/`, 20 Dec): PeerJS turns its own relays (TURN) on by default; the probe and the app always replace its whole config, so no relay can come in. Without a permission, neither way linked: the iPhone hides its address behind a private name (mDNS) and on his network the two devices could not look each other's names up; the router does not loop traffic back in from outside either. With the camera allowed, the phone showed its real address and they linked directly in 361 ms, over his own network. His numbers: touch → light on the PC 6.4 ms median, 15.4 ms for 95%; round trip 3.0 ms; 0 of 200 lost; 1253 of 1253 stream points.

What was done:
- **The link.** No video: the phone sends each line's points and seed as it draws, the PC draws the very same line with the same engine. Everything else goes as the state of the piece (what the PC keeps, what it adds, the layers, the pen, the colour, the background), so undo, redo, layers, the eye and the background follow, and a dropped link comes back by itself with the whole piece. The phone stays the source of truth and keeps the piece as before.
- **Pairing.** The link lamp (top right, beside save) opens the link: "scan the PC's code" opens the app's own scanner; the camera reads the code and goes off the moment it is found, and allowing it is what lets the devices link directly. Opened from the code by the phone's own camera instead, the link waits for one tap.
- **The big screen.** The same address on the PC opens its own layout on a 1920 × 1080 stage: the story frame in the middle, black behind the drawing, the floor in the pen's colour and the ceiling in the deep teal outside it; the code to scan and then the link's numbers on the left (round trip, touch → light); the pen in his hand on the right (the Core, its strings, its name, the layer, the version).
- **The phone shows** the drawing or a pad (the drawing goes dark on the phone, every touch still draws). **Held sideways**, the PC's frame turns with the phone; the piece stays as it is.
- **The versions** on the build page: every version and what it brought, newest first (his ruling: versions live in the app, not on git).
- **The guide** has a room for the link.
- **Sideways** (his test, 20 Dec: "16:9 a.k.a phone is weird", "when switching to 16:9 you can draw anywhere and nothing drawn shows"; his picks: the piece lies across the screen, its own HUD). Held sideways, the 9:16 piece turns to fill the screen toward the side the phone's top points to; every touch is turned back into the piece, so the line lands under the finger. The basin flattens along the bottom with the pens spread wider, the rim stands on the side walls, the top row keeps inside the safe sides, menus reach down to the seam where they stand. The PC turns with it.
- **The light pen** (his pick: "A pen like IG's", the glow pen gets a core colour). The glow pen's strings carry a core chip; tap it, pick from the colours, and the core takes that colour. A dark core covers what is under it and still gives off the pen's coloured edge and glow. White is the neon as before. A room step in the guide's strings.

Beyond the ask: none.

Found by the cold reviewer and fixed (each with its own check line where the test browser can see it): a slow first try could open late and take the PC's wire; a half line could stay on the PC after a drop; unlinking and linking again in a hurry left a second peer; a peer the helper ended left the phone stuck; the PC did not start again after a helper error; the scanner's camera could stay on if a frame failed to read. Found by the second cold reviewer (sideways and the light pen) and fixed: the pen strings slid under the notch when sideways (they now keep inside the safe sides); the PC's turn came from both the screen and the motion sensor and they could disagree (sideways with rotation unlocked the screen decides; the motion sensor only works with rotation locked, and takes "up" from how the phone is held to scan). From his test on the phone (20 Dec, 06:52, "Hi Claude, can you see this?"): linked, but no line reached the PC. The phone sends the whole piece first, in parts; parts that packed past PeerJS's 16300-byte limit (escaped quotes count double) were dropped without a word, so the piece never arrived and the live lines waited behind it. Parts are now measured in real bytes and halved until they fit; the link check links a big piece first (it failed on the old wire: 0 lines; passes now). Named, not changed: a touchscreen Windows laptop opens the phone layout (add `?pc` to the address).

Not touched: finger mode and pen mode when not linked (`tools/finger_identity.py`), the pens, the neon, the web, saving, the home.

Checks: 167 pass, 0 fail, 7 his hands (α0.3's 167 kept, the guide's lines widened to the link room and the core step); link checks 38 of 38; sideways and light-pen checks 38 of 38; finger identity pixel-identical to α0.3; ESLint and Stylelint clean on every line this build wrote.

Needs his hands: sideways on the phone itself (which way the phone's top points comes from the screen's turn; the safe sides in landscape); the light pen's feel; the scan with the camera; the link on his real Wi-Fi and its numbers; the phone held sideways (its motion sensor, asked once on the scan tap); the home-screen app's link.

## α0.3 · the basin, the guide, REAL LUX · 20 Dec 2026

What was asked (his five points, 20 Dec): sleekness, the app's own REAL LUX ("sleekness? Im not seeing it here"); the guide rebuilt like the Prism Directive's ("no blocks of text"); the shadow tool unchanged (the background options show the difference); the phone as a drawing tablet with the PC as the big screen; HXA apart. Carried from the plan: the lower screen (his 9 Dec note). His ruling on the card, 20 Dec: split the round. α0.3 is the phone (the basin, the guide, REAL LUX); α0.4 is the link (the phone as a pad, the PC as the big screen, PeerJS as the handshake helper; his PC is on cable, the phone on Wi-Fi, same router; his screen at 120 Hz); the frame moves to α0.5.

What the test before touching showed: α0.2 untouched, 137 pass, 0 fail, 7 his hands.

What was done:
- **The basin (the lower screen).** The bottom is a basin round the Core, its lamps at three depths: the Core on its floor, the five pens on its slope (a smaller ellipse, still Lux on the left, Umbra on the right), and on its rim, up the walls, what he reaches for mid-drawing: undo and redo on the left wall, layers and the finger / pen switch on the right. The rim catches less of the Core's light than the pens; what is in use catches more. The shelf's straight edge became the basin's curved seam: it clears every lamp's touch reach by 6 points at that lamp, gives the sides back to the canvas and takes 14 points over the Core. The top row keeps only the guide, the moon and save. The layers rise from their lamp and stop above the seam, opened at the end nearest the lamp. On a narrower phone the pens draw in just enough that no touch areas overlap.
- **The guide.** The 8 text pages went. The book opens a card per room (the chamber, a pen's strings, the colours, layers, save, pen mode): one line saying what the room is for, numbered steps that light their real control when tapped, and the tour, which opens what each step needs and closes the dark round one control at a time with a small card (back, next, end). Toured, a card turns into an index, remembered on the phone. Two live examples: a glow pen line drawing itself, and the shadow tool beside the eraser with an on black / on teal switch. Feedback and the build page sit at its foot.
- **REAL LUX: obsidian and one light** (sketch shown on the real screen, his yes). Lamps are black glass with a satin face and one sharp catch facing the Core. Outside the drawing only, the floor under the basin glows with the pen's colour at its very lowest and the ceiling falls away in the deep teal; behind the drawing stays pure black. Menus are smoked: a real shadow, a fine teal grain, an edge lit from the pen's colour into the teal; the pen strings and the colour ramp wear the same membrane. Every lit line runs the pen's colour into the teal. Change the colour and all of it relights. Nothing moves at rest; no font change (one type scale, tabular numbers).

From his test on the phone (20 Dec, the teal background): the shadow tool's lamp showed a black ball, because its crescent was a ring with a black disc laid over it; it is now a moon of its own shape, thinning to two tips, and reads the same on every background.

Beyond the ask: the rim lamps ignore a press that wanders off before lifting (a slide over undo no longer undoes); every chip and menu option is now 44 points tall (two were 36 and 40).

Found by the cold reviewer and fixed (each with its own check line where a check can see it): "remove" on a layer row pushed out of its corner by the new membrane rule; the strings tour left him on the glow pen; a menu that scrolls hid what the tour lit; a rim square reached 0.7 points into the pencil's circle (8 to 14 on narrower phones), missed because the old test treated every box as a circle; the rim lamps did not hand a slide to the canvas in pen mode; the tour's light did not follow a redraw or a resize; a tapped step whose control was missing closed the book; back could leave the tour out of step; the white check looked at a closed menu; the seam check used the formula instead of the drawn line; a tour could skip a step unnoticed; guide chips were 36 tall; the neon replayed on every redraw; crowded lines.

Not touched: finger mode (pixel-identical to α0.2 on recorded strokes, `tools/finger_identity.py`), the five pens, the neon, the web, the shadow tool and the eraser, saving, pen mode's palm and steady, the home (only "draw"'s seam now runs pink into teal).

Named, not done: the link (α0.4); the safe areas of the home-screen app and Chrome's toolbar can't be set in the test browser, so the basin is checked at four widths and needs his eyes in both renderings; "remove" on a layer row is still a small target (from α0.1).

Checks: 167 pass, 0 fail, 7 his hands; finger identity pass; ESLint and Stylelint clean on every line this build wrote.

## α0.2 · pen mode · 19–20 Dec 2026

What was asked: the pen arrived. Add pen mode beside finger mode and leave finger drawing untouched, both ship (his ruling, 18 Dec). Plan: "Plan: Crudus Lux and HXA, the REAL LUX round" (Fable, 18 Dec), session 1, segment 1: the pen proof, pen mode, a key-colour export. Rulings of 19 Dec: no speed string (the width is what he sets); steady only if the proof shows the wobble needs it, starting at zero; where the controls sit is Claude's call; no font change.

What the test before touching showed: α0.1.2 untouched, 104 pass, 0 fail, 6 his hands.

What the pen proof showed (his phone, 19 Dec, `proof/`, results in `tools/pen_proof_2026-12-19.json`): the phone reports touch sizes in steps (his pen 24.3 or 36.4, his fingertip 36.4), so size cannot tell pen from finger; the tip lands 0.3 mm off (under the line's own width, no correction); slow diagonals come in as a regular ripple every ~6 mm, 1.7 to 2.3 mm tall (the touch grid), straight lines almost clean; 205 points a second; 13 ms touch to light; his palm never touched.

What was done:
- **Pen mode**, a switch top right beside save (a fingertip / a nib, lit by the Core), remembered on the phone, "pen mode" / "finger mode" under it for a moment. The phone never says a pen is a pen, so the app never guesses.
- **The palm:** in pen mode a contact past a palm's size never draws, never closes a menu and never presses a lamp; a line begun by a contact that turns into a hand is taken back (also if it only reads as a hand as it lifts); with the hand resting, the pen can still tap the tools.
- **Steady**, a 5th string on every pen in pen mode, starting at 0 (the raw line). It averages the line over up to one wave of the touch grid, only on slow movement, and never touches a turn sharper than 70°. After his test ("the delay is huge right now", ~1.5 cm, and it froze when he paused) it was rebuilt: at steady 1 the line trails the tip by at most ~3.6 mm, and lands at the tip 0.1 s after the pen pauses. At steady 1 his own slow diagonal keeps about a third of its waves.
- **Key colour** in save: the piece lit on black, with only the bare ground turned into green, blue or magenta (the one furthest from the piece's colours is suggested; his pick holds for that save). The glow's falloff is never mixed with the key, so a keyer leaves no haze. Over a bright video the glow keeps a thin black ground, the neon's own fade into black.
- **The bottom (from his test):** a seam where the shelf begins, lit in the pen's colour at its middle; a tap on a lamp names the pen above the Core for a moment; in pen mode a line that starts on a lamp and slides is a line (before, writing over the shelf silently switched to the shadow tool or eraser, which lay black on black).
- The guide has a pen mode page and a key colour line; the feedback box gets "done" above it while typing.

Beyond the ask: the pen proof page stays at `proof/` for anyone's pen.

Found by the cold reviewer and fixed (each with its own check line): a taken-back line could be laid by a late lost-capture event; a line taken back on a hidden layer showed the layer; the key pick never reset; a contact that read as a hand only on lift still drew.

Not touched: finger mode (the same recorded strokes through α0.1.2 and α0.2 give the same picture pixel for pixel and the same points: `tools/finger_identity.py`), the five pens, the neon, the web, layers, saving as before, the home.

Named, not done: "tune the tip" (his tip lands true; the offset lives in the db at 0 for whoever needs it); the lower screen and the app's REAL LUX (segment 2, next session); the older code's crowded lines (182 from before the linters, a restructure pass of its own).

Checks: 136 pass, 0 fail, 7 his hands; finger identity pass (and a deliberate fail control that fails); ESLint clean on every line this build wrote.

## α0.1.2 · the home · 7 Dec 2026

What was asked: the icon round and an idle home for every app, animated, small, with a little button to start. Storyboard approved (board 3); idle: a quiet loop on the homes only. Default taken and named: the app has no "new piece", so the home shows every time the app opens, and "draw" carries on with the piece you left.

What was done:
- **The home.** The one light, the Core, lights in the Shadow (0 to 0.5 s); the light half of the diamond is drawn out of it like a stroke of the glow pen, top to left to bottom, red into pink, the needle of light at its tip (0.5 to 1.4 s); the mesh weaves in strand by strand from the seam outward and the teal seam lights (1.4 to 2.2 s); the name and "draw" come up.
- **While it waits:** the Core breathes, a spark runs the light edge and cools, the mesh strands catch the light unevenly.
- **"draw"** is one lit seam with its word, not a box (like "save to photos"); the home pulls back in 0.4 s and the chamber is under the finger. The chamber loads underneath while the home plays.
- The diamond uses the icon's colours (there is no pen in hand yet). No white anywhere.

Beyond the ask: the checks serve the build to their browser straight from the repo folder (`tools/localserve.py`), so no local server has to be started.

Not touched: the chamber, the pens, layers, colours, save, the icon.
## α0.1.1 · neon, the web, the scoop · 7 Dec 2026

What was asked: from his IG side-by-side, the glow pen "doesn't really shine" and isn't defined (above all at high size: "it's not it"); the mesh "is literally a net" and should be uneven, stringy, a web whose lines snap onto each other and sprout. Plus: look closely at his finished piece and the IG tools and find something better or new. It didn't have to match IG.

What the look at his piece showed: the light breaks through the black strands in shards, like cracked glass; one see-through strand over light goes silver and two crossing go black; the neon is white with its colour only at the edge; his colour pool round a neon is the eyedropper plus the highlighter, then black highlighter over it. The app had no eyedropper.

What was done:
- **Neon (the glow pen).** The mass is a glass tube: white along its centre line, tinted toward the edge as the glass turns away, a crisp colour edge a few pixels wide however big the pen gets, a tight glow hugging it and a barely-there wide halo feathering into black. The glow grows only a little with size, so the max size is a fat white tube, not a pink room. A hair-thin neon is a white thread. Crossing neons add up toward white. Still never flat white.
- **The mesh's web.** The finger lays a thin spine exactly where it went; strands sprout off it as it draws: silk spanning the band, strands reaching out and snapping onto lines already there (pencil, neon, mesh, on any visible layer, and the stroke's own older path), and the odd wild one shooting free and thinning to nothing. Strands of uneven weight, see-through by the opacity; where they cross they stack darker, so the light comes through in shards. Every strand is kept on the stroke, so undo, redo and reopening draw the very same web.
- **Catch (new mesh string).** How much the strands catch the light they lie across, on their edges, like cracked glass. Zero is plain dark.
- **The scoop (new).** A drop above the Core in the colour pool: tap it, touch the picture, the drop hangs over the finger showing the colour under it, lift to take it.
- The neon's dab shows the tube; the mesh's dab is a little web. The guide's Core, light-pens and dark-tools pages say all of this.

Beyond the ask: catch (his yes on the card; he chooses when it happens, so it starts at 0 on every new mesh and he raises it when the piece wants it; each stroke keeps its own). The mesh opacity default moved from 0.45 to 0.6 (one see-through strand reads silver over light, like his black highlighter).

Found by the cold reviewer and fixed: the mesh's spine was drawn with the strands' reach around every tiny piece (a hitch on lift, undo and load with long webs); old saved mesh strokes would have lost their look (they now get a web from their own path once); thin strands' radii were rounded away on lift; the scoop put the whole picture together again on every move; a pen-down walked every strand of every older web; a lost touch could leave the scoop stuck. Named, not fixed: strands can snap to a line that was later erased; heavy webs make the saved piece bigger.

Checks: 95 pass, 0 fail, 6 need his hands (camera roll, home-screen app, clipboard, lag, frames a second, the feel). Catch reads the light on its own layer only.

Not touched: pencil, shadow, eraser, layers, saving, the chrome.

Defaults taken: neon edge 14% of the radius (0.6 to 5 px); glow width (8 + 0.4 × radius) × softness; catch 0; strands every 0.28 band-widths of path, reach 2.4 band-widths + 20 px. All in `js/db.js`, `js/gl.js` and `js/web.js`, for the feel strips.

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
