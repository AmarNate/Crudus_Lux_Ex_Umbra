# Settled

Every correction Nate gave, in his words where they were his, and what proves it holds. Re-run on every build.

| Date | Settled | Proof |
| --- | --- | --- |
| 7 Dec 2026 | Free strokes, clean rendering: "jagged design = mouth design is not the same as jagged shapes and swipes". Nothing rounds, smooths or corrects a shape he draws. | step 2: a fast zigzag keeps every corner; stills against the recorded touch points |
| 7 Dec 2026 | No full-screen effects in the app. | no frame effect exists in the code |
| 7 Dec 2026 | The menus must separate from the field: "a slightly lighter color than black … not classic light mode". Dusk tone exists; deep is the default. | sheet 6; menu words readable on both tones |
| 7 Dec 2026 | No white in the chrome. | colour scan of every board |
| 7 Dec 2026 | The pencil is its own pen; flat and full, opacity can reduce it. | the pencil is one of the six in DB.tools (six since the blend brush, 21 Dec) |
| 7 Dec 2026 | Every colour gets its ramp; the teal ramp is the one measured off his selfie. | DESIGN.md colours table |
| 7 Dec 2026 | The sketch layer never saves into the piece but can be saved on its own. | save offers "sketch layer" |
| 7 Dec 2026 | Pressure: the line is as wide as he sets it; a lift while moving can thin the tail (taper), off at zero, never rounds a corner. | check: taper lines |
| 7 Dec 2026 | The smallest pen size is hair thin ("that's really important"). | check: one pixel wide, never breaks into dots |
| 7 Dec 2026 | The guide and the feedback box open from the book lamp, top left after redo. | check: the book opens 8 pages; feedback kept |
| 7 Dec 2026 | Deep is the default menu tone. | DB.defaultTone |
| 7 Dec 2026 | The glow pen is neon: "light within should be gradually shifting to white and all throughout there should be white", "edges around it should always remain close to it", "the light diffuses from color into black fading and feathering". At high size the tube stays white and the colour edge stays a few pixels wide ("address the high size neon pen"). | check: neon lines at max and default size |
| 7 Dec 2026 | The mesh is a web, not a net: "uneven, stringy, more like a web", lines "snap onto each other … stretched … wildly sprouting". The path stays where the finger went; strands snap onto lines on any visible layer. | check: mesh lines (gaps, depths of dark, snap, hidden layer, same web after undo/redo) |
| 7 Dec 2026 | The pencil at low opacity is his highlighter; no separate pen. | no highlighter among the pens in DB.tools |
| 7 Dec 2026 | A colour scoop like IG's: tap the drop, touch the picture, the drop shows the colour, lift takes it. | check: scoop lines |
| 7 Dec 2026 | Catch is his to choose, never automatic ("because it depends"): it starts at 0 on every mesh; plain and lit can live in one piece, stroke by stroke. | db: mesh catch default 0; check: catch line |
| 7 Dec 2026 | The home (board 3, yes): the Core lights, the light half is drawn out of it, the mesh weaves in, then the name and "draw"; idle is a quiet loop, the homes only. | check: the home lines (up on open, lamp before light before mesh, no white, draw takes it away) |
| 18 Dec 2026 | Pen mode beside finger mode; finger drawing untouched; both ship. | tools/finger_identity.py: pictures and points identical to α0.1.2 |
| 19 Dec 2026 | No speed string: pen mode draws the width he sets. Steady only because the proof showed the wobble. (It started at zero until 30 Dec, see there.) | no speed string exists |
| 19 Dec 2026 | No font change; where controls sit is Claude's call. | css: system font unchanged |
| 19 Dec 2026 | Steady: "I can't have delays and it popping up later cause I gotta know what I drew" / "I don't mind a slight delay". At most a few mm behind the tip, and the line lands at the tip when the pen pauses. | check: trails under 4 mm; lands on pause |
| 19 Dec 2026 | He needs to see where the shelf ends; writing over it must not silently switch the pen. | check: the shelf's edge; slides off a lamp draw in pen mode; picked pens are named |
| 19 Dec 2026 | Black behind the drawing, for drawing light ("hence the light drawing"). | db: default background black; key colour is the piece on black |
| 20 Dec 2026 | "sleekness? Im not seeing it here": the app's own REAL LUX, obsidian and one light (his yes on the sketch, 20 Dec). Black behind the drawing stays; no font change. | check: the REAL LUX lines (black frame, floor relights, ceiling, satin, smoked menus) |
| 20 Dec 2026 | The guide: "no blocks of text, i like the style of help we have in Prism directive". A card per room, one line, numbered steps, the tour, an index once toured. | check: the guide lines; DESIGN.md rule 16 |
| 20 Dec 2026 | "no need to change the shadow, i realized we have background options duuuuh": the shadow tool and the eraser stay as they are; the guide shows the difference on the teal. | the tools untouched (finger identity); the example's line |
| 20 Dec 2026 | The lower part of the screen gets used (his 9 Dec note): what he reaches for mid-drawing comes down to the basin; the top row keeps what is rare; placement is Claude's call. | check: the rim and top-row lines; the basin at four widths |
| 20 Dec 2026 | The link: the phone as a drawing tablet, the PC as the big screen; PeerJS's free public helper for the handshake only ("the recommended one"); no relay added silently. | check: no relay in the config; `tools/link_check.py` |
| 20 Dec 2026 | Pairing: the app scans the PC's code itself, first ("First, but both could be great"); the PC's own way (its microphone) is for later. | the link membrane's scan; the probe's report |
| 20 Dec 2026 | Held sideways: "in my mind it's the same cause i flip 16:9 draw save and then flip"; the PC's view turns with the phone, the piece stays as it is. | link check: the turn |
| 20 Dec 2026 | Versions live in the app, not on git: the version with what it brought and the versions before it. No git tags. | the build page's versions; no tags pushed |
| 20 Dec 2026 | Sideways: "Need special hud layout for 16:9 cause refer to pic, canvas stays 9:16 and hud is discombobulating"; picked: the piece lies across the screen. | `tools/land_check.py`: turned piece, line under the finger, lamps and menus on screen |
| 20 Dec 2026 | The light pen: "A pen like IG's"; picked: the glow pen gets a core colour, the shelf stays five pens. | land check: dark core with the coloured glow; white puts the neon back |
| 20 Dec 2026 | "leave layers visible but disabled, so i can draw without affecting them": the lock; a locked layer is seen, never drawn on, never caught by the mesh. | check: lock lines |
| 20 Dec 2026 | "i think that regular pen should have softness": the pencil's softness string, zero by default. | check: the pencil carries 4 strings; soft line feathers past the hard one |
| 20 Dec 2026 | "i cant drraw an arch": nothing may run under the pen that stalls the line (no save while a line is down, the menus vanish at once). | check: lock-free save line in the quick test; his hands on the phone |
| 21 Dec 2026 | Zoom: "in order to get the character right i'd have to zoom in"; picked: two-finger pinch, a line the same size on screen, the PC keeps the whole piece. | check: zoom lines |
| 21 Dec 2026 | The lever: "a lever to pull down the lower ui … it's very awkward trying to draw over it"; picked: a small handle stays. | check: lever lines |
| 21 Dec 2026 | The blend brush: "there shouldn't be a hard line, there should be a gradient. So i think a brush? But whatever you think best". A sixth lamp (the shelf was five since the light pen ruling, which was about the light pen). | check: blend lines; `tools/blend_check.py` |
| 21 Dec 2026 | The pen always registers: "half the time it doesn't register that the pen is on the screen". A resting hand (a palm that spreads, an edge that sits still, a hand landing mid-line) never stops the pen or turns it into a pinch; whichever contact moves is the pen. | check: hand lines (5 of 5 lines in each replay; a pen tap still a dot; two fingers still pinch) |
| 21 Dec 2026 | The readout tells the truth: frames a second is the rate while a line is down, never the pauses between lines (the "4 fps" was the readout, the phone drew at 50 to 60). | check: the readout line against an outside clock |
| 20 Dec 2026 | The app remembers the last linked PC (one tap, no scan); a link opened in a tab already showing the app gets picked up. | `tools/link_settle.py`: last PC lines, opened lines |
| 23 Dec 2026 | Keeping the drawing first, then the small faults, then the link as its own version (his go on the health check's order). | `tools/keep_check.py` |
| 23 Dec 2026 | "change the pen shape … I could stamp a little like example hexagon or like a ball, but then we could have it like feather from the edges, so when you animate it, it can look like … 3D but on 2D": the tips, on the two light pens. | `tools/shape_check.py` |
| 23 Dec 2026 | With the tip on line every pen draws pixel for pixel as before; pieces drawn before open the same. | `tools/finger_identity.py` against α0.4.4 |
| 27 Dec 2026 | "You're officialy overhauling layout and animations": the look and the motion of the whole phone app are Claude's. What he settled about drawing, black behind it, no white, no font change, nothing under the pen, stays. | `tools/chamber_check.py`; DESIGN.md rules 29 to 34 |
| 27 Dec 2026 | "can we ad just 2 d pen shapes too? … i maybe want to create bokeh and bokeh can only be 2d can't be 3d": flat shapes on the two light pens, no light falling across them. | `tools/shape_check.py`: flat lines |
| 30 Dec 2026 | "I need red red": a true red to pick without a code. | db: red red `#ff0a14`; wheel check: the red lines |
| 30 Dec 2026 | "make it even a circle if you can … i don't know codes and don't wanna always interrupt the flow": the pen takes the colour while he slides, nothing to confirm. | wheel check: the ring lines |
| 30 Dec 2026 | "how was i supposed to know if it's not clear, not good ux … Nothing is telling you to do that": what can't be seen gets its word on the screen. | wheel check: the word lines |
| 30 Dec 2026 | "it's too wavy, i can't even draw a 2cm line without a wave" and "i have troubles doing hills/slopes )(": steady starts all the way up in pen mode (his yes), and keeps hills, corners and small round strokes. | `tools/pen_check.py` |
| 19 and 30 Dec 2026 | Nothing pops in later: the line trails the tip by a few millimetres and lands at it on a pause; after the lift it moves by a quarter of a millimetre at most. That last move was Claude's, told to him with the build; it goes if he sees it. | pen check: the lift line |
| 30 Dec 2026 | "It seems to me like it's a blurring brush not a blending brush" and "need it to blend not blur": colour mixes only with colour, outer edges stay sharp, one pass gives a real gradient, the colour follows the hand. | `tools/blend_check.py` |
| 31 Dec 2026 | The heat pen: "Ooh! Okay, do the heat pen. I love it.", on: you press and it climbs by itself, black, red, orange, yellow, white in the middle; warmth instead of colour, never stopping to pick anything. | `tools/heat_check.py` |
| 1 Jan 2027 | "can we also do the import picture stuff? … I can't draw if I can't import a pic": a photo under the drawing, never in the saved picture unless he picks it there. | `tools/photo_check.py` |
| 1 Jan 2027 | "If I choose anything other than orange, it goes off" and "I wanted the whole spectrum, though. You know, the heat doesn't have to be orange only": heat starts as the whole spectrum, takes any colour, and stays in his hand. | `tools/heat_check.py`: the spectrum, colour and circle lines |
| 1 Jan 2027 | "you can like make a specific wheel for the heat pen … but like make it have colors": its own circle. | heat check: the circle lines |
