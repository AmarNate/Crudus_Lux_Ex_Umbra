# Crudus Lux <> Ex Umbra

A phone app for drawing with light, in the dark. Designed and directed by Nate (Nenad Trubarac); built by Claude. Nate didn't write a line of the code.

Where it stands: **α1.2** (1 Jan 2027): heat in colours (the whole spectrum, ember, or any one colour, with a wheel of its own). Before it: α1.1 (a photo to draw over); α1.0 (the heat pen: it lays warmth, and climbs from red to white by itself); α0.9 (the blend brush blends: wet paint instead of a blur); α0.8 (the pen draws straight: steady rebuilt, up from the start in pen mode); α0.7 (the colour circle); α0.6 (raw light, folded shadow: the whole look and motion rebuilt; flat shapes for bokeh); α0.5 (the shapes, a ball and a hexagon as tips of the light pens); α0.4.5 (the link settles); α0.4.4 (nothing drawn gets lost); α0.4.3 (the pen always lands); α0.4.2 (zoom, the lever, the blend brush); α0.4.1 (clean curves while drawing, the layer lock, pencil softness); α0.4: the link, the phone as a drawing tablet and the PC as the big screen (open the same address on the PC). Before it: α0.3 (the basin, the guide, REAL LUX), α0.2 (pen mode, key colour), α0.1.2 (the home), α0.1.1 (neon, the web, the scoop).

The app itself is `index.html` with `css/`, `js/`, `icons/` and `manifest.webmanifest`. Open it on the iPhone, then Share → Add to Home Screen for the home-screen app.

- `DESIGN.md`: the app's own rules, written from the boards he passed
- `boards/`: the boards (`boards.html?state=rest|finger|settings|colours|ramp|layers|save&r=home|chrome&tone=deep|dusk`) and the sheets he judged
- `icons/`: the app icon (A, the diamond) in every size the phone needs
- `tools/settled.md`: every correction he gave, and what proves it holds
- `tools/functions.md`: every function and how it is proven; `tools/check.py` runs them all (`tools/check_results.json` is the last run)
- `tools/keep_check.py`: keeping the piece: a full phone, a killed app, two tabs, a damaged piece
- `tools/chamber_check.py`: the chamber's light: the lamps, the way in, the menus, and that nothing of it runs under a line
- `tools/wheel_check.py`: the colour circle: every slide of it, on every size of screen
- `tools/blend_check.py`: the blend brush: the gradient, the edges it leaves alone, the colour it carries, and that old lines and every other pen are unchanged
- `tools/photo_check.py`: the photo he draws over: placing it, drawing on it, what is saved with and without it, keeping it, its menu at six screen sizes
- `tools/heat_check.py`: the heat pen: its colours, how it climbs, that every device lays the same heat, and its place in the glow pen's room
- `tools/shape_check.py`: the shapes: their light, placing them, and everything around them
- `tools/link_check.py`: the link's checks (a phone and a PC in two test browsers); `tools/link_settle.py`: the link when things go wrong (needs `npm i peer`); `proof/link/`: the link probe run on his own devices
- `CHANGELOG.md`

The plan lives in the doc "Crudus Lux <> Ex Umbra: plan and structure".
