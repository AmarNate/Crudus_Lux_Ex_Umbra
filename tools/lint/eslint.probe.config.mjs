// The code table for the link probe (proof/link/): the same rules as the app, for classic scripts that share one page.
import app from './eslint.config.mjs';
const shared = ['PROBE', 'params', 'now', '$', 'sleep', 'spread', 'ms', 'spreadText', 'took', 'toast', 'copyText', 'openPeer', 'addrKind',
  'readPath', 'pathText', 'startPC', 'startPhone', 'Peer', 'qrcode', 'PC', 'PH'];
const browser = ['URL', 'URLSearchParams', 'matchMedia', 'addEventListener', 'innerWidth', 'innerHeight', 'devicePixelRatio', 'screen',
  'setInterval', 'clearInterval'];
export default [{
  ...app[0],
  files: ['proof/link/*.js'],
  ignores: ['proof/link/peerjs.min.js', 'proof/link/qrcode.js'],
  languageOptions: { ...app[0].languageOptions, sourceType: 'script',
    globals: { ...app[0].languageOptions.globals, ...Object.fromEntries([...shared, ...browser].map(k => [k, 'writable'])) } },
  rules: { ...app[0].rules, 'no-redeclare': 'off', 'no-unused-vars': ['error', { vars: 'local', args: 'none', caughtErrors: 'none' }] }
}];
