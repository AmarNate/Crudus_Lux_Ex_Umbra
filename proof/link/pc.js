/* ---------- 4. the PC ----------
   Shows the code to scan, keeps one listener per way to connect, answers the phone's pings, measures the stream
   and draws what the phone draws, with how long each point took from the touch to the light. */

const PC = { base: '', code: '', peers: {}, sessions: [], view: null, ctx: null, queue: [], dpr: 1 };

/* six letters that can't be misread for each other (no 0/o, 1/l/i) */
function newCode() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  let c = '';
  for (let i = 0; i < 6; i++) c += abc[Math.floor(Math.random() * abc.length)];
  return c;
}

/* the link the phone's camera opens: this page, with the PC's code */
function joinUrl() {
  const u = new URL(location.href);
  u.search = '';
  u.searchParams.set('join', PC.base);
  if (params.get('server')) u.searchParams.set('server', params.get('server'));
  return u.toString();
}

/* the code to scan: dark squares on a lit teal plate (a camera needs dark on light; no white) */
function drawQR(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const cv = $('qr'),
    g = cv.getContext('2d'),
    n = qr.getModuleCount(),
    quiet = 4;
  const cell = Math.floor(cv.width / (n + quiet * 2)),
    off = Math.floor((cv.width - cell * n) / 2);
  g.fillStyle = '#b0d9dd';
  g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#03080a';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(off + c * cell, off + r * cell, cell, cell);
}

/* the frame where the phone's line shows up, sized to the screen's own pixels */
function sizeView() {
  const cv = $('view'),
    box = cv.getBoundingClientRect();
  PC.dpr = devicePixelRatio || 1;
  cv.width = Math.round(box.width * PC.dpr);
  cv.height = Math.round(box.height * PC.dpr);
  PC.ctx = cv.getContext('2d');
}

async function startPC() {
  PC.code = newCode();
  PC.base = 'culx' + PC.code;
  drawQR(joinUrl());
  $('code').textContent = PC.code.slice(0, 3) + ' ' + PC.code.slice(3);
  sizeView();
  addEventListener('resize', sizeView);
  $('pcCopy').onclick = () => copyText(pcReport());
  const lines = [];
  for (const mode of Object.keys(PROBE.modes)) {
    try {
      const peer = await openPeer(PC.base + mode[0], mode);
      peer.on('connection', c => takeConnection(c, mode));
      PC.peers[mode] = peer;
      lines.push(`<div class="line">listening · way <b>${mode}</b></div>`);
    } catch (e) {
      lines.push(`<div class="line bad">way <b>${mode}</b> could not reach the handshake helper (${e.type || e.message})</div>`);
    }
  }
  $('pcStatus').innerHTML = lines.join('') + '<div class="line">no relay is set up, so nothing can pass through a server</div>';
  requestAnimationFrame(paint);
}

/* a phone arrived on one of the two ways */
function takeConnection(conn, mode) {
  const s = {
    mode,
    conn,
    phone: '',
    attempts: [],
    path: null,
    offset: 0,
    pings: null,
    stream: { lat: [], arr: [] },
    streamStats: null,
    pad: { arrive: [], drawn: [], last: {} },
    report: null,
    closed: false
  };
  PC.sessions.push(s);
  conn.on('open', async () => {
    s.path = await readPathSoon(conn.peerConnection);
    render();
  });
  conn.on('data', d => onPcData(s, d));
  conn.on('close', () => {
    s.closed = true;
    render();
  });
}

/* the path is read once the link has settled on its pair */
async function readPathSoon(pc) {
  for (let i = 0; i < 6; i++) {
    const p = await readPath(pc);
    if (p.found) return p;
    await sleep(250);
  }
  return { found: false };
}

/* everything the phone sends */
function onPcData(s, d) {
  const t = now();
  if (d.k === 'ping') {
    s.conn.send({ k: 'pong', s: d.s, tp: now() });
    return;
  }
  if (d.k === 'hello') {
    s.phone = d.ua;
    s.attempts = d.attempts;
    render();
    return;
  }
  if (d.k === 'sync') {
    s.offset = d.offset;
    s.pings = d.pings;
    render();
    return;
  }
  if (d.k === 'pt') {
    s.stream.lat.push(t - (d.t + s.offset));
    s.stream.arr.push(t);
    return;
  }
  if (d.k === 'streamEnd') {
    endStream(s, d.sent);
    return;
  }
  if (d.k === 'pad') {
    s.pad.arrive.push(t - (d.t + s.offset));
    trim(s.pad.arrive);
    PC.queue.push({ s, d });
    return;
  }
  if (d.k === 'padClear') {
    clearView();
    return;
  }
  if (d.k === 'report') {
    s.report = d.report;
    readPathSoon(s.conn.peerConnection).then(p => {
      s.path = p;
      render();
    });
  }
}

