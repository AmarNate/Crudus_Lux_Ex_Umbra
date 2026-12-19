# Functions · α0.2

One line per thing he presses, what it should do, and how it is proven. Every line runs in `tools/check.py` on every build; lines that only his phone can prove are marked **his hands**.

| What he presses | What it does | Proof |
| --- | --- | --- |
| opening the app | the home: the Core, the light half, the mesh, then the name and draw; a quiet loop while it waits | up on open; lit grows Core < light < mesh < rest; no white; the loop keeps its frames |
| draw | the home pulls back and the chamber is under the finger | the home is gone after the tap |
| a finger on the canvas | draws with the pen in use; every touch point is used, nothing rounded | the zigzag keeps light at every corner; no beads; no blob at the ends |
| lifting the finger while moving (taper above zero) | the tail thins out | the last width is under half of the first |
| a second finger or a palm while drawing | nothing | undo pressed mid-stroke changes nothing |
| tap a pen on the shelf | that pen is in use | one line per pen (pencil, glow, mesh, shadow, eraser) |
| hold a pen | its strings rise (glow 4, mesh 4 with catch, the rest 3) | strings counted; they stay open after the lift |
| slide a string | sets that value | opacity moves to the middle |
| tap the Core | the colours fan out: 8 of his inside, Instagram's 9 outside | 17 dots |
| tap a colour | the pen takes it, the fan closes | colour read back |
| hold a colour | its ramp, black → colour → white | 7 steps; the teal ramp is the measured one |
| tap a ramp step | the pen takes it | colour read back |
| tap the scoop (the drop above the Core), then touch the picture | the drop hangs over the finger showing the colour under it; lifting takes it, and the pen is ready | the colour read back equals the pixel under the finger |
| the glow pen, any size | neon: white tube, the colour in a thin edge, a tight glow, a faint halo | tube centre white, edge saturated, glow reach under one tube width at max size |
| the mesh marker | the spine where the finger went, strands sprouting, snapping onto lines on visible layers, stacking darker where they cross | gaps as bright as bare light; more than one depth of dark; strands end on a pencil line on another layer; a hidden layer is not snapped to; undo then redo draws the same web |
| the mesh's catch string | strand edges catch the light they lie across | band brighter with catch on |
| undo / redo | every stroke taken back and brought forward | pixel hash equal to the picture at that stroke |
| layers lamp | the layers fan in | rows, new layer, background |
| tap a row | that layer is drawn on | active layer read back |
| the eye on a row | hides / shows the layer | picture equals the picture without it, then with it |
| hold a row, then remove | the layer goes; undo brings it back with its strokes | pixel hash |
| new layer / new sketch layer | adds one; the sketch layer never goes into the piece but saves alone | saved piece and saved sketch read back |
| at the ceiling | "full at N" | text read |
| background swatches | black, the teal's dark step, none; changes after drawing | picture read back |
| save lamp | what / background / size | options visible |
| save to photos | the share sheet, or the picture to press and hold | **his hands** for the camera roll |
| the half moon | deep ↔ dusk | tone colour read back |
| the brightness seam | dims the screen, never the file | view brightness and saved pixels read back |
| the book | the guide, 8 pages | chips counted |
| the build page | the readout (fps, touch to light, touch points, layer ceiling, storage, last save) | text read; on-screen readout toggles |
| the feedback box | keeps what he types across a reload | text read back; copy is **his hands** |
| closing the app mid-piece | it reopens where he left it | pixel hash after reload; the home-screen app is **his hands** |
| the finger / pen switch (top right) | pen mode on / off, remembered; the word under it for a moment | mode read back, after a reload too |
| pen mode, a palm-size contact | nothing: no line, lamps stay on, menus stay open | ops unchanged; chrome opacity 1 |
| pen mode, a line begun by a hand (or reading as one on lift) | taken back | ops unchanged, no live line |
| pen mode, hold a pen | steady joins its strings, at 0 | 5 strings on the glow pen |
| steady above 0 | slow waves calmed, corners kept, trails ≤ ~3.6 mm, lands on pause | waves halved on his recorded line; zigzag gate; pause line |
| a tap on a lamp | picks the pen and names it above the Core | text read |
| pen mode, a press on a lamp that slides | a line, the pen unchanged | ops +1, tool unchanged |
| save → key colour | the piece on black, bare ground in the key; green / blue / magenta, one suggested | corner pixel is the key; lit pixels equal on black; ffmpeg key leaves no green haze (4:4:4 and 4:2:0) |
| feedback "done" | puts the keyboard away from above the box | focus leaves the box |
| pen mode on his phone | the palm, the waves at each steady value, the lag with the pen | **his hands** |
