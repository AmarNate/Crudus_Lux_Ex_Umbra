/* Contents
   1. the probe's db: the handshake helper, the two ways to connect, the test sizes (no relay, ever)
   2. small helpers: time on one clock, numbers, the toast, copy
   3. reading the path: which addresses the link actually runs between
   4. the PC: the code to scan, answering pings, the stream, drawing what the phone draws
   5. the phone: connecting, the pings, the stream, the pad, the report
   6. start: which side this page is */

/* ---------- 1. the probe's db ---------- */

const PROBE = {
  version: 'link probe 1 · α0.4 step one · 20 Dec 2026',
  /* the handshake helper: PeerJS's free public one (his ruling, 20 Dec). It introduces the two devices and sees only their
     network addresses and the handshake, never a line. Swappable for his own before the product. */
  server: { host: '0.peerjs.com', port: 443, secure: true, path: '/' },
  /* the two ways to connect. Neither has a relay (TURN): PeerJS would add its own relays by default, so the config is
     always given whole. host: only the addresses on his own network. stun: adds the router's outside address, still direct. */
  modes: {
    host: { iceServers: [] },
    stun: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }
  },
  connectMs: 12000 /* how long a way to connect gets before it counts as failed */,
  pings: 200 /* round trips measured, one after another */,
  pingGapMs: 30,
  streamMs: 10000 /* the stream: points sent like a line being drawn, faster than his pen (205 a second) */,
  streamHz: 240,
  padKeep: 600 /* the latest points of the pad kept for the touch → light numbers */
};

/* a relay would mean his lines pass through a server: refuse any config that carries one */
for (const m of Object.values(PROBE.modes)) {
  if (m.iceServers.some(s => [].concat(s.urls).some(u => /^turns?:/.test(u)))) throw new Error('a relay crept into the probe');
}

/* a local handshake helper for Claude's own test browser: ?server=localhost:9000 */
const params = new URLSearchParams(location.search);
if (params.get('server')) {
  const [h, p] = params.get('server').split(':');
  PROBE.server = { host: h, port: Number(p || 9000), secure: false, path: '/' };
}

/* ---------- 2. small helpers ---------- */

/* how long a try took, in plain words */
const took = v => (v < 1000 ? Math.round(v) + ' ms' : (v / 1000).toFixed(1) + ' s');

/* one clock on each device: milliseconds since 1970, to the fraction */
const now = () => performance.timeOrigin + performance.now();
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* the median, the 95th percentile, the smallest and the largest of a list of numbers */
function spread(list) {
  if (!list.length) return null;
  const s = [...list].sort((a, b) => a - b),
    at = q => s[Math.min(s.length - 1, Math.floor(q * s.length))];
  return { n: s.length, min: s[0], med: at(0.5), p95: at(0.95), max: s[s.length - 1] };
}
const ms = v => (v === null || v === undefined || Number.isNaN(v) ? '–' : v.toFixed(1) + ' ms');
const spreadText = d => (d ? `median ${ms(d.med)} · 95% under ${ms(d.p95)} · best ${ms(d.min)} · worst ${ms(d.max)} (${d.n})` : '–');

function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.style.opacity = 1;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => {
    t.style.opacity = 0;
  }, 1800);
}

/* copies the report; where the clipboard says no, the text is still there to press and hold */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('copied, paste it in the chat');
    return;
  } catch (e) {
    /* fall through */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    toast('copied, paste it in the chat');
  } catch (e2) {
    toast('press and hold the text to copy it');
  }
  ta.remove();
}

/* a peer on the handshake helper, with one way to connect; resolves once the helper has it */
function openPeer(id, mode) {
  return new Promise((res, rej) => {
    const opts = { ...PROBE.server, config: PROBE.modes[mode], debug: 1 };
    const peer = id ? new Peer(id, opts) : new Peer(opts);
    const t = setTimeout(() => rej(new Error('the handshake helper did not answer')), PROBE.connectMs);
    peer.on('open', () => {
      clearTimeout(t);
      res(peer);
    });
    peer.on('error', e => {
      clearTimeout(t);
      rej(e);
    });
  });
}

/* ---------- 3. reading the path ---------- */

/* what kind of address this is, in plain words */
function addrKind(a, type) {
  if (!a) return type === 'host' ? 'his own network, address kept private' : 'hidden';
  if (/\.local$/.test(a)) return 'a private name on the network (mDNS)';
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a)) return 'his own network';
  if (/^(fe80|fd|fc)/i.test(a)) return 'his own network (IPv6)';
  if (a.includes(':')) return 'IPv6 (public)';
  return "the router's outside address";
}

/* which pair of addresses the link runs between, read from the browser itself; a second, independent round trip time too */
async function readPath(pc) {
  const stats = await pc.getStats(),
    by = {};
  stats.forEach(s => {
    by[s.id] = s;
  });
  let pair = null;
  stats.forEach(s => {
    if (s.type === 'transport' && s.selectedCandidatePairId) pair = by[s.selectedCandidatePairId];
  });
  if (!pair)
    stats.forEach(s => {
      if (s.type === 'candidate-pair' && s.state === 'succeeded' && (s.nominated || s.selected)) pair = s;
    });
  if (!pair) return { found: false };
  const side = c =>
    c && {
      type: c.candidateType,
      protocol: c.protocol,
      address: c.address || c.ip || '',
      kind: addrKind(c.address || c.ip, c.candidateType),
      network: c.networkType || ''
    };
  const local = side(by[pair.localCandidateId]),
    remote = side(by[pair.remoteCandidateId]);
  const relay = [local, remote].some(c => c && c.type === 'relay');
  return { found: true, local, remote, relay, iceRtt: pair.currentRoundTripTime ? pair.currentRoundTripTime * 1000 : null };
}

function pathText(p) {
  if (!p || !p.found) return 'path: not read';
  const c = x => `${x.type} ${x.protocol}${x.address ? ' ' + x.address : ''} · ${x.kind}${x.network && x.network !== 'unknown' ? ' · ' + x.network : ''}`;
  return (
    `path: ${p.relay ? 'THROUGH A RELAY' : 'direct, device to device'}\n  this side: ${c(p.local)}\n  other side: ${c(p.remote)}` +
    `\n  the browser's own round trip: ${ms(p.iceRtt)}`
  );
}

/* ---------- 6. start: which side this page is ---------- */
function start() {
  const join = params.get('join'),
    touch = matchMedia('(pointer: coarse)').matches;
  document.body.className = join || touch ? 'phone' : 'pc';
  if (join || touch) startPhone(join);
  else startPC();
}
addEventListener('DOMContentLoaded', start);
