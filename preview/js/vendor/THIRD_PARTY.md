# Libraries the link loads (α0.4), only when the link is used

- `peerjs.min.js`: PeerJS 1.5.5, MIT licence (peerjs.com). The handshake and the data channel. Its default relays (TURN) are always replaced by the app's own config (`DB.link.ice`), which has none.
- `qrcode.js`: QR Code Generator for JavaScript 2.0.4, MIT licence, Kazuhiko Arase. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
- `jsQR.js`: jsQR 1.4.0, Apache-2.0 licence (github.com/cozmo/jsQR). Reads the PC's code from the camera's frames.
