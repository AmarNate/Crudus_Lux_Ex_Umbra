/* The scanner (α0.4): the phone reads the PC's code with its own camera, inside the app.
   On the iPhone the camera permission does a second job: with it allowed, the phone shows its real address on the
   network instead of a private name (mDNS), and that is what lets the two devices link directly (the link probe, 20 Dec 2026).
   Nothing is filmed or kept: frames are read for the code and dropped, and the camera goes off the moment it is found. */

import { loadScript } from './link.js';

/* the PC's name inside a scanned code: this app's address with #link=culx and six letters */
export function linkIdOf(text) {
  const m = /[#&?]link=(culx[a-z0-9]{6})\b/.exec(text || '');
  return m ? m[1] : null;
}

/* asks the camera once and lets it go at once: the direct link only needs the permission, not the picture */
export async function unlockDirect() {
  const st = await navigator.mediaDevices.getUserMedia({ video: true });
  st.getTracks().forEach(t => t.stop());
}

/* opens the scanner; resolves with the PC's name, or null when he cancels or the camera is not allowed */
export async function scanCode() {
  await loadScript('js/vendor/jsQR.js');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
  } catch (e) {
    return { id: null, why: 'the camera was not allowed' };
  }
  const box = document.createElement('div');
  box.className = 'scan';
  box.innerHTML = '<video playsinline muted autoplay></video><div class="aim"><i></i><i></i><i></i><i></i></div>' +
    '<div class="say">Point at the code on the PC</div><button class="go" data-hit="scan-cancel"><span>cancel</span></button>';
  document.body.appendChild(box);
  const video = box.querySelector('video');
  video.srcObject = stream;
  let id = null;
  try {
    video.play().catch(() => {
      /* plays once frames arrive */
    });
    id = await readUntilFound(video, box);
  } finally {
    stream.getTracks().forEach(t => t.stop());
    box.remove();
  }
  return { id, why: id ? '' : 'cancelled' };
}

/* reads the camera's frames, small, until one holds a link code or he cancels */
function readUntilFound(video, box) {
  return new Promise(res => {
    const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    let done = false;
    const end = v => {
      done = true;
      res(v);
    };
    box.querySelector('[data-hit="scan-cancel"]').addEventListener('click', () => end(null));
    /* the app put away mid-scan: the camera goes off */
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !done) end(null);
    }, { once: true });
    const look = () => {
      if (done) return;
      if (video.videoWidth) {
        const k = Math.min(1, 480 / video.videoWidth);
        cv.width = Math.round(video.videoWidth * k);
        cv.height = Math.round(video.videoHeight * k);
        g.drawImage(video, 0, 0, cv.width, cv.height);
        let hit = null;
        try {
          hit = window.jsQR(g.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
        } catch (e) {
          hit = null;
        }
        const id = hit && linkIdOf(hit.data);
        if (id) {
          end(id);
          return;
        }
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
}
