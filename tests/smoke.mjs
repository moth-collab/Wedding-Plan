// Smoke test for OUR DAY. No dependencies: Node 22+ and a local Chrome or Edge.
//
//   node tests/smoke.mjs            all checks
//   node tests/smoke.mjs app rsvp   only some groups (app, wall, venue, rsvp, links, game, team, desk, screens)
//   node tests/smoke.mjs app --w=360 only one width (360, 390, 1280), so parts can run side by side
//
// What it checks:
//   1. every inline <script> of index.html, rsvp/, moth-mon/, game/, team/, checkin/, welcome/, cam/ parses,
//      and what the chats show of a link (date, place, picture) matches rsvp/config.js
//   2. each page loads in a headless browser at phone (360, 390) and desktop (1280) width
//      - the app: login screen, then demo mode, then every route; the wishes screen, where nothing may cover the couple's faces
//      - the invitation, the short links that lead to it, the quiz game (intro, countdown, projector board), the team sheet
//      and reports JS exceptions, console errors, failed same-site files and sideways scroll.
//
// Safety: requests to Supabase and Apps Script are blocked, so nothing can reach the real
// database or the Google Sheet. The app runs in demo mode, which never saves.
// Exit code 1 when something fails.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ONLY = process.argv.slice(2).filter(a => !a.startsWith('-'));
const want = g => !ONLY.length || ONLY.includes(g);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const VIEWPORTS = [
  { name: '360', width: 360, height: 780, mobile: true },
  { name: '390', width: 390, height: 844, mobile: true },
  { name: '1280', width: 1280, height: 800, mobile: false },
].filter(v => !process.argv.some(a => a.startsWith('--w=')) || process.argv.includes('--w=' + v.name));
const APP_ROUTES = ['home', 'tasks', 'budget', 'gifts', 'ideas', 'pool', 'guests', 'seating', 'gsum', 'checkin',
  'vendors', 'invite', 'wishes', 'game', 'film', 'calendar', 'options', 'day', 'wall', 'live', 'mosaic', 'help'];
// Never let the test talk to the real backend or the sheet.
const BLOCK = ['*supabase.co*', '*supabase.in*', '*script.google.com*', '*script.googleusercontent.com*'];
// Console noise that is not a bug in our pages.
const IGNORE = [/ERR_BLOCKED_BY_CLIENT/, /navigator\.vibrate/, /youtube|ytimg|doubleclick|googlevideo/i,
  /Failed to load resource: net::ERR_(INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|CONNECTION)/];

const results = [];
const fail = (where, what) => results.push({ ok: false, where, what });
const pass = where => results.push({ ok: true, where });

// ---------- 1. syntax ----------
function syntax() {
  for (const f of ['index.html', 'rsvp/index.html', 'game/index.html', 'team/index.html', 'checkin/index.html', 'welcome/index.html', 'cam/index.html', 'moth-mon/index.html', 'moth-mon/en/index.html']) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    const html = fs.readFileSync(p, 'utf8');
    const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
    let m, i = 0, bad = 0;
    while ((m = re.exec(html))) {
      const attrs = m[1] || '';
      if (/\ssrc=/.test(attrs) || /type=["']?(module|application\/(ld\+)?json|text\/template)/i.test(attrs)) continue;
      i++;
      try { new vm.Script(m[2], { filename: `${f} <script #${i}>` }); }
      catch (e) { bad++; fail(`syntax ${f}`, `script #${i}: ${e.message}`); }
    }
    if (!bad) pass(`syntax ${f} (${i} scripts)`);
  }
}

// Chat apps don't run scripts, so the date and place a link shows are written out in moth-mon/. Every page's preview picture has to exist.
function linkPreviews() {
  const win = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'rsvp/config.js'), 'utf8'))(win);
  const c = win.RSVP_CONFIG, d = new Date(c.weddingDate + 'T00:00:00Z'), day = (loc, o) => new Intl.DateTimeFormat(loc, { timeZone: 'UTC', ...o }).format(d);
  const long = { day: 'numeric', month: 'long', year: 'numeric' }, year = o => +c.weddingDate.slice(0, 4) + o;
  const words = {
    'moth-mon/index.html': [day('th-TH', { weekday: 'long' }), day('th-TH', { day: 'numeric' }) + ' ' + day('th-TH', { month: 'long' }) + ' ' + year(543), c.venue.name, c.venue.sub, c.en.nameA, c.en.nameB],
    'moth-mon/en/index.html': [day('en-GB', { weekday: 'long' }), day('en-GB', long), c.venue.name, c.en.nameA, c.en.nameB],
    'rsvp/index.html': [day('en-GB', { weekday: 'long' }), day('en-GB', long), c.venue.name, c.en.nameA, c.en.nameB],
  };
  let bad = 0; const no = (f, w) => { bad++; fail('link preview ' + f, w); };
  for (const f of ['index.html', 'rsvp/index.html', 'game/index.html', 'team/index.html', 'checkin/index.html', 'welcome/index.html', 'cam/index.html', 'moth-mon/index.html', 'moth-mon/en/index.html']) {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8'), tag = p => ((html.match(new RegExp('<meta property="og:' + p + '" content="([^"]*)"')) || [])[1] || '').replace(/&amp;/g, '&').replace(/\u00a0/g, ' ');
    const text = tag('title') + ' ' + tag('description'), img = tag('image').split('/Wedding-Plan/')[1];
    if (!tag('title') || !tag('description')) no(f, 'no title or description for the chat');
    if (!img || !fs.existsSync(path.join(ROOT, img))) no(f, 'the preview picture is missing: ' + (img || 'none'));
    const gone = (words[f] || []).filter(w => !text.includes(w)); if (gone.length) no(f, 'does not say what config.js says: ' + gone.join(', '));
  }
  if (!bad) pass('link previews match config.js');
}