function trim(list) {
  if (list.length > PROBE.padKeep) list.splice(0, list.length - PROBE.padKeep);
}

/* the stream is over: how many points came, how late, and the longest wait between two of them */
function endStream(s, sent) {
  const arr = s.stream.arr;
  let gap = 0;
  for (let i = 1; i < arr.length; i++) gap = Math.max(gap, arr[i] - arr[i - 1]);
  s.streamStats = { sent, arrived: arr.length, oneWay: spread(s.stream.lat), longestGap: gap };
  s.conn.send({ k: 'streamStats', stats: s.streamStats });
  render();
}

/* every frame: lay what arrived as light, and note how long from his touch to this frame */
function paint() {
  requestAnimationFrame(paint);
  if (!PC.queue.length || !PC.ctx) return;
  const g = PC.ctx,
    w = g.canvas.width,
    h = g.canvas.height,
    t = now();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const { s, d } of PC.queue) {
    const prev = s.pad.last[d.s],
      x = d.x * w,
      y = d.y * h;
    if (prev) {
      g.strokeStyle = 'rgba(99,184,190,.28)';
      g.lineWidth = 9 * PC.dpr;
      g.beginPath();
      g.moveTo(prev.x, prev.y);
      g.lineTo(x, y);
      g.stroke();
      g.strokeStyle = '#b0d9dd';
      g.lineWidth = 2.2 * PC.dpr;
      g.beginPath();
      g.moveTo(prev.x, prev.y);
      g.lineTo(x, y);
      g.stroke();
    }
    s.pad.last[d.s] = { x, y };
    s.pad.drawn.push(t - (d.t + s.offset));
    trim(s.pad.drawn);
  }
  PC.queue.length = 0;
  if (!paint.n || t - paint.n > 250) {
    paint.n = t;
    render();
  }
}

function clearView() {
  if (PC.ctx) PC.ctx.clearRect(0, 0, PC.ctx.canvas.width, PC.ctx.canvas.height);
}

/* the live words beside the frame */
function render() {
  const s = PC.sessions[PC.sessions.length - 1];
  if (!s) return;
  const p = s.path;
  const pathLine = !p ? '…' : !p.found ? 'not read yet' : p.relay ? '<b>through a relay</b>' : '<b>direct</b>, device to device';
  $('pcLive').innerHTML = [
    `<div class="line">phone ${s.closed ? 'gone' : 'linked'} · way <b>${s.mode}</b> · path ${pathLine}</div>`,
    s.pings ? `<div class="line">round trip: <b>${ms(s.pings.med)}</b> median, ${ms(s.pings.p95)} for 95%</div>` : '',
    s.streamStats
      ? `<div class="line">stream: ${s.streamStats.arrived} of ${s.streamStats.sent} points, ` +
        `one way <b>${ms(s.streamStats.oneWay && s.streamStats.oneWay.med)}</b></div>`
      : '',
    s.pad.drawn.length
      ? `<div class="line">touch → light on this screen: <b>${ms(spread(s.pad.drawn).med)}</b> median, ` +
        `${ms(spread(s.pad.drawn).p95)} for 95%</div>`
      : ''
  ].join('');
  $('pcOut').hidden = false;
  $('pcReport').textContent = pcReport();
}

/* the whole report, for him to paste in the chat */
function pcReport() {
  const out = [
    'Crudus Lux · link probe report',
    PROBE.version,
    'PC: ' + navigator.userAgent,
    `screen: ${screen.width}x${screen.height} · window ${innerWidth}x${innerHeight} · pixel ratio ${devicePixelRatio}`
  ];
  PC.sessions.forEach((s, i) => {
    out.push('', `— phone ${i + 1} · way ${s.mode}${s.closed ? ' · gone' : ''}`, 'phone: ' + (s.phone || '?'));
    (s.attempts || []).forEach(a => out.push(`  tried ${a.mode}: ${a.ok ? 'linked in ' + took(a.ms) : 'failed · ' + a.reason}`));
    out.push('PC side ' + pathText(s.path));
    if (s.report) out.push(s.report);
    if (s.streamStats) {
      const st = s.streamStats;
      out.push(
        `stream at ${Math.round(st.sent / (PROBE.streamMs / 1000))} a second: ${st.arrived} of ${st.sent} arrived · ` +
          `longest wait between two: ${ms(st.longestGap)}`,
        '  one way (phone → PC): ' + spreadText(st.oneWay)
      );
    }
    if (s.pad.arrive.length) {
      out.push(
        'pad (his finger or pen), the latest ' + s.pad.arrive.length + ' points:',
        '  touch → arrives on the PC: ' + spreadText(spread(s.pad.arrive)),
        "  touch → drawn in the PC's frame: " + spreadText(spread(s.pad.drawn)) + ' (the glass shows it up to one frame later)'
      );
    }
  });
  return out.join('\n');
}
