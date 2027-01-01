# Functions · α1.0

One line per thing he presses, what it should do, and how it is proven. Every line runs in `tools/check.py` on every build; lines that only his phone can prove are marked **his hands**.

| What he presses | What it does | Proof |
| --- | --- | --- |
| opening the app | the home: the Core, the light half, the mesh, then the name and draw; a quiet loop while it waits | up on open; lit grows Core < light < mesh < rest; no white; the loop keeps its frames |
| draw | the home pulls back and the chamber is under the finger | the home is gone after the tap |
| a finger on the canvas | draws with the pen in use; every touch point is used, nothing rounded | the zigzag keeps light at every corner; no beads; no blob at the ends |
| lifting the finger while moving (taper above zero) | the tail thins out | the last width is under half of the first |
| a second finger or a palm while drawing | nothing | undo pressed mid-stroke changes nothing |
| tap a pen on the shelf | that pen is in use | one line per pen (pencil, glow, mesh, shadow, eraser) |
| hold a pen | its strings rise (glow 4, mesh 4 with catch, pencil 4 with softness since α0.4.1, the blend brush 3 with strength since α0.4.2, the rest 3) | strings counted; they stay open after the lift |
| slide a string | sets that value | opacity moves to the middle |
| tap the Core | the colours fan out: 10 of his inside (8 before α0.7), Instagram's 9 outside, the colour circle over them | 19 dots; wheel check: opening lines |
| tap a colour | the pen takes it, the fan closes | colour read back |
| hold a colour | its ramp, black → colour → white | 7 steps; the teal ramp is the measured one |
| tap a ramp step | the pen takes it | colour read back |
| tap the scoop (the drop above the Core), then touch the picture | the drop hangs over the finger showing the colour under it; lifting takes it, and the pen is ready | the colour read back equals the pixel under the finger |
| the glow pen, any size | neon: white tube, the colour in a thin edge, a tight glow, a faint halo | tube centre white, edge saturated, glow reach under one tube width at max size |
| the mesh marker | the spine where the finger went, strands sprouting, snapping onto lines on visible layers, stacking darker where they cross | gaps as bright as bare light; more than one depth of dark; strands end on a pencil line on another layer; a hidden layer is not snapped to; undo then redo draws the same web |
| the mesh's catch string | strand edges catch the light they lie across | band brighter with catch on |
| undo / redo (α0.3: on the basin's left wall, undo low, redo high) | every stroke taken back and brought forward | pixel hash equal to the picture at that stroke; they stand on the left wall |
| layers lamp (α0.3: on the basin's right wall, its count above it) | the layers rise from it and stop above the seam | rows, new layer, background; the menu's foot above the seam |
| tap a row | that layer is drawn on | active layer read back |
| the eye on a row | hides / shows the layer | picture equals the picture without it, then with it |
| the lock on a row (α0.4.1) | the layer stays in sight, nothing lands on it, the mesh never catches its lines; locking the layer drawn on moves the pen to the nearest open one; the last open layer cannot be locked | check: lock lines (picture unchanged, active layer read back, mesh anchors counted, lock kept after reopening) |
| drawing here (α0.4.1) | the row of the layer drawn on says so | check: the label on the active row |
| hold a row, then remove | the layer goes; undo brings it back with its strokes | pixel hash |
| new layer / new sketch layer | adds one; the sketch layer never goes into the piece but saves alone | saved piece and saved sketch read back |
| at the ceiling | "full at N" | text read |
| background swatches | black, the teal's dark step, none; changes after drawing | picture read back |
| save lamp | what / background / size | options visible |
| save to photos | the share sheet, or the picture to press and hold | **his hands** for the camera roll |
| the half moon | deep ↔ dusk | tone colour read back |
| the brightness seam | dims the screen, never the file | view brightness and saved pixels read back |
| the book | the guide: a card per room (6), feedback and the build at its foot | 6 cards, no text pages |
| a room's card | opens to one line and its numbered steps; tag "guide · new room" or "index · what is here" | lede under 110 characters, 7 steps in the chamber, every step title 4 words or fewer |
| take the tour | walks the room's real controls: the dark closes round one at a time, a card says what it does (back, next / done, end) | every room: each step lights its control, the card on screen and off the control, no step skipped |
| done / skip · make it an index | the card turns into an index, remembered on the phone | tags read back, also after a reload; "replay the tour" offered |
| a step tapped in the card | lights only that control, "got it" goes back to the book; a control not on the screen says so | title read back; mode is the guide after |
| the tour's back / end | steps back; leaves the tour, back in the book | step index read back; mode read back |
| the pen room / the strings room | borrow pen mode and the glow pen, give them back | pen mode and the pen in hand read back after |
| the glow pen example | draws itself once when the chamber card opens; a tap plays it again | dash offset 0 after it has played |
| on black / on teal (shadow vs eraser example) | the two look the same on black, apart on teal | the dark band's colours read back |
| the build page | the readout (fps, touch to light, touch points, layer ceiling, storage, last save) | text read; on-screen readout toggles |
| the feedback box | keeps what he types across a reload | text read back; copy is **his hands** |
| closing the app mid-piece | it reopens where he left it | pixel hash after reload; the home-screen app is **his hands** |
| the finger / pen switch (α0.3: on the basin's right wall, high) | pen mode on / off, remembered; the word above it for a moment | mode read back, after a reload too |
| pen mode, a palm-size contact | nothing: no line, lamps stay on, menus stay open | ops unchanged; chrome opacity 1 |
| pen mode, a line begun by a hand (or reading as one on lift) | taken back | ops unchanged, no live line |
| pen mode, hold a pen | steady joins its strings, all the way up since α0.8 | 5 strings on the glow pen |
| steady above 0 (rebuilt in α0.8) | the glass's wave goes; hills, corners and small round strokes stay; trails 3.5 mm and the gap to the next touch; lands on pause | check: waves, corner and pause lines; `tools/pen_check.py` |
| lift the pen, steady above 0 (α0.8) | the line settles once more, a quarter of a millimetre at most (not the mesh) | pen check: the lift line |
| the switch says "finger" or "pen" (α0.8) | steps aside while the colours are open | pen check: the switch line; wheel check: nothing touches |
| a tap on a lamp | picks the pen and names it above the Core | text read |
| pen mode, a press on a lamp that slides | a line, the pen unchanged | ops +1, tool unchanged |
| save → key colour | the piece on black, bare ground in the key; green / blue / magenta, one suggested | corner pixel is the key; lit pixels equal on black; ffmpeg key leaves no green haze (4:4:4 and 4:2:0) |
| feedback "done" | puts the keyboard away from above the box | focus leaves the box |
| pen mode on his phone | the palm, the waves at each steady value, the lag with the pen | **his hands** |
| the basin (α0.3) | the pens on its slope, the rim up the walls, its seam above every lamp's reach; holds at 375, 390, 402 and 440 wide | real-shape overlaps none; the drawn seam at least 6 points above every touch box; nothing off screen |
| the strings, the colours open | the rim goes out and cannot be pressed | rim opacity 0, no rim hits |
| REAL LUX (α0.3) | black behind the drawing; the floor carries the pen's colour and relights; the ceiling in the deep teal; satin lamps; smoked menus | frame pixels black with nothing drawn; floor pixel hue follows the pen; four stops per lamp; grain and lit edge on menus and strings |
| a press on a rim lamp that wanders off | no tap; in pen mode it is a line | (the slide hand-off is the shelf's, tested there) |
| the link lamp (α0.4: top right, beside save) | opens the link: what it does, scan the PC's code, what the phone shows | top row read back; the room's tour lights it |
| scan the PC's code | the app's scanner: the camera reads the code, goes off, the phone links | **his hands** (the camera); the link itself in `tools/link_check.py` |
| opening the app on the PC | the big screen: the code to scan, the frame, the pen in his hand | link check: the PC layout, the code holds the app and the PC's name |
| drawing while linked | every line appears on the PC as it is drawn, with the same engine | link check: same picture after glow, mesh, pencil, a tap |
| undo / redo, layers, eye, background, pen, colour while linked | the PC follows | link check: same picture after each; pen and colour read back |
| the link drops mid-line | it comes back by itself; no line lost | link check: a closed link, then the same picture |
| the phone shows: the drawing / a pad | a pad hides the drawing on the phone, the PC shows it | link check: the phone's canvas at 0, the line on the PC, the PC says so |
| the phone held sideways | the PC's frame turns with it | link check: the frame's turn read back; **his hands** for the phone's motion |
| the PC's readout | round trip and touch → light | link check: both numbers on the PC; **his hands** for his real numbers |
| unlink | the phone carries on alone; the PC keeps the last picture and shows its code again at once (α0.4.5) | link settle: the code's return timed |
| opened from the PC's code by the phone's own camera | the link membrane waits for one tap (the camera needs it) | **his hands** |
| the build page's versions (α0.4) | every version and what it brought, newest first; tap one to open it | the versions read back |
| the phone held sideways, rotation unlocked (α0.4) | the piece lies across the screen, the HUD on its sideways seats, every touch lands under the finger | land check at three sizes; **his hands** on the phone |
| the glow pen's core chip (α0.4) | the colours fan out for the core; the pick becomes the core; white puts the neon back | land check: core read back, the dark core and its glow measured |
| two-finger pinch on the canvas (α0.4.2) | zooms in up to 6× around the fingers; two fingers dragged move the view; a line just begun by the first finger is taken back, a line well under way is not stopped | check: zoom lines (view read back, point under the fingers kept, ops counted) |
| a line drawn zoomed in (α0.4.2) | lands under the finger in the piece, its size the same on screen (finer in the piece by the zoom) | check: the line's first point and its scale |
| the zoom word (α0.4.2) | shows how far in; a tap brings the whole piece back | check: zoom word lines |
| pen mode, a hand that lands small and spreads into a palm (α0.4.3) | it leaves the count: the pen draws every line, no pinch | check: hand lines (5 of 5) |
| pen mode, a hand that lands mid-line (α0.4.3) | the line goes on; every line after it draws, no pinch | check: hand lines (5 of 5) |
| pen mode, a hand edge resting before the pen (α0.4.3) | the pen draws; the hand's dot is taken back | check: hand lines (5 of 5, 0 from the hand) |
| pen mode, the pen pausing as a hand lands, then moving (α0.4.3) | the line is the pen's, from where it landed | check: hand line (start within 2 px) |
| pen mode, two fingers landing together (α0.4.3) | still the pinch | check: hand line (zoom > 4, no line) |
| the readout's frames a second (α0.4.3) | the rate while a line is down, not the pauses between lines | check: readout against an outside clock |
| pen mode with his hand on his phone (α0.4.3) | the pen registers every time | **his hands** |
| the lever (α0.4.2) | pulled down (or tapped) the basin slides away; the handle at the bottom pulled up (or tapped) brings it back; remembered on this phone | check: lever lines |
| the blend brush along where two colours meet (α0.4.2, wet paint since α0.9) | one pass leaves a gradient over most of the brush's width, no step, no grain, on the layer drawn on; undo, redo, reopening and the PC give the same | check: blend lines; `tools/blend_check.py` |
| the blend brush over an outer edge, one colour alone, or nothing (α0.9) | nothing changes | blend check: edge, one colour and empty lines |
| the blend brush dragged from one colour into the other (α0.9) | the colour comes along with the hand | blend check: carry line |
| a blend line drawn before α0.9 | looks as it did | blend check: against the α0.8 build |
| sketching without a rest, then the app is killed (α0.4.4) | at most about 5 seconds of lines are missing on reopening | keep check: killed lines; **his hands** on the phone |
| the phone is full, or keeping is blocked (α0.4.4) | two lines on the drawing screen; a tap opens save; they go when there is room again | keep check: full and blocked lines |
| the app open in two tabs (α0.4.4) | every line from both is kept | keep check: two tabs lines |
| a damaged piece, or one from a newer version (α0.4.4) | the sound lines open and the rest is said; the original stays | keep check: damaged lines |
| the phone turned while a line is down (α0.4.4) | the line ends where it was | keep check: turned line; **his hands** on the phone |
| pen mode, a hand on the brightness seam, a string or a menu row (α0.4.4) | nothing | keep check: resting hand line |
| opening a PC's link from outside: link to this PC / not my PC (α0.4.4) | the six letters to compare; "not my PC" forgets the link | keep check: letters lines |
| the colours on narrow phones (α0.4.4) | every dot on the screen, none touching, 320 to 440 wide | keep check: colours lines |
| link to my PC · its six letters (α0.4.5) | the PC linked last, one tap, no scan (the camera is still asked for: it is what lets the two link directly) | link settle: last PC lines; **his hands** on the phone |
| scan another code (α0.4.5) | the scan, under the remembered PC | link settle: offered; **his hands** (the camera) |
| a second phone on the same PC (α0.4.5) | it takes over; the first one says "another phone took the PC", stops, and can take it back in one tap | link settle: two phones lines |
| the handshake helper gone while linked (α0.4.5) | nothing: the link stays; the PC finds the helper again by itself, under the same name | link settle: helper lines |
| the phone closed or locked while linked (α0.4.5) | the PC shows its code after 5 missed beats; a phone that wakes is back at once | link settle: code lines; **his hands** (lock it a minute) |
| the PC asleep, its graphics reset (α0.4.5) | the picture is painted again; if the graphics never return, the page opens itself again and the phone finds it | link settle: graphics lines; **his hands** (let it sleep) |
| a PC's link opened in a tab that shows the app (α0.4.5) | picked up, asks whose PC it is | link settle: opened lines |
| line / ball / hexagon, above the strings of the pencil and the glow pen (α0.5) | what the pen lays; the strings stay open and only those that do something for it rise; remembered per pen; the pen's lamp carries the shape, its name says it | shape check: controls lines, at eight screen sizes |
| a tap with a shape (α0.5) | lays it at the pen's size | shape check: placing lines |
| touch, drag out, go round, lift with a shape (α0.5) | the edge and the light follow the finger; nothing is laid before the lift; what he sees is what lands | shape check: placing lines (pixel hash before and after the lift); **his hands** for how it feels |
| a shape and everything else (α0.5) | its layer, undo, redo, the lock, the mesh on its edge, eraser, blend, shadow, zoom, the PC, saving, opening again | shape check: around and kept lines; link check: shape lines |
| a piece with shapes in an app from before α0.5 | it says the piece is from a newer version and never saves over it | shape check: older app line |
| a PC page from before α0.5 while shapes are drawn | the phone says the PC's page needs a reload | link check: older PC line |
| tap a flat tip (α0.6: disc, ring, hexagon, cat's eye) | the pen lays a flat shape of light, placed like the ball and the hexagon | `tools/shape_check.py`: flat lines |
| slide the rim string (α0.6, flat tips only) | how much of the light gathers at the edge | shape check: the rim line |
| "draw" (α0.6) | the halves part, the light falls to its seat, the chamber lights up; a touch meanwhile draws | `tools/chamber_check.py`: the way in |
| let a string go after a slide (α0.6) | it hums; the swash over it is laid again | chamber check: the string slid |
| open layers, save or the link (α0.6) | the drawing steps back beside the menu; closed, it comes forward; a line begun at once lands under the finger | chamber check: steps back |
| slide round the colour circle (α0.7) | the pen takes the colour as he slides; red at the very top | `tools/wheel_check.py`: the ring lines |
| slide pale / vivid, dark / light (α0.7) | how strong and how bright; the ring keeps them after | wheel check: the rod lines |
| tap the drop, or the drawing (α0.7) | back to drawing with that colour | wheel check: the way back |
| the circle, opened from the glow pen's core (α0.7) | the core takes the colour; the drop goes back to the strings; pale all the way up is the neon | wheel check: the core line |
| hold a colour while the circle is open (α0.7) | its ramp, the circle steps aside | wheel check: the ramp line |
| a stray tap with a small shape (α0.7) | nothing is laid; "drag out to size it" | wheel check: the speck lines |
| hold the glow pen, tap heat (α1.0) | the heat pen is in his hand: strings size, softness and climb, one line saying how; the chamber takes its colour | `tools/heat_check.py`: control lines, at eight screen sizes |
| a line with the heat pen (α1.0) | warmth: slower or over it again is hotter, white in the middle; through the spectrum, ember or one colour (α1.2) | heat check: colour lines for each kind |
| the heat pen held still (α1.0) | it climbs by itself to white and spreads, in finger mode and in pen mode | heat check: held lines; **his hands** for how fast it should |
| slide climb (α1.0) | how fast it heats; all the way down it does not climb | heat check: the climb line |
| tap another pen, then the glow pen's lamp (α1.0) | heat is still there; its name says so | heat check: the lamp lines |
| the colour chip beside heat's strings, or the light at the bottom while holding heat (α1.2) | heat's own circle | `tools/heat_check.py`: the circle lines |
| spectrum / ember, beside the ring (α1.2) | that heat, back to drawing | heat check: their lines |
| slide round the ring, or tap any colour, while holding heat (α1.2; until then it gave the glow pen back) | heat in that colour, the heat pen stays in hand, the other pens keep their colour | heat check: the ring and colour lines |
| the scoop while holding heat (α1.2) | heat in the colour he touched | heat check: the circle lines (same way in) |
| heat and everything else (α1.0) | undo, redo, layers, eraser, blend, shadow, the mesh catching it, zoom, saving, opening again, the PC | heat check: same, meets and kept lines; link check: heat lines |
| tap the frame at the top, choose a photo (α1.1) | the phone's own picker; the photo lies under the drawing, whole, a little over half as bright | `tools/photo_check.py`: the first lines; **his hands** for the real picker on the iPhone |
| one finger on the drawing while the photo's menu is open (α1.1) | moves the photo, draws nothing; a tap goes back to drawing | photo check: moving lines |
| two fingers there (α1.1) | size it and turn it round the spot between them; near straight is straight | photo check: pinch and twist lines; **his hands** for the feel |
| whole / fill / turn (α1.1) | all of it in / the piece covered / a quarter round; straight and in the middle again | photo check: their lines |
| slide how much it shows (α1.1) | from barely there to as it was taken | photo check: slide lines |
| hide / show in its menu, or hold the frame (α1.1) | the photo goes out and comes back | photo check: held lines |
| another (α1.1) | a new photo takes its place | photo check: other photos |
| take it away (α1.1) | gone, also after opening again | photo check: its lines |
| save, on the photo (α1.1; offered only with a photo in) | both together as he sees them; every other way of saving is his light alone | photo check: saving lines |
| the scoop over a photo (α1.1) | takes its colour | photo check: the scoop line |
| a file that is no photo; a phone with no room (α1.1) | it says so; the photo he had stays / he draws over it until he closes the app | photo check: their lines |