// rsvp/wedding.ics is what "add to calendar" opens on an iPhone. It is a plain file, so it must be kept in step with rsvp/config.js.
function calendarFile() {
  const win = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'rsvp/config.js'), 'utf8'))(win);
  const c = win.RSVP_CONFIG, ics = fs.readFileSync(path.join(ROOT, 'rsvp/wedding.ics'), 'utf8'), get = k => (ics.match(new RegExp('^' + k + ':(\\S+)', 'm')) || [])[1];
  const utc = hm => { const [h, m] = hm.split(':').map(Number); return new Date(Date.parse(c.weddingDate + 'T00:00:00Z') + ((h - 7) * 60 + m) * 6e4).toISOString().replace(/[-:]|\.\d{3}/g, ''); };
  const want = [utc(c.schedule[0].time), utc(c.endTime)], got = [get('DTSTART'), get('DTEND')];
  if (want.join() !== got.join()) fail('wedding.ics', `says ${got.join(' to ')}, but config.js means ${want.join(' to ')}`);
  else pass('wedding.ics matches config.js');
}

// ---------- static server ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
function serve() {
  const srv = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(ROOT, '.' + rel);
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); return res.end('not found');
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// ---------- browser over the DevTools protocol ----------
function findBrowser() {
  const c = [process.env.BROWSER,
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return c.find(p => p && fs.existsSync(p));
}
async function launch() {
  const exe = findBrowser();
  if (!exe) throw new Error('No Chrome or Edge found. Set BROWSER=/path/to/chrome');
  // now and then a new browser hangs while it starts (seen on Windows when several start together): give it 12 s, then try a fresh one
  for (let go = 1; go <= 3; go++) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ourday-smoke-'));
    const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run',
      '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
    const close = async () => { try { proc.kill(); } catch {} await sleep(500); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch {} };
    const portFile = path.join(dir, 'DevToolsActivePort');
    let port = ''; for (let i = 0; i < 120 && !port; i++) { await sleep(100); try { port = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim(); } catch {} }
    if (port) return { port, close, exe };
    await close();
  }
  throw new Error('Browser did not start: ' + exe);
}
async function openPage(port) {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = new Map(); const subs = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && wait.has(m.id)) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.j(new Error(m.error.message)) : w.r(m.result); }
    else if (m.method) subs.forEach(f => f(m.method, m.params));
  };
  const send = (method, params = {}) => new Promise((r, j) => { const i = ++id; wait.set(i, { r, j }); ws.send(JSON.stringify({ id: i, method, params })); });
  const on = f => subs.push(f);
  const evaluate = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const close = async () => { try { await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`); } catch {} try { ws.close(); } catch {} };
  return { send, on, evaluate, close };
}

// One tab per page group and viewport. Collects problems between marks.
async function session(port, base, vp) {
  const pg = await openPage(port);
  let errs = [];
  const origin = new URL(base).origin;
  pg.on((m, p) => {
    if (m === 'Runtime.exceptionThrown') errs.push('JS error: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text).split('\n')[0]);
    else if (m === 'Runtime.consoleAPICalled' && p.type === 'warning' && /^venue3d (people|shaders):/.test(p.args[0]?.value)) errs.push('3D venue: ' + p.args.map(a => a.value ?? a.description ?? '').join(' ').split('\n')[0]);   // it copes (simple dolls stand in), but it should not have to
    else if (m === 'Runtime.consoleAPICalled' && p.type === 'error') errs.push('console.error: ' + p.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 200));
    else if (m === 'Log.entryAdded' && p.entry.level === 'error' && !(p.entry.url || '').startsWith(origin)) errs.push('log: ' + p.entry.text.slice(0, 200));
    else if (m === 'Network.responseReceived' && p.response.url.startsWith(origin) && p.response.status >= 400) errs.push(`missing file ${p.response.status}: ${p.response.url.slice(origin.length)}`);
  });
  await pg.send('Runtime.enable'); await pg.send('Log.enable'); await pg.send('Page.enable'); await pg.send('Network.enable');
  await pg.send('Network.setBlockedURLs', { urls: BLOCK });
  await pg.send('Network.setCacheDisabled', { cacheDisabled: true });
  await pg.send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile });
  if (vp.mobile) await pg.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const goto = async url => {
    const loaded = new Promise(r => { const f = m => { if (m === 'Page.loadEventFired') r(); }; pg.on(f); });
    await pg.send('Page.navigate', { url });
    await Promise.race([loaded, sleep(15000)]);
    await sleep(900);
  };
  // Sideways scroll: report the page width and the elements that stick out (outside scroll boxes).
  const overflow = () => pg.evaluate(`(() => {
    const W = document.documentElement.clientWidth;
    const sw = Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0);
    if (sw <= W + 1) return null;
    const clipped = el => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o !== 'visible') return true; } return false; };
    const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].slice(0, 3).join('.') : '');
    const out = [];
    for (const el of document.body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > W + 1 && !clipped(el) && getComputedStyle(el).position !== 'fixed') out.push(name(el) + ' (right ' + Math.round(r.right) + ')');
      if (out.length > 3) break;
    }
    return 'page is ' + sw + 'px wide on a ' + W + 'px screen' + (out.length ? ': ' + out.join(', ') : '');
  })()`);
  const check = async where => {
    await sleep(150);
    // something gliding past the edge for a moment (a row on the projector board) is not sideways scroll: it has to be there a second time
    let ov = null; try { ov = await overflow(); if (ov) { await sleep(1200); ov = await overflow(); } } catch (e) { errs.push('check failed: ' + e.message); }
    const list = [...new Set(errs.filter(e => !IGNORE.some(r => r.test(e)))), ...(ov ? ['sideways scroll: ' + ov] : [])];
    errs = [];
    if (list.length) list.forEach(w => fail(`${where} @${vp.name}`, w)); else pass(`${where} @${vp.name}`);
  };
  return { ...pg, goto, check, clear: () => { errs = []; } };
}

// ---------- 2. pages ----------
// the manual (#help, words in guide.js): every button it names is in the pages, every row leads to a page, and it can be searched
async function manual(s) {
  const src = ['index.html', 'cam/index.html', 'rsvp/index.html', 'checkin/index.html', 'mosaic.js'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const g = fs.readFileSync(path.join(ROOT, 'guide.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const gone = [...new Set([...g.matchAll(/“((?:[^“”]|“[^”]*”)+)”/g)].map(m => m[1]))].filter(n => !src.includes(n));
  if (gone.length) fail('app manual', 'guide.js names buttons that are not in the pages: ' + gone.join(', '));
  await s.evaluate(`location.hash = '#seating'`); await sleep(400);
  await s.evaluate(`location.hash = '#help'`);
  for (let i = 0; i < 30 && !(await s.evaluate(`!!document.querySelector('.hp-parts')`)); i++) await sleep(100);
  if ((await s.evaluate(`(document.querySelector('.hp-here h2') || {}).textContent || ''`)) !== 'ผังโต๊ะ') fail('app manual', 'coming from #seating, the part about it is not on top');
  const bad = await s.evaluate(`[...new Set([...document.querySelectorAll('main .card a[href^="#"]')].map(a => a.getAttribute('href').slice(1)))].join()`);
  const lost = bad.split(',').filter(r => !APP_ROUTES.includes(r)); if (!bad || lost.length) fail('app manual', 'rows lead nowhere: ' + lost.join(', '));
  await s.evaluate(`document.querySelectorAll('.hp-part, .hp-st details').forEach(d => { d.open = true; })`); await sleep(200);
  await s.check('app manual, all open');
  await s.evaluate(`(() => { const i = document.querySelector('#helpq'); i.value = 'qr'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(400);
  if (!(await s.evaluate(`document.querySelectorAll('.hp-dl mark').length > 2 && !document.querySelector('.hp-parts')`))) fail('app manual', 'the search found nothing for QR');
  await s.check('app manual search');
}
async function app(s, base) {
  await s.goto(base + '/index.html');
  await s.check('app login');
  const started = await s.evaluate(`(() => { const b = document.querySelector('[data-act="startDemo"]'); if (!b) return false; b.click(); return true; })()`);
  if (!started) return fail('app demo', 'no "ลองดูโหมดตัวอย่าง" button on the login screen');
  await sleep(900);
  for (const r of APP_ROUTES) {
    await s.evaluate(`location.hash = '#${r}'`);
    await sleep(r === 'wall' || r === 'vendors' ? 1200 : 450);
    const h = await s.evaluate(`(document.querySelector('#main h1, #main h2') || {}).textContent || ''`);
    if (r !== 'wall' && !h.trim()) fail(`app #${r}`, 'nothing rendered (no heading)');
    await s.check(`app #${r}`);
  }
  await manual(s);
  // a few views behind buttons
  await s.evaluate(`location.hash = '#budget'`); await sleep(400);
  await s.evaluate(`document.querySelector('[data-act="budgetStart"]')?.click()`); await sleep(400);
  if (!(await s.evaluate(`document.querySelectorAll('.bs-list li').length === 13 && !document.getElementById('bsSave').disabled`))) fail('app budget starter', 'did not open with 13 categories');
  await s.check('app budget starter');
  await s.evaluate(`document.getElementById('bsSave')?.click()`); await sleep(500);
  await s.check('app budget starter saved');
  // the link as the chat shows it, in both languages, and the couple's own photos on the card
  await s.evaluate(`location.hash = '#invite'`); await sleep(700);
  const lk = () => s.evaluate(`(e => e && [e.querySelector('img')?.naturalWidth > 0, e.querySelector('b').textContent.trim().length > 5, /moth-mon\\/(en\\/)?\\?[a-z0-9]{8,}$/.test(e.querySelector('.lkc-u').textContent), e.lang].join())(document.querySelector('.lkc'))`);
  const th = await lk(); await s.evaluate(`document.querySelector('[data-id="linkLang:en"]')?.click()`); await sleep(600); const en = await lk();
  if (th !== 'true,true,true,th' || en !== 'true,true,true,en') fail('app link preview', `the link does not look like it does in a chat (${th} / ${en})`);
  if (!(await s.evaluate(`document.querySelectorAll('#cardPhotos img').length > 0 && !!document.querySelector('#cardPhotos [data-act="cpAdd"]')`))) fail('app card photos', 'the photos of the card are not listed');
  await s.check('app link preview and card photos');
  // the small invitation card opens the real one in a phone, from its envelope, and leaves nothing behind
  await s.evaluate(`document.querySelector('.mini')?.click()`);
  // the card's own loader may take up to 6 s before it shows the envelope, so a busy computer gets longer than that
  for (let i = 0; i < 90 && !(await s.evaluate(`!!document.querySelector('.peek.on iframe')?.contentDocument?.querySelector('#env.in')`)); i++) await sleep(150);
  if (!(await s.evaluate(`!!document.querySelector('.peek.on iframe')?.contentDocument?.querySelector('#env.in')`))) fail('app card preview', 'the invitation did not open in the phone');
  await s.check('app card preview');
  await s.evaluate(`document.querySelector('#modal-root [data-close]')?.click()`); await sleep(500);
  if (await s.evaluate(`document.querySelectorAll('iframe, .pg-clip, .modal-bye').length + document.querySelectorAll('main').length !== 1`)) fail('app card preview', 'something was left on the page');
  // drafts for the empty parts of the card: they fill the empty answers and nothing is saved until the couple saves
  await s.evaluate(`document.querySelector('[data-act="invEdit"][data-id="faq"]')?.click()`); await sleep(500);
  const empty = `[...document.querySelectorAll('.le-row [data-k="a"]')].filter(e => !e.value.trim()).length`;
  const e0 = await s.evaluate(empty); await s.evaluate(`document.querySelector('[data-draft]')?.click()`); await sleep(300);
  if (!(e0 > 0) || (await s.evaluate(empty)) !== 0) fail('app card drafts', 'the drafts did not fill the unanswered questions');
  await s.check('app card drafts');
  await s.evaluate(`document.querySelector('#modal-root [data-close]')?.click()`); await sleep(300);
  await seating(s);
  // a form for something new has nothing to delete; the same form for something that exists does
  for (const [r, act] of [['tasks', 'newTask'], ['budget', 'newExpense'], ['guests', 'newGuest'], ['pool', 'newProspect'], ['vendors', 'newVendor'], ['gifts', 'newGift'], ['ideas', 'newIdea'], ['calendar', 'newEvent'], ['day', 'newWday'], ['game', 'newQ']]) {
    await s.evaluate(`location.hash = '#${r}'`); await sleep(r === 'vendors' ? 700 : 350);
    if (!(await s.evaluate(`(() => { const b = document.querySelector('main [data-act="${act}"]'); if (b) b.click(); return !!b; })()`))) { fail(`app ${act}`, 'no button for it on #' + r); continue; }
    await sleep(300);
    if (!(await s.evaluate(`!!document.querySelector('.modal form') && !document.querySelector('.modal [data-del]')`))) fail(`app ${act}`, 'the form did not open, or it offers to delete something that does not exist yet');
    if (act === 'newGuest') await s.check('app add-guest form');
    await s.evaluate(`document.querySelector('#modal-root [data-close]')?.click()`); await sleep(150);
  }
  await s.evaluate(`location.hash = '#guests'`); await sleep(400);
  await s.evaluate(`document.querySelector('main [data-act="editGuest"]')?.click()`); await sleep(400);
  if (!(await s.evaluate(`!!document.querySelector('.modal [data-del]')`))) fail('app edit guest', 'no delete button on an existing guest');
  await s.check('app edit guest');
  await s.evaluate(`document.querySelector('#modal-root [data-close]')?.click()`);
}

// The wishes screen with its made-up wishes: the couple's moving picture always shows both faces with nothing over them, and no wish is cut.
// The faces are boxes in the picture's own 508 × 336 pixels. On a computer it is tried in three shapes of screen.
async function wall(s, base) {
  await s.goto(base + '/index.html');
  await s.evaluate(`document.querySelector('[data-act="startDemo"]')?.click()`); await sleep(800);
  await s.evaluate(`location.hash = '#wishes'`); await sleep(500);
  await s.evaluate(`document.querySelector('[data-act="wallPreview"]')?.click()`); await sleep(900);
  const [w0, h0] = await s.evaluate('[innerWidth, innerHeight]'), wide = w0 > 760, n = 6;
  for (const [w, h] of wide ? [[1024, 768], [1280, 800], [1440, 810]] : [[0, 0]]) {
    if (w) await s.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    for (let i = 0; i < n; i++) {
      await s.evaluate(`document.querySelector('[data-act="wallStep"][data-id="1"]')?.click()`); await sleep(1050);   // the picture fades in 0.8 s
      const bad = await s.evaluate(`(() => {
        const f = document.querySelector('#wallFeat .wf:not(.bye)'), big = document.querySelector('.wb-pic'); if (!f || !big) return 'no wish on the screen';
        const seen = [big, f.querySelector('.wf-chibi img')].filter(e => e && e.offsetWidth && +getComputedStyle(e).opacity > .5 && e.naturalWidth); if (seen.length !== 1) return seen.length + ' pictures of the couple instead of one';
        const b = seen[0].getBoundingClientRect(), k = Math.max(b.width / 508, b.height / 336), x = b.left + (b.width - 508 * k) / 2, y = b.top + (b.height - 336 * k) * (seen[0] === big ? .3 : .5), box = e => e.getBoundingClientRect(), out = [];
        for (const [who, l, t, r, u] of [['bride', 100, 87, 205, 175], ['groom', 321, 74, 425, 141]]) {
          if (x + l * k < 0 || y + t * k < 0 || x + r * k > innerWidth) out.push(who + ' is off the screen');
          for (const e of document.querySelectorAll('.wall-side, .wf-txt, .wf-ph, .wall-tools .btn, .wall-demo')) { const c = box(e); if (Math.min(x + r * k, c.right) - Math.max(x + l * k, c.left) > 3 && Math.min(y + u * k, c.bottom) - Math.max(y + t * k, c.top) > 3) out.push(e.className.split(' ')[0] + ' covers the ' + who); } }
        if (${wide}) for (const e of f.children) { const c = box(e); if (e.offsetHeight && (c.top < 0 || c.bottom > innerHeight)) out.push(e.className + ' sticks out'); }
        return out.join(', ') })()`);
      if (bad) fail(`app wishes screen ${w ? w + '×' + h : 'phone'} wish ${i + 1}`, bad);
    }
  }
  await s.check('app wishes screen');
  if (wide) await s.send('Emulation.setDeviceMetricsOverride', { width: w0, height: h0, deviceScaleFactor: 1, mobile: false });
}

// The seating chart in demo mode (table 5 starts empty, table 1 starts full): tap, drag, too many, undo, move a table.
async function seating(s) {
  await s.evaluate(`location.hash = '#seating'`); await sleep(600);
  const at = n => s.evaluate(`(document.querySelector('.stb[data-id="${n}"] .c') || {}).textContent || ''`), left = () => s.evaluate(`+(document.querySelector('.str-u h2 b') || { textContent: -1 }).textContent`);
  const tap = sel => s.evaluate(`(() => { const e = document.querySelector('${sel}'); if (e) e.click(); return !!e; })()`), mid = sel => s.evaluate(`(r => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector('${sel}').getBoundingClientRect())`);
  const mouse = (type, x, y) => s.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  const drag = async (a, b) => { const [x, y] = await mid(a); await mouse('mousePressed', x, y); for (let i = 1; i < 4; i++) await mouse('mouseMoved', x, y - i * 6); await sleep(500); const [tx, ty] = await mid(b); for (let i = 1; i <= 5; i++) { await mouse('mouseMoved', x + (tx - x) * i / 5, y + (ty - y) * i / 5); await sleep(16); } await mouse('mouseReleased', tx, ty); await sleep(500); };
  const all = await left(); if (!(all > 0) || (await at(5)) !== '0/10') return fail('app seating', 'the sample room is not there');
  await tap('.str-u .sch[data-id]:nth-of-type(1)'); await sleep(200); await tap('.str-u .sch[data-id]:nth-of-type(2)'); await sleep(500);
  await tap('.stb[data-id="5"]'); await sleep(700);
  const now = await left(), n5 = parseInt(await at(5), 10);
  if (!(n5 > 0) || all - now !== n5) fail('app seating', `two names were tapped onto table 5: ${all} waiting became ${now}, the table says ${await at(5)}`);
  await drag('.str-u .sch[data-id]', '.stb[data-id="1"]');
  if (!/เกิน/.test(await at(1)) || !(await s.evaluate(`!!document.querySelector('.sg-over') && !!document.querySelector('.toast.warn')`))) fail('app seating', 'dragging one more name onto a full table gave no warning: ' + await at(1));
  await s.check('app seating over-full');
  await tap('.toast.undo button'); await sleep(400);
  if (!/เต็ม/.test(await at(1)) || (await left()) !== now) fail('app seating', 'undo did not take the name off the full table');
  await tap('[data-act="seatArr"]'); await sleep(500);
  const pos = n => s.evaluate(`(e => e.style.left + e.style.top)(document.querySelector('.stb[data-id="${n}"]'))`), p5 = await pos(5), p6 = await pos(6);
  await drag('.stb[data-id="5"]', '.stb[data-id="6"]');
  if ((await pos(5)) !== p6 || (await pos(6)) !== p5) fail('app seating', 'dropping table 5 on table 6 did not swap them');
  await s.check('app seating arranging');
  await tap('[data-act="seatArr"]'); await sleep(300);
}

// The 3D venue in the app's vendors view (demo mode): walks through every space and tries each playful part.
// Run it alone with `node tests/smoke.mjs venue`. three.js comes from jsDelivr, so this group needs the internet.
async function venue(s, base) {
  const q = sel => `document.querySelector('.v3d ${sel}')`;
  const until = async (expr, ms) => { for (let t = 0; t < ms; t += 150) { if (await s.evaluate(expr)) return true; await sleep(150); } return false; };
  const click = async (where, sel) => { if (!(await s.evaluate(`(() => { const b = ${q(sel)}; if (!b || !b.offsetWidth) return false; b.click(); return true; })()`))) fail(where, 'cannot tap ' + sel); };
  // a real tap: browsers only allow sound after one
  const tap = async sel => { const [x, y] = await s.evaluate(`(r => [r.x + r.width / 2, r.y + r.height / 2])(${q(sel)}.getBoundingClientRect())`); for (const type of ['mousePressed', 'mouseReleased']) await s.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
  // something is drawn: a screenshot of one flat colour packs far smaller than a scene
  const drawn = async where => { const r = await s.evaluate(`(r => ({ x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height, scale: 1 }))(${q('.v3d-stage')}.getBoundingClientRect())`); const n = (await s.send('Page.captureScreenshot', { format: 'png', clip: r })).data.length; if (n < 60000) fail(where, 'the scene looks empty (picture of ' + n + ' bytes)'); };
  await s.goto(base + '/index.html');
  await s.evaluate(`document.querySelector('[data-act="startDemo"]')?.click()`); await sleep(700);
  await s.evaluate(`location.hash = '#vendors'`); await until(`!!document.querySelector('.v3d')`, 5000);
  await s.evaluate(`document.querySelector('.v3d')?.scrollIntoView()`);   // it only loads when it is near the screen
  if (!(await until(`!!${q('canvas.on')}`, 25000))) return fail('3D venue', 'the scene never appeared');
  await s.evaluate(`${q('.v3d-stage')}.scrollIntoView({ block: 'center' })`); await sleep(900);
  await drawn('3D outside');
  for (const m of ['dusk', 'night', 'day']) { await click('3D outside', `[data-v="${m}"]`); await sleep(250); }
  await tap('[data-v="sound"]');
  if (!(await until(`${q('[data-v="sound"]')}.classList.contains('on')`, 1500))) fail('3D sound', 'the sound button did not turn on');
  await click('3D outside', '[data-v="magic"]'); await sleep(1500);
  if (!(await until(`performance.getEntriesByType('resource').filter(r => r.name.includes('/assets/people/')).length >= 15`, 12000))) fail('3D people', 'the files of the couple and the guests were not fetched');
  await s.check('3D outside');
  for (const z of ['garden', 'hall', 'ballad', 'rooftop', 'moonlight']) {
    const where = '3D ' + z;
    await click(where, `.v3d-chip[data-z="${z}"]`); await sleep(150);
    if (z === 'garden') await click(where, '[data-v="enter"]');
    if (!(await until(`document.querySelector('.v3d').dataset.inside === '1' && ${q(`.v3d-chip[data-z="${z}"]`)}.getAttribute('aria-pressed') === 'true'`, 6000))) fail(where, 'could not walk in');
    if (z === 'hall') {   // the couple's finished picture comes first, a tap ends it, its button brings it back
      const on = `${q('.v3d-still')}.classList.contains('on')`;
      if (!(await until(on + ` && ${q('.v3d-still img')}.naturalWidth > 0`, 5000))) fail(where, 'the picture of the hall did not come first');
      await click(where, '.v3d-still'); await sleep(300); if (await s.evaluate(on)) fail(where, 'a tap did not end the picture');
      await click(where, '[data-v="still"]'); if (!(await until(on, 5000))) fail(where, 'the picture button did not bring it back');
      await s.check(where + ' picture'); await click(where, '[data-v="still"]');
    }
    await sleep(1600); await drawn(where);
    await click(where, '[data-v="magic"]'); await sleep(900);
    await s.check(where);
  }
  await click('3D photo', '[data-v="photo"]');
  if (!(await until(`!!${q('.v3d-shot canvas, .v3d .v3d-shot img')}`, 6000))) fail('3D photo', 'no picture came out');
  await click('3D photo', '.v3d-shot [data-v="shut"]');
  await s.check('3D photo');
  await click('3D full screen', '[data-v="full"]'); await sleep(400);
  if (!(await s.evaluate(`!!document.querySelector('dialog.v3d-full[open]')`))) fail('3D full screen', 'did not open');
  await s.check('3D full screen');
  await click('3D full screen', '[data-v="full"]'); await sleep(200);
  await click('3D tour', '[data-v="tour"]'); await sleep(900);
  if (!(await s.evaluate(`${q('[data-v="tour"]')}.getAttribute('aria-pressed') === 'true'`))) fail('3D tour', 'did not start');
  await s.evaluate(`location.hash = '#home'`); await sleep(500);   // leaving the page stops the tour, the sound and the drawing
  await s.check('3D tour and leaving');
}

// An English page with Thai left in it: every text, label and placeholder on the page, hidden steps included. Only the button that switches to Thai may keep it.
const THAI_LEFT = `(() => {
  const th = /[\\u0E01-\\u0E4E]/, out = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) { const e = tw.currentNode.parentElement; if (!e.closest('script,style,noscript,template,#langBtn') && th.test(tw.currentNode.nodeValue)) out.push(tw.currentNode.nodeValue.trim().slice(0, 40)); }
  document.querySelectorAll('body *:not(#langBtn)').forEach(e => { for (const a of ['aria-label', 'placeholder', 'title', 'alt']) if (th.test(e.getAttribute(a) || '')) out.push(a + ': ' + e.getAttribute(a).slice(0, 40)); });
  return out;
})()`;
const noThai = async (s, where) => { const l = await s.evaluate(THAI_LEFT); if (l.length) fail(where, l.length + ' Thai texts on the English page: ' + l.slice(0, 4).join(' | ')); };

async function rsvp(s, base) {
  // a guest's real link asks the database first, so the page is drawn a moment after thai-lines.js has been over it: made-up answer, 0.7 s late
  const { identifier } = await s.send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const f = window.fetch; window.fetch = (u, o) => String(u).includes('/rest/v1/rpc/') ? new Promise(r => setTimeout(() => r(new Response('{"ok":true,"invite":{}}', { status: 200 })), 700)) : f(u, o); }` });
  // a section link has no loader over the page: not one word of Thai may be seen while the answer is still on its way
  await s.send('Page.navigate', { url: base + '/rsvp/?k=smoketest&lang=en&late=1#schedule' }); for (let i = 0; i < 100 && !(await s.evaluate(`location.search.includes('late=1') && document.readyState !== 'loading' && !document.documentElement.classList.contains('en-wait')`).catch(() => false)); i++) await sleep(30);
  if (!(await s.evaluate(`!document.getElementById('names').textContent`))) console.log('  (the answer came before the early look at the English page)'); await noThai(s, 'rsvp card before the answer comes'); await sleep(1500); await s.check('rsvp card before the answer comes');
  await s.goto(base + '/rsvp/?k=smoketest&lang=en'); await sleep(1500); await noThai(s, 'rsvp card on a guest’s link'); await s.check('rsvp card on a guest’s link');
  await s.goto(base + '/game/?k=smoketest&lang=en'); await sleep(1200); await noThai(s, 'game on a guest’s link'); await s.check('game on a guest’s link');
  await s.goto(base + '/cam/?k=smoketest&lang=en'); await sleep(1200); await noThai(s, 'film camera on a guest’s link'); await s.check('film camera on a guest’s link');
  await s.send('Page.removeScriptToEvaluateOnNewDocument', { identifier }); await s.goto(base + '/rsvp/?pv=1'); await s.evaluate('sessionStorage.clear(), localStorage.clear()');
  for (const [label, q] of [['card EN', '?pv=1'], ['card TH', '?pv=1&lang=th'], ['card day-of', '?pv=1&day=09:30'], ['card after the wedding', '?pv=1&after=1']]) {
    await s.goto(base + '/rsvp/' + q);
    await sleep(1200); // rose loader
    // first visit in the tab: the letter leaves the envelope and opens as a pop-up card, then "Enter the invitation" lifts the
    // overlay. Later visits in the same session skip the envelope, so they check that path instead.
    if (await s.evaluate(`!!document.getElementById('envOpen')`)) {
      await s.evaluate(`document.getElementById('envOpen').click()`);
      for (let i = 0; i < 70 && !(await s.evaluate(`!!document.querySelector('#puUi.on')`)); i++) await sleep(100);
      await s.evaluate(`document.querySelector('#puUi.on') ? document.getElementById('puGo').click() : console.error('the pop-up card never opened')`);
      await sleep(1100);
    } else await sleep(400);
    if (label !== 'card TH') await noThai(s, 'rsvp ' + label);
    if (label === 'card day-of' && !(await s.evaluate(`!!document.querySelector('#today .tt-n')?.textContent.trim()`))) fail(label, 'the guest’s table is missing from the day-of box');
    // walk every page so lazy parts (map, 3D, gallery) get a chance to run
    const n = await s.evaluate(`document.querySelectorAll('main section, section.page').length`);
    for (let i = 0; i < n; i++) { await s.evaluate(`(document.querySelectorAll('main section, section.page')[${i}] || {}).scrollIntoView?.()`); await sleep(120); }
    await sleep(400);
    // the page scrolls smoothly, so on a busy computer it may still be on its way down: give the line up to 3 s to arrive
    for (let i = 0; i < 30 && await s.evaluate(`!!document.querySelector('.tl.draw') && !document.querySelector('.tl.draw li:last-child.lit')`); i++) await sleep(100);
    if (await s.evaluate(`!!document.querySelector('.tl.draw') && !document.querySelector('.tl.draw li:last-child.lit')`)) fail('rsvp ' + label, 'the schedule line did not reach the last stop');
    await s.check('rsvp ' + label);
  }
}

// moth-mon/?<code> and moth-mon/en/?<code>: on to the invitation in that language, with whatever else the address carried. The database
// is blocked here, so this is also what a guest gets on a broken line: the card still opens.
async function links(s, base) {
  for (const [label, from, to] of [['TH', '/moth-mon/?smoketest1&pv=1#rsvp', '/rsvp/?i=smoketest1&lang=th&pv=1#rsvp'], ['EN', '/moth-mon/en/?smoketest1&fbclid=x&pv=1', '/rsvp/?i=smoketest1&lang=en&fbclid=x&pv=1']]) {
    await s.goto(base + from);
    for (let i = 0; i < 30 && !(await s.evaluate(`location.pathname === '/rsvp/' && document.readyState === 'complete'`).catch(() => false)); i++) await sleep(150);
    await sleep(1200);
    const at = await s.evaluate('location.pathname + location.search + location.hash');
    if (at !== to) fail('link ' + label, `${from} led to ${at}, not ${to}`);
    if (!(await s.evaluate(`document.documentElement.lang === '${label.toLowerCase()}' && document.querySelectorAll('#names span').length === 2`))) fail('link ' + label, 'the card was not drawn in that language');
    const share = await s.evaluate(`(async () => { let u = ''; Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { u = d.url; } }); document.getElementById('shareBtn').click(); await new Promise(r => setTimeout(r, 100)); return u; })()`);
    if (!share || /smoketest1/.test(share)) fail('link ' + label, 'the share button gives away the guest’s own link: ' + share);
    await s.check('link ' + label);
  }
}

async function game(s, base) {
  for (const [label, q] of [['intro', ''], ['intro TH', '?lang=th'], ['countdown', '?wait=1'], ['board', '?board=1']]) {
    await s.goto(base + '/game/' + q);
    await sleep(label === 'board' ? 2500 : 600);
    await s.check('game ' + label);
  }
  await s.goto(base + '/game/');
  // a full preview round: name, then for every question pick an answer, check it (feedback) and go on; ends on the result
  const started = await s.evaluate(`(() => { sessionStorage.clear(); const f = document.getElementById('nf'); if (!f) return false; document.getElementById('pn').value = 'Smoke'; f.requestSubmit(); return true; })()`);
  if (started) {
    await sleep(800);
    for (let i = 0; i < 24; i++) {
      const more = await s.evaluate(`(() => { const go = document.getElementById('go'); if (!go) return false; const o = document.querySelector('.opt:not([disabled])'); if (o) o.click(); if (!go.disabled) go.click(); return true; })()`);
      await sleep(600);
      if (!more) break;
    }
    await sleep(1500);
    const done = await s.evaluate(`!!document.querySelector('.result #dial')`);
    if (!done) await s.evaluate(`console.error('game play-through did not reach the result screen')`);
    await s.check('game play-through');
  }
}

async function team(s, base) {
  await s.goto(base + '/team/');
  await s.check('team no-token');
}

async function desk(s, base) {
  await s.goto(base + '/checkin/');
  await s.check('desk no-token');
  // made-up guests: a scanned QR (?ci=), one-tap check-in, head count, filter, search and a walk-in; nothing is sent
  await s.goto(base + '/checkin/?demo=1&ci=demokey03');
  await sleep(600);
  await s.evaluate(`(() => { document.querySelector('#found [data-f="in"]')?.click(); document.querySelector('.g:not(.in) [data-a="tog"]')?.click(); document.querySelector('.g.in [data-a="plus"]')?.click(); document.querySelector('#seg [data-v="in"]')?.click(); const q = document.getElementById('q'); q.value = 'ป้า'; q.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(400);
  await s.evaluate(`(() => { document.getElementById('walkBtn').click(); document.getElementById('wName').value = 'แขกหน้างาน'; document.getElementById('walkF').requestSubmit(); })()`);
  await sleep(400);
  const ok = await s.evaluate(`(() => { const n = [...document.querySelectorAll('.g.in .gn')].map(e => e.textContent).join('|'); return n.includes('ป้าเพ็ญศรี') && n.includes('แขกหน้างาน'); })()`);
  if (!ok) await s.evaluate(`console.error('desk demo: scanned guest or walk-in was not checked in')`);
  await s.check('desk demo');
}

// the screen beside the desk, and the film camera: one shot, taken back, a whole roll, then the album
async function screens(s, base) {
  await s.goto(base + '/welcome/');
  await s.check('welcome no-token');
  await s.goto(base + '/welcome/?demo=1');
  await sleep(4000);
  await s.check('welcome demo');
  await s.goto(base + '/cam/');
  await s.check('cam no-token');
  await s.goto(base + '/cam/?demo=1&lang=th');
  await sleep(600);
  await s.evaluate(`(() => { document.getElementById('nm').value = 'Smoke'; document.getElementById('hi').requestSubmit(); })()`);
  for (let i = 0; i < 40 && await s.evaluate(`!document.getElementById('shoot') || document.getElementById('shoot').disabled`); i++) await sleep(250);
  await s.evaluate(`document.getElementById('shoot').click()`);
  for (let i = 0; i < 48 && await s.evaluate(`document.getElementById('toast').hidden`); i++) await sleep(250);   // developing a shot takes a while on a busy computer
  const one = await s.evaluate(`document.getElementById('n').textContent`);
  await s.evaluate(`document.querySelector('#toast button')?.click()`);
  await sleep(300);
  const back = await s.evaluate(`document.getElementById('n').textContent`);
  if (one !== '11' || back !== '12') await s.evaluate(`console.error('film camera: a shot or taking it back did not count (${one}, ${back})')`);
  await s.check('cam camera');
  for (let i = 0; i < 16; i++) {
    if (!await s.evaluate(`(() => { const b = document.getElementById('shoot'); if (b) b.click(); return !!b; })()`)) break;
    await sleep(1100);
  }
  await sleep(6000);
  const full = await s.evaluate(`(() => { const b = document.getElementById('seeAl'); if (b) b.click(); return !!b; })()`);
  if (!full) await s.evaluate(`console.error('film camera: the roll did not end')`);
  await sleep(5000);
  if (!await s.evaluate(`(() => { const l = document.querySelectorAll('.ph'); if (l.length) l[0].click(); return l.length > 12 && document.getElementById('lb').open; })()`)) await s.evaluate(`console.error('film camera: the album did not open')`);
  await s.check('cam album');
}

// ---------- main ----------
const t0 = Date.now();
syntax();
calendarFile();
linkPreviews();
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}`;
let br;
try {
  br = await launch();
  console.log(`Browser: ${path.basename(br.exe)} · site: ${base} · Supabase and Apps Script blocked`);
  const groups = [['app', app], ['wall', wall], ['venue', venue], ['rsvp', rsvp], ['links', links], ['game', game], ['team', team], ['desk', desk], ['screens', screens]].filter(([g]) => want(g));
  for (const vp of VIEWPORTS) {
    for (const [g, fn] of groups) {
      const s = await session(br.port, base, vp);
      try { await fn(s, base); }
      catch (e) { fail(`${g} @${vp.name}`, 'test crashed: ' + e.message); }
      finally { await s.close(); }
      process.stdout.write('.');
    }
  }
  process.stdout.write('\n');
} catch (e) {
  fail('setup', e.message);
} finally {
  if (br) await br.close();
  srv.close();
}

const bad = results.filter(r => !r.ok);
const okN = results.length - bad.length;
for (const r of bad) console.log(`✗ ${r.where}\n    ${r.what}`);
console.log(`\n${bad.length ? 'FAIL' : 'PASS'}: ${okN} checks passed, ${bad.length} problems · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(bad.length ? 1 : 0);
