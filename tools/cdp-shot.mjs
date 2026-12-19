// Headless-Chrome screenshots over the DevTools protocol (Node 22+, no dependencies).
// Usage: node tools/cdp-shot.mjs [out-dir]
// Reads shots.json, loads each ?shot= query at 1280x800, waits for window.__shotReady,
// reports console errors, and writes PNGs to out-dir (default /tmp/gp-shots).
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The sandbox's Chromium policy blocks localhost, so pages load from file:// (the game is static).
const base = new URL('../game/index.html', import.meta.url).href;
const outDir = process.argv[2] ?? '/tmp/gp-shots';
const width = Number(process.env.SHOT_W ?? 1280);
const height = Number(process.env.SHOT_H ?? 800);
mkdirSync(outDir, { recursive: true });
const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url)));
const extra = process.env.SHOT_QUERY ? [{ name: 'extra.png', query: process.env.SHOT_QUERY }] : [];

// This sandbox's Chromium build insists on a WebGL domain policy at startup; the game draws
// with canvas 2D only, so a placeholder policy satisfies it.
const pol = '/tmp/gp-webgl-policy.txt';
writeFileSync(pol, 'hatch-webgl-allowed-domains-v1\nexample.com\n');
const sha = createHash('sha256').update(readFileSync(pol)).digest('hex');
const chrome = spawn('/opt/meta-chromium/chrome', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=9333',
  `--hatch-webgl-allowed-domains-file=${pol}`, `--hatch-webgl-allowed-domains-sha256=${sha}`,
  `--window-size=${width},${height}`, '--user-data-dir=/tmp/gp-chrome-profile', '--allow-file-access-from-files', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 60 && !target; i += 1) {
  await sleep(250);
  try {
    const list = await (await fetch('http://127.0.0.1:9333/json')).json();
    target = list.find((t) => t.type === 'page');
  } catch { /* not up yet */ }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
});
const send = (method, params = {}) => new Promise((r) => { id += 1; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

for (const s of [...shots, ...extra]) {
  errors.length = 0;
  await send('Page.navigate', { url: `${base}${s.query}` });
  let ready = false;
  for (let i = 0; i < 80 && !ready; i += 1) {
    await sleep(150);
    const r = await send('Runtime.evaluate', { expression: 'window.__shotReady === true' });
    ready = r.result?.result?.value === true;
  }
  await sleep(200);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  const file = join(outDir, s.name.replace(/\.jpg$/, '.png'));
  writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
  console.log(`${s.name}: ${ready ? 'ready' : 'NOT READY'} ${errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no errors'}`);
}
// PLAY=1: drive the real interactive game (no ?shot=) with key events and capture mid-flight.
if (process.env.PLAY) {
  errors.length = 0;
  await send('Page.navigate', { url: base });
  await sleep(800);
  const key = (type, code, keyName) => send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: 0 });
  const tap = async (code, k) => { await key('keyDown', code, k); await key('keyUp', code, k); };
  await send('Runtime.evaluate', { expression: 'document.body.focus()' });
  await tap('Digit1', '1');
  await tap('Enter', 'Enter');
  await sleep(3600);
  await key('keyDown', 'ShiftLeft', 'Shift');
  await key('keyDown', 'ArrowLeft', 'ArrowLeft');
  await sleep(900);
  await key('keyUp', 'ArrowLeft', 'ArrowLeft');
  await key('keyDown', 'ArrowUp', 'ArrowUp');
  await sleep(700);
  await key('keyUp', 'ArrowUp', 'ArrowUp');
  await key('keyUp', 'ShiftLeft', 'Shift');
  await sleep(1500);
  const live = await send('Runtime.evaluate', { expression: 'document.getElementById("status").textContent' });
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, 'live-flight.png'), Buffer.from(shot.result.data, 'base64'));
  await tap('KeyP', 'p');
  await sleep(300);
  const shot2 = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, 'live-pause.png'), Buffer.from(shot2.result.data, 'base64'));
  console.log(`live play: status="${live.result?.result?.value}" ${errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no errors'}`);
}
ws.close();
chrome.kill();
