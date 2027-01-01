/* What each version brought (α0.4, his ruling of 20 Dec 2026: the version lives in the app, with what it brought and the
   versions before it). Newest first, in plain words; the full notes live in CHANGELOG.md. The build page reads this. */

export const PATCHES = [
  {
    v: 'α1.2', date: '1 Jan 2027', title: 'heat in colours',
    lines: [
      'The heat pen goes through the whole spectrum now: black, deep blue, violet, magenta, red, orange, yellow, white in the middle.',
      'It has a wheel of its own. Beside its strings, or from the light at the bottom: the spectrum on the left, ember on the right (the orange you had), and the ring gives heat in any one colour.',
      'Your own colours and Instagram\'s work for it too. Pick one and the heat pen stays in your hand.',
      'Heat keeps its own colour, apart from your other pens.',
      'It reads over anything: where it gets hot, the light under it gives way.',
      'Heat you drew before looks the way it did.'
    ]
  },
  {
    v: 'α1.1', date: '1 Jan 2027', title: 'a photo to draw over',
    lines: [
      'The small frame at the top, beside the book: tap it and choose a photo. It lies under your light while you draw.',
      'While its menu is open, drag the photo, pinch it, twist it into place. Whole shows all of it, fill covers the piece, turn goes a quarter round.',
      'Slide how much it shows, so your light reads over it. Hold the frame to put the photo out, and hold it again to bring it back.',
      'What you save is your light alone, as before. Want both? Save now has "on the photo", as bright as you see it.',
      'The scoop picks colours out of the photo too.',
      'It stays on this phone with your piece, and never goes to the PC. Undo never touches it.'
    ]
  },
  {
    v: 'α1.0', date: '31 Dec 2026', title: 'the heat pen',
    lines: [
      'A pen that lays warmth instead of a colour: black, red, orange, yellow, white in the middle, like a thermal camera.',
      'Hold the glow pen and tap heat, the last of its tips. The whole chamber turns to an ember while you hold it.',
      'A quick line is red. Slower is hotter, and so is going over it again. Hold still and it climbs to white by itself, spreading as it goes.',
      'Its string "climb" says how fast it heats. All the way down it stays red until you go over it.',
      'It warms what is already there and never covers it, so you can heat up lines from your other pens.',
      'Pick a colour and you have the glow pen back, in that colour. The lamp remembers heat until you do.'
    ]
  },
  {
    v: 'α0.9', date: '30 Dec 2026', title: 'the blend brush blends',
    lines: [
      'It was a blur: it fogged your outer edges and left a thin gradient. Now it is wet paint. Go along the line where two colours meet, and one pass leaves a gradient over most of the brush\'s width.',
      'Drag from one colour into the other and the colour comes along with your hand.',
      'Empty space is never mixed in, so the outer edges of what you drew stay as sharp as you drew them.',
      'A hairline gap between two colours closes when you blend over it. A gap you can see stays.',
      'Lines you blended before look the way they did.'
    ]
  },
  {
    v: 'α0.8', date: '30 Dec 2026', title: 'the pen draws straight',
    lines: [
      'The glass pulls a thin pen toward the lines it feels touch on: that was the wave on every slope. Steady is rebuilt to take it out: hills keep their shape, corners stay corners, small round strokes are left alone, and short lines come out calm too.',
      'When you lift the pen, the line settles once more, by a quarter of a millimetre at most.',
      'Steady starts all the way up in pen mode. Zero is still the raw line.',
      'The switch on the right says which one you are in: finger or pen.'
    ]
  },
  {
    v: 'α0.7', date: '30 Dec 2026', title: 'the colour circle',
    lines: [
      'Tap the light at the bottom and a circle of every colour opens over your dots. Slide round it: red is at the very top, and your pen takes the colour as you slide.',
      'Two slides beside it: pale to vivid, dark to light. The drop in the middle is your colour; tap it and draw.',
      'Two new dots: red red and crimson.',
      'The light now says "colours" under it, and the dots say you can hold them for darker and lighter.',
      'A stray tap with a shape no longer leaves a speck: it says to drag it out.'
    ]
  },
  {
    v: 'α0.6', date: '27 Dec 2026', title: 'raw light, folded shadow',
    lines: [
      'The lamps are real things now, made of Shadow and lit by the Core: a chisel, a glass tube, two drops, a web, a moon, a broken ring.',
      'Pick a pen and the light runs out of the Core and lights it. Pick a colour and it falls into the Core, then rolls out through the folds and changes everything it passes.',
      'The home: the light half fans out, the dark half unfolds as cloth in its mesh. "draw" parts them, and the light falls to its seat.',
      'Flat shapes for bokeh: disc, ring, hexagon, cat\'s eye, on the pencil and the glow pen. A new string, rim, says how much light gathers at the edge.',
      'A pen\'s room: no more boxes. The strings rise across the whole screen, and over them the pen lays a real swash of what it draws.',
      'Layers, save and the link: your drawing steps back beside the menu instead of lying under it.',
      'A line still puts everything out at once, and nothing moves while you draw or while you rest.'
    ]
  },
  {
    v: 'α0.5', date: '23 Dec 2026', title: 'the shapes',
    lines: [
      'The pencil and the glow pen get a tip: line, ball or hexagon. Hold the pen and pick it above the strings.',
      'Touch where a shape goes, drag out to size it, go round to turn it, lift to lay it. A tap lays it at the pen\'s size.',
      'The light lands where your finger is: the ball\'s lit side faces it, the hexagon\'s faces take the light one by one. 3D on 2D.',
      'Softness feathers a pencil shape from its edge inward, with no ring inside. On the glow pen it is how far the glow reaches.',
      'A shape can be as big as the piece, and behaves like a line everywhere: layers, undo, the lock, eraser, blend, zoom, the PC. The mesh catches its edge.',
      'The dab beside the strings is the shape itself, made by the pen.',
      'With the tip on line, every pen draws exactly as before.'
    ]
  },
  {
    v: 'α0.4.5', date: '23 Dec 2026', title: 'the link settles',
    lines: [
      'Your PC is remembered: the link lamp offers it by its six letters, one tap, no scan.',
      'Two phones on one PC no longer throw each other off. The newer one takes over; the older one says so and lets go.',
      'When the handshake helper blinks, a link that works stays. Only a new phone has to wait.',
      'The PC shows its code again as soon as no phone is there: after unlink at once, after a closed or locked phone in about 5 seconds.',
      'The PC\'s picture comes back by itself after sleep or a graphics reset.',
      'A PC link opened in a tab that already shows the app is picked up.',
      'The PC says where touch → light goes: how much in the phone, on the way, and in the PC.'
    ]
  },
  {
    v: 'α0.4.4', date: '23 Dec 2026', title: 'nothing drawn gets lost',
    lines: [
      'Sketching without a rest is kept too: your newest lines are saved every 5 seconds at the latest, in the gap between two lines. Before, nothing was saved until the hand rested.',
      'When the phone is full, or keeping is blocked, the drawing screen says so in two lines, and a tap takes you to save the picture. Before, it kept quiet.',
      'Open in two places at once: the lines from both are kept.',
      'A damaged piece opens with every line that can still be drawn. The original stays kept beside it, whole.',
      'The picture you save is always the one on the screen, also after an undo.',
      'Turning the phone mid-line ends the line where it was. In pen mode a resting hand no longer dims the light or moves a string.',
      'Opening somebody\'s link asks first whose PC it is, by its six letters.',
      'Small ones: every colour stays on the screen on narrow phones; no two layers with the same name; the only layer no longer offers "remove".'
    ]
  },
  {
    v: 'α0.4.3', date: '21 Dec 2026', title: 'the pen always lands',
    lines: [
      'Pen mode: a hand resting on the glass never stops the pen again. A palm that spreads, a hand edge sitting still, or a hand landing mid-line used to turn the next pen touches into a pinch or be ignored (from α0.4.2, the zoom). Whichever contact moves is the pen; a resting hand leaves no dot.',
      'The readout: frames a second now counts only while a line is down. It used to count the pauses between quick lines, so it read 4 to 15 while the phone drew at 60.'
    ]
  },
  {
    v: 'α0.4.2', date: '21 Dec 2026', title: 'zoom, the lever',
    lines: [
      'Zoom: pinch with two fingers, drag with two to move, up to 6×. A line keeps its size on screen, so zoomed in it lands finer in the piece. The zoom word at the top brings back the whole piece. The PC always shows the whole piece.',
      'The lever: pull the bar on the basin\'s crest down and the basin slides away; pull it up from the bottom edge to bring it back.'
    ]
  },
  {
    v: 'α0.4.1', date: '20 Dec 2026', title: 'clean curves, the lock',
    lines: [
      'Arches and circles stay round: the phone no longer pauses mid-line to save, and the menus vanish at once when a line starts.',
      'The lock: a layer stays in sight but no line lands on it, and the mesh never catches its lines.',
      'The layer you draw on says drawing here; a tap on a row picks it.',
      'The pencil gets softness.'
    ]
  },
  {
    v: 'α0.4', date: '20 Dec 2026', title: 'the link',
    lines: [
      'The phone as a drawing tablet, the PC as the big screen: open the app on the PC, scan its code from the link lamp.',
      'Lines go device to device, never through a server; the PC redraws every line with the same engine.',
      'Everything follows: lines as you draw them, undo and redo, layers, colours, pens, background.',
      'The phone shows the drawing or is a pad; held sideways, the PC turns the picture with you.',
      'Sideways has its own layout: the piece lies across the screen, the lamps on their own seats.',
      'The light pen: the glow pen gets a core colour. A dark core still gives off the pen\'s glow, like Instagram\'s.',
      'A dropped link comes back by itself; the phone keeps the whole piece, so no line is lost.',
      'This page: every version and what it brought.'
    ]
  },
  {
    v: 'α0.3', date: '20 Dec 2026', title: 'the basin, the guide, REAL LUX',
    lines: [
      'The lower screen gets used: undo, redo, layers and pen mode come down to the basin round the Core.',
      'The guide is a card per room with a tour of the real controls.',
      'REAL LUX: obsidian and one light. Satin lamps, smoked menus, black behind the drawing.'
    ]
  },
  {
    v: 'α0.2', date: '19 Dec 2026', title: 'pen mode',
    lines: [
      'Pen mode beside finger mode: a resting hand never draws.',
      'Steady calms the small waves a slow slanted line picks up; it starts at zero.',
      'Key colour in save: one flat colour a video editor can cut out.'
    ]
  },
  {
    v: 'α0.1.2', date: '7 Dec 2026', title: 'the home',
    lines: ['The Core lights in the dark, the diamond draws itself out of it, then "draw".']
  },
  {
    v: 'α0.1.1', date: '7 Dec 2026', title: 'neon, the web, the scoop',
    lines: ['The glow pen became neon.', 'The mesh became a web that snaps onto your lines.', 'The scoop picks a colour off the picture.']
  },
  {
    v: 'α0.1', date: '7 Dec 2026', title: 'the first light',
    lines: ['Five pens, his colours and Instagram\'s nine, layers, undo and redo, saving to photos, the piece kept on the phone.']
  }
];
