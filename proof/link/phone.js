/* ---------- 5. the phone ----------
   Finds the PC: first only on his own network (host), then with the router's outside address (stun). Never a relay.
   Then measures: round trips, a stream like a line being drawn, and a pad he draws on that shows up on the PC. */

const PH = {
  base: '',
  peer: null,
  conn: null,
  attempts: [],
  pending: new Map(),
  pings: null,
  offset: 0,
  path: null,
  streamStats: null,
  cameraAsked: false,
  padOn: false,
  down: false,
  stroke: 0,
  last: null,
  ctx: null,
  dpr: 1
};

function say(step, line, sub) {
  $('pStep').textContent = 'the link probe · ' + step;
  $('pSay').innerHTML = line;
  $('pSub').textContent = sub || '';
}

/* the lamps along the bottom: [word, what it does] */
function phoneLamps(list) {
  const box = $('pLamps');
  box.innerHTML = '';
  for (const [word, fn] of list) {
    const b = document.createElement('button');
    b.className = 'lamp';
    b.textContent = word;
    b.onclick = fn;
    box.appendChild(b);
  }
}

function startPhone(join) {
  sizePad();
  addEventListener('resize', sizePad);
  $('pad').addEventListener('pointerdown', padDown);
  $('pad').addEventListener('pointermove', padMove);
  const lift = () => {
    PH.last = null;
    PH.down = false;
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
  if (join) {
    begin(join);
    return;
  }
  say('the phone', 'Type the code shown on the <b>PC</b>.');
  $('codeBox').style.display = 'flex';
  $('codeGo').onclick = () => {
    const code = $('codeIn')
      .value.toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    if (code.length !== 6) {
      toast('six letters');
      return;
    }
    $('codeIn').blur();
    $('codeBox').style.display = 'none';
    begin('culx' + code);
  };
}

/* tries the two ways in order and stops at the first that links */
async function begin(base) {
  PH.base = base;
  phoneLamps([]);
  for (const mode of Object.keys(PROBE.modes)) {
    say(
      'connecting',
      `Looking for the PC · way <b>${mode}</b>`,
      mode === 'host' ? 'Only on your own network. No relay.' : "With the router's outside address. Still direct, no relay."
    );
    const r = await tryMode(base, mode);
    PH.attempts.push(r);
    if (r.ok) {
      runTests();
      return;
    }
  }
  showFailed();
}

/* one way to connect: the handshake, then the direct link, within the time it gets */
async function tryMode(base, mode) {
  const t0 = now(),
    r = { mode, ok: false, camera: PH.cameraAsked };
  let peer;
  try {
    peer = await openPeer(null, mode);
  } catch (e) {
    return { ...r, ms: now() - t0, reason: 'handshake helper: ' + (e.type || e.message) };
  }
  const conn = peer.connect(base + mode[0], { reliable: true, serialization: 'json' });
  const out = await waitOpen(peer, conn);
  Object.assign(r, out, { ms: now() - t0 });
  if (r.ok) {
    PH.peer = peer;
    PH.conn = conn;
    r.path = await readPath(conn.peerConnection);
    PH.path = r.path;
    return r;
  }
  r.seen = await candidatesSeen(conn.peerConnection);
  peer.destroy();
  return r;
}

/* resolves when the link opens, or with the reason it did not */
function waitOpen(peer, conn) {
  return new Promise(res => {
    let done = false;
    const end = v => {
      if (!done) {
        done = true;
        clearTimeout(t);
        clearInterval(watch);
        res(v);
      }
    };
    const t = setTimeout(() => end({ ok: false, reason: `no direct link within ${PROBE.connectMs / 1000} s` }), PROBE.connectMs);
    const watch = setInterval(() => {
      const pc = conn.peerConnection;
      if (pc && pc.iceConnectionState === 'failed') end({ ok: false, reason: 'the direct link could not form (ICE failed)' });
    }, 200);
    conn.on('open', () => end({ ok: true }));
    conn.on('error', e => end({ ok: false, reason: e.type || e.message }));
    const why = e => (e.type === 'peer-unavailable' ? 'the PC page is not open with this code' : e.type || e.message);
    peer.on('error', e => end({ ok: false, reason: why(e) }));
  });
}

/* when a way fails: which addresses each side offered, so the reason can be found */
async function candidatesSeen(pc) {
  if (!pc) return null;
  const seen = { local: [], remote: [] };
  try {
    (await pc.getStats()).forEach(s => {
      if (s.type === 'local-candidate' || s.type === 'remote-candidate') {
        const a = s.address || s.ip || '';
        const line = `${s.candidateType} ${s.protocol}${a ? ' ' + a : ''} (${addrKind(a, s.candidateType)})`;
        seen[s.type === 'local-candidate' ? 'local' : 'remote'].push(line);
      }
    });
  } catch (e) {
    /* the connection is already gone */
  }
  return seen;
}

/* everything the PC sends back */
function onPhoneData(d) {
  if (d.k === 'pong') {
    const f = PH.pending.get(d.s);
    if (f) {
      PH.pending.delete(d.s);
      f(d);
    }
    return;
  }
  if (d.k === 'streamStats') {
    PH.streamStats = d.stats;
    if (PH.onStats) PH.onStats();
  }
}

/* the measuring, in order: round trips, the clock gap, the stream, then the pad */
async function runTests() {
  PH.conn.on('data', onPhoneData);
  PH.conn.on('close', () => say('the link', 'The link <b>closed</b>.', 'The PC page was closed, or the network dropped.'));
  const attempts = PH.attempts.map(a => ({ mode: a.mode, ok: a.ok, ms: a.ms, reason: a.reason || '' }));
  PH.conn.send({ k: 'hello', ua: navigator.userAgent, attempts });
  say(
    'measuring',
    `Linked · way <b>${PH.path && PH.path.relay ? 'RELAY' : 'direct'}</b>. Measuring the round trip…`,
    `${PROBE.pings} round trips, then a ${PROBE.streamMs / 1000} s stream. Keep the phone still.`
  );
  await measurePings();
  say('measuring', 'Streaming points like a line being drawn…', `${PROBE.streamHz} points a second for ${PROBE.streamMs / 1000} s.`);
  await measureStream();
  PH.path = await readPath(PH.conn.peerConnection);
  PH.conn.send({ k: 'report', report: phoneReport() });
  $('pReport').textContent = fullPhoneReport();
  openPad();
}

/* round trips one after another; the quickest one sets the gap between the two clocks */
async function measurePings() {
  const rtt = [];
  let best = null;
  for (let i = 0; i < PROBE.pings; i++) {
    const answer = new Promise(f => PH.pending.set(i, f));
    const t0 = now();
    PH.conn.send({ k: 'ping', s: i });
    const back = await Promise.race([answer, sleep(2000).then(() => null)]);
    PH.pending.delete(i);
    if (back) {
      const t1 = now(),
        r = t1 - t0;
      rtt.push(r);
      if (!best || r < best.r) best = { r, t0, t1, tp: back.tp };
    }
    await sleep(PROBE.pingGapMs);
  }
  PH.pings = spread(rtt);
  PH.lost = PROBE.pings - rtt.length;
  PH.offset = best ? best.tp - (best.t0 + best.t1) / 2 : 0;
  PH.conn.send({ k: 'sync', offset: PH.offset, pings: PH.pings });
}

/* the stream: points on a circle, sent at the pen's pace and faster, each carrying the phone's time */
function measureStream() {
  return new Promise(res => {
    let sent = 0;
    const t0 = now();
    const tick = setInterval(() => {
      const a = sent / 40;
      PH.conn.send({ k: 'pt', i: sent++, t: now(), x: 0.5 + 0.3 * Math.cos(a), y: 0.5 + 0.3 * Math.sin(a) });
      if (now() - t0 >= PROBE.streamMs) {
        clearInterval(tick);
        setTimeout(() => {
          PH.onStats = () => {
            PH.onStats = null;
            res();
          };
          PH.conn.send({ k: 'streamEnd', sent });
          setTimeout(() => {
            if (PH.onStats) {
              PH.onStats = null;
              res();
            }
          }, 3000);
        }, 300);
      }
    }, 1000 / PROBE.streamHz);
  });
}

/* ---------- 5b. the pad: he draws, the PC draws the same ---------- */

function sizePad() {
  const cv = $('pad');
  PH.dpr = devicePixelRatio || 1;
  cv.width = Math.round(innerWidth * PH.dpr);
  cv.height = Math.round(innerHeight * PH.dpr);
  PH.ctx = cv.getContext('2d');
}

function openPad() {
  PH.padOn = true;
  say('the pad', 'Now <b>draw</b>. The line shows up on the PC.', 'The PC shows how long each point takes from your touch to its light.');
  phoneLamps([
    ['the numbers', toggleNumbers],
    ['copy for Claude', () => copyText(fullPhoneReport())],
    ['clear', clearPad]
  ]);
}

function toggleNumbers() {
  const box = $('pOut');
  $('pReport').textContent = fullPhoneReport();
  box.style.display = box.style.display === 'block' ? 'none' : 'block';
}

function clearPad() {
  PH.ctx.clearRect(0, 0, PH.ctx.canvas.width, PH.ctx.canvas.height);
  if (PH.conn && PH.conn.open) PH.conn.send({ k: 'padClear' });
}

function padDown(e) {
  if (!PH.padOn || $('pOut').style.display === 'block') return;
  PH.stroke++;
  PH.last = null;
  PH.down = true;
  padMove(e);
}

/* every point the phone reports, each with the moment the screen felt it */
function padMove(e) {
  if (!PH.padOn || !PH.down) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  const g = PH.ctx;
  for (const ev of evs.length ? evs : [e]) {
    const x = ev.clientX / innerWidth,
      y = ev.clientY / innerHeight;
    if (PH.conn && PH.conn.open) PH.conn.send({ k: 'pad', s: PH.stroke, x, y, t: performance.timeOrigin + ev.timeStamp });
    const px = x * g.canvas.width,
      py = y * g.canvas.height;
    if (PH.last) {
      g.lineCap = 'round';
      g.strokeStyle = '#63b8be';
      g.lineWidth = 2.2 * PH.dpr;
      g.beginPath();
      g.moveTo(PH.last.x, PH.last.y);
      g.lineTo(px, py);
      g.stroke();
    }
    PH.last = { x: px, y: py };
  }
}

/* ---------- 5c. the report ---------- */

/* what the phone measured, sent to the PC for its report */
function phoneReport() {
  const out = [
    'phone side ' + pathText(PH.path),
    `round trip (phone → PC → phone), ${PROBE.pings} pings, ${PH.lost || 0} lost: ` + spreadText(PH.pings),
    `clock gap between the two devices: ${ms(PH.offset)} (taken from the quickest round trip)`
  ];
  return out.join('\n');
}

/* the phone's own copy: everything above, the tries, and what the PC measured of the stream */
function fullPhoneReport() {
  const out = [
    'Crudus Lux · link probe report (phone)',
    PROBE.version,
    'phone: ' + navigator.userAgent,
    `screen: ${screen.width}x${screen.height} · pixel ratio ${devicePixelRatio}`
  ];
  for (const a of PH.attempts) {
    out.push(`tried ${a.mode}${a.camera ? ' (camera allowed)' : ''}: ` + (a.ok ? 'linked in ' + took(a.ms) : 'failed · ' + a.reason));
    if (a.seen)
      out.push(
        '  this side offered: ' + (a.seen.local.join(' | ') || 'nothing'),
        '  the PC offered: ' + (a.seen.remote.join(' | ') || 'nothing')
      );
  }
  if (PH.conn) out.push(phoneReport());
  const st = PH.streamStats;
  if (st)
    out.push(
      `stream at ${Math.round(st.sent / (PROBE.streamMs / 1000))} a second: ${st.arrived} of ${st.sent} arrived · ` +
        `longest wait between two: ${ms(st.longestGap)}`,
      '  one way (phone → PC): ' + spreadText(st.oneWay)
    );
  return out.join('\n');
}

/* neither way linked: say so plainly, show what each side offered, offer the camera try */
function showFailed() {
  const noPC = PH.attempts.every(a => /not open with this code/.test(a.reason || ''));
  say(
    'no link',
    noPC ? 'No PC is showing <b>this code</b>.' : 'The phone could <b>not reach the PC directly</b>.',
    noPC
      ? 'Open the probe on the PC and scan its code again.'
      : 'Nothing was relayed, nothing passed through a server. Copy this for Claude.'
  );
  $('pReport').textContent = fullPhoneReport();
  $('pOut').style.display = 'block';
  const lamps = [['copy for Claude', () => copyText(fullPhoneReport())]];
  if (!noPC && !PH.cameraAsked && navigator.mediaDevices) lamps.unshift(['allow the camera, try again', cameraTry]);
  phoneLamps(lamps);
}

/* with the camera allowed, the phone shows its real address on the network instead of a private name (mDNS);
   the camera is switched off again at once, nothing is filmed */
async function cameraTry() {
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: true });
    st.getTracks().forEach(t => t.stop());
    PH.cameraAsked = true;
  } catch (e) {
    toast('the camera was not allowed');
    return;
  }
  $('pOut').style.display = 'none';
  begin(PH.base);
}
