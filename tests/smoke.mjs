// Smoke test for OUR DAY. No dependencies: Node 22+ and a local Chrome or Edge.
//
//   node tests/smoke.mjs            all checks
//   node tests/smoke.mjs app rsvp   only some groups (app, names, money, plan, wall, venue, rsvp, reply, times, morning, savedate, links, game, quiz, team, desk, screens)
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
const LINK_PAGES = ['moth-mon/index.html', 'moth-mon/en/index.html', 'moth-mon/save/index.html', 'moth-mon/save/en/index.html'];   // what a chat shows of a link: the invitation and the save-the-date
function syntax() {
  for (const f of ['index.html', 'rsvp/index.html', 'game/index.html', 'team/index.html', 'checkin/index.html', 'welcome/index.html', 'cam/index.html', ...LINK_PAGES]) {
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
  for (const f of LINK_PAGES.slice(2)) words[f] = [...words[f.replace('save/', '')], 'Save the Date'];
  let bad = 0; const no = (f, w) => { bad++; fail('link preview ' + f, w); };
  for (const f of ['index.html', 'rsvp/index.html', 'game/index.html', 'team/index.html', 'checkin/index.html', 'welcome/index.html', 'cam/index.html', ...LINK_PAGES]) {
    if (!fs.existsSync(path.join(ROOT, f))) { no(f, 'the page is missing'); continue; }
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
  // save-the-date.ics: the whole day, and the same entry as wedding.ics (one UID, an earlier SEQUENCE), so that the invitation's file takes its place later
  const p = path.join(ROOT, 'rsvp/save-the-date.ics'), day = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '', of = (t, k) => (t.match(new RegExp('^' + k + ':(\\S+)', 'm')) || [])[1];
  const next = new Date(Date.parse(c.weddingDate + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10), plain = d => d.replace(/-/g, '');
  const all = [of(day, 'DTSTART;VALUE=DATE'), of(day, 'DTEND;VALUE=DATE')], ok = [plain(c.weddingDate), plain(next)];
  if (all.join() !== ok.join()) fail('save-the-date.ics', `says ${all.join(' to ')}, but config.js means ${ok.join(' to ')}`);
  else if (!of(day, 'UID') || of(day, 'UID') !== get('UID') || !(+of(day, 'SEQUENCE') < +get('SEQUENCE'))) fail('save-the-date.ics', 'is not an earlier version of the entry in wedding.ics');
  else pass('save-the-date.ics matches config.js');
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
  await s.evaluate(`(() => { const i = document.querySelector('#helpq'); i.value = 'qr'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  let hit = false; for (let k = 0; k < 40 && !hit; k++) { await sleep(150); hit = await s.evaluate(`document.querySelectorAll('.hp-dl mark').length > 2 && !document.querySelector('.hp-parts')`); }
  if (!hit) fail('app manual', 'the search found nothing for QR');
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
  // the words and the picture come from another page: wait until they are there (6 s at most), a busy computer needs longer than an idle one
  const lkSeen = async l => { let v; for (let k = 0; k < 40 && (v = await lk()) !== 'true,true,true,' + l; k++) await sleep(150); return v; };
  const th = await lkSeen('th'); await s.evaluate(`document.querySelector('[data-id="linkLang:en"]')?.click()`); const en = await lkSeen('en');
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

const demo = async (s, base) => { await s.goto(base + '/index.html'); await s.evaluate(`document.querySelector('[data-act="startDemo"]')?.click()`); await sleep(800); };
// An empty wedding of one's own in demo mode, set up through the app's own first page: nothing in it but names, a day and a budget.
async function ownDemo(s, base, budget) {
  await demo(s, base);
  await s.evaluate(`location.hash = '#options'`); await sleep(400);
  await s.evaluate(`document.querySelector('[data-act="wipe"]').click()`); await sleep(200); await s.evaluate(`document.getElementById('cyes').click()`); await sleep(500);
  const day = new Date(Date.now() + 7 * 36e5 + 300 * 864e5).toISOString().slice(0, 10);
  await s.evaluate(`(() => { const f = document.getElementById('setupForm'), e = f.elements; e.nameA.value = 'Mon'; e.nameB.value = 'Moth'; e.weddingDate.value = '${day}'; e.budget.value = '${budget}'; e.starter.checked = false; e.split.checked = false; f.requestSubmit(); })()`); await sleep(700);
}
const page = async (s, r) => { await s.evaluate(`location.hash = '#${r}'`); await sleep(450); };
const text = (s, q) => s.evaluate(`[...document.querySelectorAll('${q}')].map(e => e.textContent).join(' | ').replace(/\\s+/g, ' ')`);
// Fill the open dialog by the names of its fields and save it.
async function fill(s, values) { await s.evaluate(`(() => { const f = document.getElementById('mform'), v = ${JSON.stringify(values)}; for (const k in v) { const e = f.elements[k]; if (e.type === 'checkbox') { if (e.checked !== v[k]) e.click(); } else { e.value = v[k]; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } } f.requestSubmit(); })()`); await sleep(450); }

// The plan as a whole: categories and prices that add up to more than the total have to be said on the home page (and stop being said when they fit),
// the Thai morning has its own tasks, and a category without a vendor offers a message that never gives the budget away.
async function planning(s, base) {
  const click = async (q, ms = 400) => { const ok = await s.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(q)}); if (!b) return false; b.click(); return true; })()`); if (!ok) fail('plan', 'no ' + q); await sleep(ms); };
  const set = (q, v) => s.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(q)}); e.value = ${JSON.stringify(String(v))}; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await ownDemo(s, base, 500000); await s.evaluate(`localStorage.removeItem('ourday-polite')`); // the choice is remembered, also from the width before
  await page(s, 'budget');
  for (const [cat, amt] of [['venue', 372000], ['photo', 40000], ['makeup', 15000], ['outfits', 40000], ['contingency', 25000]]) { await click('main [data-act="catBudget"]:not([data-id])', 250); await fill(s, { cat, amt: String(amt) }); }
  await page(s, 'home'); if (await text(s, '.fit-ask')) fail('plan', 'warns although 492,000 fits 500,000');
  await page(s, 'vendors'); await click('main [data-act="newVendor"]', 300); await fill(s, { name: 'สถานที่ทดสอบ', quoted: '400000' });
  await page(s, 'home'); if (await text(s, '.fit-ask')) fail('plan', 'counts the price of a vendor who is only being looked at');
  await page(s, 'budget'); await click('main [data-act="newExpense"]', 300);
  const ven = await s.evaluate(`document.querySelector('#f_vendorId option:last-child').value`); await fill(s, { name: 'มัดจำสถานที่', vendorId: ven, estimated: '60000', agreed: '60000' });
  await click('[data-act="payExp"]', 300); await click('[data-pall]', 300); await s.evaluate(`document.querySelector('#modal-root [data-close]')?.click()`); await sleep(400);
  await page(s, 'home'); if (await text(s, '.fit-ask')) fail('plan', 'warns about 20,000 that the reserve of 25,000 covers');
  await page(s, 'budget'); await click('main [data-act="catBudget"]:not([data-id])', 250); await fill(s, { cat: 'invites', amt: '50000' });
  for (const r of ['home', 'budget']) { await page(s, r); const t = await text(s, '.fit-ask'); if (!/เกินงบ ฿70,000/.test(t) || !/฿542,000/.test(t) || !/฿28,000/.test(t)) fail('plan #' + r, 'should be 70,000 over (542,000 planned, the venue asks 28,000 more), it says: ' + (t || 'nothing')); if (/เหลืองบ/.test(await text(s, '.gap-ask'))) fail('plan #' + r, 'says money is left next to the warning'); await s.check('plan over budget #' + r); }
  await page(s, 'home'); if (!/แผนเกินงบ ฿70,000/.test(await text(s, '.focus .fchips'))) fail('plan #home', 'the chip at the top is missing');
  await click('.fit-ask [data-act="budgetFit"]'); if (!/฿570,000/.test(await text(s, '#fitSum')) || !/฿70,000/.test(await text(s, '#fitSum'))) fail('plan dialog', 'reads ' + await text(s, '#fitSum')); await s.check('plan dialog');
  await click('#fitGrow', 200); if (!/พอดี/.test(await text(s, '#fitSum'))) fail('plan dialog', 'raising the total does not make it fit');
  await set('#fitTotal', 500000); await set(await s.evaluate(`'#' + [...document.querySelectorAll('.fit-list li')].find(l => /การ์ดและ/.test(l.textContent)).querySelector('input').id`), 0); if (!/เกินงบรวม ฿20,000/.test(await text(s, '#fitSum'))) fail('plan dialog', 'changing a category does not count: ' + await text(s, '#fitSum'));
  await click('#fitGrow', 200); await click('#fitSave', 600); if (await text(s, '.fit-ask')) fail('plan', 'still warns after the plan fits');
  if (!/฿520,000/.test(await text(s, 'main .figs4'))) fail('plan', 'the new total was not saved');
  await s.evaluate(`[...document.querySelectorAll('#toasts button')].pop()?.click()`); await sleep(500); if (!/฿70,000/.test(await text(s, '.fit-ask'))) fail('plan undo', 'undo did not bring the old budget back');
  // vendors: nobody for photo, makeup, outfits, invites
  await page(s, 'vendors'); const vf = await text(s, '.vfind'); if (!/4 หมวด/.test(vf) || !/^.*ช่างภาพ.*แต่งหน้า/.test(vf)) fail('plan vendors', 'reads ' + vf.slice(0, 200)); await s.check('plan vendors');
  await click('.vfind [data-act="askVendor"][data-id="photo"]'); const msg = () => s.evaluate(`document.getElementById('vfMsg').value`);
  let m = await msg(); if (!/ว่างไหม/.test(m) || !/RARIN/.test(m) || !/07:30/.test(m) || !/ค่ะ/.test(m)) fail('plan message', 'misses the day, place, hour or the polite word: ' + m); if (/40,?000|฿|Moth|Mon\b/.test(m)) fail('plan message', 'gives away the budget or the names');
  await click('[data-p="ครับ"]', 150); m = await msg(); if (/ค่ะ/.test(m) || !/ครับ/.test(m)) fail('plan message', 'the polite word does not change'); await s.check('plan message');
  await click('#vfAdd'); if ((await s.evaluate(`document.getElementById('f_cat').value + document.getElementById('f_status').value`)) !== 'photocontacted') fail('plan vendors', 'the new vendor does not start in its category'); await fill(s, { name: 'ช่างภาพทดสอบ' });
  if (/ช่างภาพและวิดีโอ/.test(await text(s, '.vfind li'))) fail('plan vendors', 'photo still counts as without a vendor');
  await s.evaluate(`[...document.querySelectorAll('.vcard')].find(c => /สถานที่ทดสอบ/.test(c.textContent)).querySelector('[data-act="askVendor"]').click()`); await sleep(400); m = await msg(); if (/ว่างไหม/.test(m) || !/รวมอาหาร/.test(m)) fail('plan message', 'asks a venue with a paid deposit whether the day is free: ' + m); await click('#modal-root [data-close]');
  // the morning
  await page(s, 'tasks'); if (await text(s, '[data-act="mornTasks"]')) fail('plan morning', 'asks although there is no checklist yet');
  await click('main [data-act="newTask"]', 300); await fill(s, { title: 'งานแรก' }); await click('[data-act="mornTasks"]');
  if ((await text(s, '#mtSave')).trim() !== 'เพิ่ม 10 งาน') fail('plan morning', 'should offer 10 with the monks left out: ' + await text(s, '#mtSave')); await s.check('plan morning dialog');
  await click('#mtSave', 600); const tk = await text(s, '.trow'); if (!/จองพานขันหมาก/.test(tk) || !/สินสอด/.test(tk) || /นิมนต์พระ/.test(tk)) fail('plan morning', 'the ticked tasks are not in the list'); if (await text(s, '[data-act="mornTasks"]')) fail('plan morning', 'still asks'); await s.check('plan morning saved');
  await click('main [data-act="templates"]'); if (!/พิธีเช้าแบบไทย/.test(await text(s, '#modal-root'))) fail('plan templates', 'the morning is not among the templates'); await s.check('plan templates');
}

// A deposit is not the whole price. With 50,000 noted for a venue that asks 500,000 and marked "paid in full", the app would count 450,000
// too much as left over. It has to notice, say what will really be left, and take the full price with the rest in instalments.
async function money(s, base) {
  await ownDemo(s, base, 800000);
  await page(s, 'vendors'); await s.evaluate(`document.querySelector('main [data-act="newVendor"]').click()`); await sleep(300); await fill(s, { name: 'ทดสอบสถานที่', quoted: '500000' });
  await page(s, 'budget'); await s.evaluate(`document.querySelector('main [data-act="newExpense"]').click()`); await sleep(300);
  const ven = await s.evaluate(`document.querySelector('#f_vendorId option:last-child').value`); await fill(s, { name: 'มัดจำโรงแรมSunrise', vendorId: ven, estimated: '50000', agreed: '50000' });
  await s.evaluate(`document.querySelector('[data-act="payExp"]').click()`); await sleep(300); await s.evaluate(`document.querySelector('[data-pall]').click()`); await sleep(300); await s.evaluate(`document.querySelector('#modal-root [data-close]')?.click()`); await sleep(400);
  const left = async () => ((await text(s, 'main .legend')).match(/เหลือ ฿([\d,]+)/) || [])[1];
  for (const [r, q] of [['home', 'main'], ['budget', 'main'], ['vendors', '.vcard']]) {
    await page(s, r); const t = await text(s, q + ' .gap-ask');
    if (!/฿500,000/.test(t) || !/฿450,000/.test(t)) fail('money #' + r, 'does not say that the deposit is not the whole price: ' + (t || 'nothing'));
  }
  await page(s, 'home'); if ((await left()) !== '750,000') fail('money', 'the left-over amount should still read 750,000 before the price is filled in, it says ' + await left());
  if (!/฿300,000/.test(await text(s, '.gap-ask'))) fail('money #home', 'does not say what would really be left');
  await s.check('money prompt');
  await s.evaluate(`document.querySelector('.gap-ask [data-act="fullPrice"]')?.click()`); await sleep(400);
  const pre = await s.evaluate(`document.getElementById('f_full')?.value`); if (pre !== '500000') fail('money dialog', 'does not start from the price of the vendor: ' + pre);
  await s.evaluate(`document.querySelector('[data-parts="2"]')?.click()`); await sleep(200);
  if ((await s.evaluate(`[...document.querySelectorAll('.fp-row input[type=number]')].map(i => i.value).join()`)) !== '225000,225000') fail('money dialog', 'two instalments do not share the rest');
  if (!/฿300,000/.test(await text(s, '#fpSum'))) fail('money dialog', 'does not show what will be left'); await s.check('money dialog');
  await fill(s, {});
  if ((await left()) !== '300,000') fail('money', 'after the full price is in, 300,000 should be left, it says ' + await left());
  if (await text(s, '.gap-ask')) fail('money', 'still asks after the price is in');
  await page(s, 'budget'); const row = await text(s, 'main .rt tbody tr'); if (!/โรงแรม Sunrise/.test(row) || /มัดจำ/.test(row) || !/฿450,000/.test(row)) fail('money #budget', 'the row reads ' + row.slice(0, 200));
  await page(s, 'vendors'); if (!/จองแล้ว/.test(await text(s, '.vcard .meta')) || !/฿450,000/.test(await text(s, '.vcard .kv'))) fail('money #vendors', 'the vendor is not booked with the rest to pay');
  await s.check('money saved');
  await s.evaluate(`[...document.querySelectorAll('#toasts button')].pop()?.click()`); await sleep(500); await page(s, 'home');
  if ((await left()) !== '750,000' || !(await text(s, '.gap-ask'))) fail('money undo', 'undo did not bring the deposit back');
  await s.evaluate(`document.querySelector('.gap-ask [data-act="fullPrice"]')?.click()`); await sleep(400); await s.evaluate(`document.getElementById('fpOk')?.click()`); await sleep(400);
  if (await text(s, '.gap-ask') || (await left()) !== '750,000') fail('money', '“this is the whole price” should stop the question and change no number');
  // nothing in the next three weeks: the card says what comes after them instead of only that they are free
  const soon = () => s.evaluate(`[...document.querySelectorAll('main .card')].find(c => c.querySelector('h2')?.textContent === 'ใกล้ถึงกำหนด').textContent.replace(/\\s+/g, ' ')`);
  const far = new Date(Date.now() + 7 * 36e5 + 100 * 864e5).toISOString().slice(0, 10);
  await page(s, 'tasks'); await s.evaluate(`document.querySelector('main [data-act="newTask"]').click()`); await sleep(300); await fill(s, { title: 'ชิมอาหาร', due: far }); await page(s, 'home');
  if (!/ชิมอาหาร/.test(await soon())) fail('home next', 'three free weeks, and it does not say what comes next: ' + (await soon()).slice(0, 120));
  await s.check('money done');
}

// What has been sent to the printer, laid out as wide as an A4 sheet between its margins: no words may run out of their box, and nothing past the edge.
async function onPaper(s, where) {
  const [w, h, m] = await s.evaluate('[innerWidth, innerHeight, matchMedia("(pointer: coarse)").matches]');
  await s.send('Emulation.setDeviceMetricsOverride', { width: 703, height: 1031, deviceScaleFactor: 1, mobile: false }); await s.send('Emulation.setEmulatedMedia', { media: 'print' }); await sleep(250);
  const out = await s.evaluate(`[...document.querySelectorAll('#printArea th, #printArea td, #printArea p, #printArea h2')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right > Math.min(703, e.getBoundingClientRect().right) + 1; }).map(e => e.textContent.trim().slice(0, 50))`);
  if (out.length) fail(where, `on paper ${out.length} times words run out of their box: ${out.slice(0, 4).join(' | ')}`);
  await s.send('Emulation.setEmulatedMedia', { media: '' }); await s.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: m }); await sleep(200);
}

// The couple's names as a pair stand in the card's order (Moth & Mon) on every page and print, although person one in their app is Mon.
async function names(s, base) {
  await demo(s, base);
  const save = async (a, b) => { await s.evaluate(`location.hash = '#options'`); await sleep(400); await s.evaluate(`(() => { const f = document.getElementById('settingsForm'); f.elements.nameA.value = '${a}'; f.elements.nameB.value = '${b}'; f.requestSubmit(); })()`); await sleep(300); };
  await save('Mon', 'Moth');
  const other = `(document.body.innerHTML.replace(/<[^>]*>/g, m => (m.match(/data-\\w+="[^"]*&amp;[^"]*"/g) || []).join(' ')).replace(/&amp;/g, '&').match(/Mon\\s*&\\s*Moth/g) || []).length`;
  for (const r of APP_ROUTES) {
    await s.evaluate(`location.hash = '#${r}'`); await sleep(r === 'vendors' ? 700 : 350);
    const n = await s.evaluate(other); if (n) fail('names #' + r, n + ' times “Mon & Moth”, the card says “Moth & Mon”');
  }
  for (const [r, q] of [['seating', '.sr-stage b'], ['wall', '.wall-names'], ['mosaic', '.wall-names'], ['day', '.dh-names']]) {
    await s.evaluate(`location.hash = '#${r}'`); await sleep(400);
    const t = await s.evaluate(`(document.querySelector('${q}') || {}).textContent?.replace(/\\s+/g, '')`); if (t !== 'Moth&Mon') fail('names #' + r, `says ${t}`);
  }
  await s.evaluate(`window.print = () => {}; document.querySelector('[data-act="printRun"]').click()`); await sleep(300);
  const pr = await s.evaluate(`(document.querySelector('#printArea .pr-k') || {}).textContent || ''`); if (!pr.startsWith('Moth & Mon')) fail('names on paper', 'the print says ' + pr); await onPaper(s, 'paper printRun');
  // the other sheets the app prints, with a guest whose diet is a whole story
  await page(s, 'guests'); await s.evaluate(`document.querySelector('main [data-act="newGuest"]').click()`); await sleep(300); await fill(s, { name: 'คุณยายสมศรี ณ ท้องถิ่นไทยแดนสยามอันกว้างใหญ่', diet: 'แพ้กุ้ง ปู หอย ปลาหมึก ถั่วลิสง และนมวัว ขอเป็นข้าวต้มปลาหรืออาหารอ่อนที่ไม่ใส่ผงชูรส', table: 'ครอบครัวเจ้าสาว' });
  for (const [r, act] of [['checkin', 'printReg'], ['gsum', 'printCater'], ['seating', 'seatPrint'], ['help', 'helpPrint']]) {
    await page(s, r); await sleep(500); await s.evaluate(`document.querySelector('main [data-act="${act}"]').click()`); await sleep(300); const kids = await s.evaluate(`document.querySelectorAll('#printArea *').length`);
    if (kids < 6) fail('paper ' + act, 'nothing goes to the printer'); await onPaper(s, 'paper ' + act); await s.evaluate(`window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').innerHTML = ''`);
  }
  // "ready to send": nothing to say about these names; with the two swapped the guests would land on the wrong side, and it says so
  const warn = async () => { await s.evaluate(`location.hash = '#invite'`); await sleep(500); return s.evaluate(`[...document.querySelectorAll('main .banner, main .rd-warn, main .warn')].map(e => e.textContent).join(' | ')`); };
  const w1 = await warn(); if (/ชื่อบนการ์ด|สลับฝั่ง/.test(w1)) fail('names on #invite', 'warns about names that are right: ' + w1.slice(0, 120));
  await save('Moth', 'Mon'); const w2 = await warn(); if (!/สลับฝั่ง/.test(w2)) fail('names on #invite', 'does not say that the sides of card and app are swapped');
  await s.check('names');
  // the pages helpers and guests open get both names from the database, person one first
  const who = { ok: true, nameA: 'Mon', nameB: 'Moth', weddingDate: '2027-10-27' };
  const off = await fakeDb(s, { team_sheet: { ...who, wday: [], vendors: [] }, desk_list: { ...who, guests: [] }, get_game: { ...who, open: true, title: '', questions: [{ id: 'q1', q: 'Who?', who: true, choices: ['A', 'B'] }] }, game_live: { ok: true, on: false }, game_board: { ok: true, rows: [] } });
  for (const [u, q] of [['/team/?t=smoketest', '#names'], ['/checkin/?t=smoketest', '#names'], ['/game/?k=smoketest&lang=en', '.names'], ['/game/?k=smoketest&board=1&lang=en', '.bb-names']]) {
    await s.goto(base + u); await sleep(500);
    const t = await s.evaluate(`(document.querySelector('${q}') || {}).textContent || ''`); if (t !== 'Moth & Mon') fail('names ' + u.split('?')[0] + (u.includes('board') ? ' board' : ''), `says ${t || 'nothing'}`);
  }
  await s.check('names on the other pages'); await off();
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
    // the front: both names whole inside the gold frame, one under the other, and the date in the first screen
    const fr = await s.evaluate(`(() => { const f = document.querySelector('.hero-frame').getBoundingClientRect(), [a, b] = [...document.querySelectorAll('#names span')].map(e => e.getBoundingClientRect()), z = parseFloat(getComputedStyle(document.getElementById('names')).fontSize) * .2, d = document.getElementById('dateTh').getBoundingClientRect().bottom + scrollY; return Math.min(a.left, b.left) + z < f.left || Math.max(a.right, b.right) - z > f.right ? 'the names run into the frame' : b.top - a.top < z ? 'the names are not on two lines' : d > innerHeight ? 'the date is ' + Math.round(d - innerHeight) + 'px below the first screen' : ''; })()`);
    if (fr) fail('rsvp ' + label, fr);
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

// A made-up database for a guest page: each question gets its answer a moment late, as the real one does, and what the page sends is kept in __sent.
async function fakeDb(s, answers, ms = 150) {
  const { identifier } = await s.send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const A = ${JSON.stringify(answers)}, f = window.fetch; window.__sent = [];
    window.fetch = (u, o) => { const m = /\\/rest\\/v1\\/rpc\\/(\\w+)/.exec(String(u)); if (!m && !/script\\.google/.test(String(u))) return f(u, o);
      window.__sent.push([m ? m[1] : 'sheet', o && o.body ? JSON.parse(o.body) : null]); const a = (m && A[m[1]]) || { ok: true }, file = typeof a === 'string';
      return new Promise(r => setTimeout(() => r(new Response(file ? a : JSON.stringify(a), { status: 200, headers: { 'Content-Type': file ? 'text/calendar; charset=utf-8' : 'application/json' } })), ${ms})); }; }` });
  return () => s.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
}

// A guest's reply. "Whose guest are you" names the groom first, while person one (A) in the couple's app is Mon: every choice has to
// arrive as the letter the app keeps for that person, and what the couple set beforehand has to come back on the right name.
async function reply(s, base) {
  const off = await fakeDb(s, { invite_content: { ok: true, invite: {} }, guest_card: { ok: true, name: 'Smoke Guest', side: 'A', plusMax: 1 } });
  await s.goto(base + '/rsvp/?k=smoketest&g=smokeguest1&lang=en#rsvp'); await sleep(1500);
  const name = `(e => e ? e.closest('label').textContent.replace(/\\u2060/g, '').trim() : 'nobody')(document.querySelector('[name=side]:checked'))`;
  const kept = await s.evaluate(name); if (kept !== 'Mon') fail('reply side', `a guest on Mon’s side in the app (A) is shown as ${kept}`);
  await s.evaluate(`(() => { const f = document.getElementById('form'), hit = q => f.querySelector(q).click(); hit('[name=rsvp][value=yes]'); f.requestSubmit(); hit('[name=dietOpt][value=none]'); f.requestSubmit();
    [...f.querySelectorAll('[name=side]')].find(r => r.closest('label').textContent.includes('Moth')).click(); hit('#consent'); f.requestSubmit(); })()`);
  for (let i = 0; i < 40 && !(await s.evaluate(`!document.getElementById('thanks').hidden`)); i++) await sleep(100);
  const sent = await s.evaluate(`JSON.stringify((__sent.find(x => x[0] === 'submit_rsvp') || [])[1])`), side = sent && JSON.parse(sent).p.side;
  if (side !== 'B') fail('reply side', `a guest who chose Moth reaches the app as ${side || 'nothing'}, not B`);
  await s.check('reply'); await off();
}

// The day's times are set in one place, the app: the start is the first item ticked for the card, the end its own field. Everything a guest sees or
// saves has to follow both, with nothing left that still says the 13:00 of config.js; and a card must not say it ends before its own last item.
async function times(s, base) {
  const stop = (time, title, titleEn, x) => ({ time, title, titleEn, note: '', noteEn: '', zone: 'hall', main: false, ...x });
  // a question about cancelling ("ยกเลิก") is not an answer to when it ends ("เลิก")
  const faq = [{ q: 'ถ้าตอบรับแล้วต้องยกเลิก ทำอย่างไร', a: 'ทักเราได้เลย', qEn: 'What if I need to cancel?', aEn: 'Just send us a message' }];
  const invite = { endTime: '14:30', faq, schedule: [stop('08:00', 'ต้อนรับแขก', 'Welcome'), stop('09:39', 'พิธีรดน้ำ', 'Water blessing', { main: true }), stop('12:00', 'เลี้ยงอาหาร', 'Lunch')] };
  const ics = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20271027T010000Z\r\nDTEND:20271027T073000Z\r\nEND:VEVENT\r\nEND:VCALENDAR';
  const seen = `document.body.innerText.replace(/\\u2060/g, '')`, old = `(${seen}.match(/.{0,30}(13[:.]00|\\b1 ?pm).{0,12}/g) || []).join(' | ')`;
  const google = `new URL(document.querySelector('#essCard a[href*="calendar.google"]').href).searchParams.get('dates')`;
  const off = await fakeDb(s, { invite_content: { ok: true, invite }, wedding_ics: ics });
  for (const l of ['th', 'en']) {
    await s.goto(base + '/rsvp/?k=smoketest&lang=' + l + '#essentials'); await sleep(1500);
    await s.evaluate(`document.querySelectorAll('#faqList details').forEach(d => { d.open = true; })`);
    const ess = await text(s, '#essCard .ess-time'); if (!/08:00/.test(ess) || !/14:30/.test(ess)) fail('times ' + l, 'the essentials say ' + ess);
    const last = await text(s, '#tl li:last-child'); if (!/14:30/.test(last)) fail('times ' + l, 'the last stop does not say until when: ' + last);
    const faq = await text(s, '#faqList .qa'); if (!/14:30/.test(faq)) fail('times ' + l, 'no answer to when it ends: ' + faq.slice(0, 160));
    const o = await s.evaluate(old); if (o) fail('times ' + l, 'the old end is still on the page: ' + o);
    const d = await s.evaluate(google); if (d !== '20271027T010000Z/20271027T073000Z') fail('times ' + l, 'Google Calendar gets ' + d);
    await s.check('times ' + l);
  }
  // an iPhone opens a calendar file only from a real address: with times of the couple's own that is the database, also on the thank-you card
  const ua = await s.evaluate('navigator.userAgent');
  await s.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
  await s.goto(base + '/rsvp/?k=smoketest&g=smokeguest1&lang=en#rsvp'); await sleep(1900);
  const real = u => u && !u.download && /\/rest\/v1\/rpc\/wedding_ics\?/.test(u.href) && /[?&]p_start=08%3A00(&|$)/.test(u.href) && /[?&]p_end=14%3A30(&|$)/.test(u.href);
  const link = q => s.evaluate(`(a => a && ({ href: a.href, download: a.hasAttribute('download') }))(document.querySelector('${q}'))`);
  const a = await link('#essCard a[data-ics]'); if (!real(a)) fail('times iPhone', 'the calendar button leads to ' + JSON.stringify(a));
  await s.evaluate(`(() => { const f = document.getElementById('form'), hit = q => f.querySelector(q).click(); hit('[name=rsvp][value=yes]'); f.requestSubmit(); document.getElementById('name').value = 'Smoke Guest'; hit('[name=dietOpt][value=none]'); f.requestSubmit(); hit('#consent'); f.requestSubmit(); })()`);
  for (let i = 0; i < 40 && !(await s.evaluate(`!document.getElementById('thanks').hidden`)); i++) await sleep(100);
  const b = await link('#thanks a[data-ics]'); if (!real(b)) fail('times iPhone', 'on the thank-you card it leads to ' + JSON.stringify(b));
  await s.check('times iPhone'); await off();
  // before the database can do that (or with no line), the file made on the phone stays
  const off2 = await fakeDb(s, { invite_content: { ok: true, invite } });
  await s.goto(base + '/rsvp/?k=smoketest&lang=en#essentials'); await sleep(1900);
  const c = await link('#essCard a[data-ics]'); if (!c || !c.download || !c.href.startsWith('blob:')) fail('times iPhone', 'without the database’s file the button leads to ' + JSON.stringify(c));
  await off2(); await s.send('Emulation.setUserAgentOverride', { userAgent: ua });
  // an end that lies before the last item is left out
  const off3 = await fakeDb(s, { invite_content: { ok: true, invite: { ...invite, endTime: '11:00' } } });
  await s.goto(base + '/rsvp/?k=smoketest&lang=en&early=1#essentials'); await sleep(1500);
  const w = await text(s, '#essCard .ess-time') + await text(s, '#tl li:last-child'); if (/11:00/.test(w)) fail('times', 'it ends before its own last item: ' + w);
  const g = await s.evaluate(google); if (g !== '20271027T010000Z/20271027T070000Z') fail('times', 'without an end the calendar entry should run two hours past the last item, it is ' + g);
  await off3();
  // the game counts down to the same start
  const off4 = await fakeDb(s, { get_game: { ok: true, game: { open: false, questions: [] } } });
  await s.goto(base + '/game/'); await s.evaluate(`localStorage.setItem('inv-content:smoketest', ${JSON.stringify(JSON.stringify(invite))})`);
  await s.goto(base + '/game/?k=smoketest&lang=en'); await sleep(900);
  const left = await s.evaluate(`[...document.querySelectorAll('#cd b')].map(b => +b.textContent).join()`), ms = Date.parse('2027-10-27T08:00:00+07:00') - Date.now();
  const near = [0, 6e4].map(x => [Math.floor((ms + x) / 864e5), Math.floor((ms + x) / 36e5) % 24, Math.floor((ms + x) / 6e4) % 60].join()); if (!near.includes(left)) fail('times game', `counts down ${left}, the first item is ${near[0]} away`);
  await s.evaluate(`localStorage.removeItem('inv-content:smoketest')`); await off4();
  // the app: one field, in the day plan and in the card's schedule
  await demo(s, base); await page(s, 'day');
  await s.evaluate(`document.querySelector('main [data-act="endTime"]')?.click()`); await sleep(300);
  const was = await s.evaluate(`document.getElementById('f_end')?.value`); if (was !== '13:00') fail('times #day', 'the end should start from what the card says now, it is ' + was);
  if (was) {
    await fill(s, { end: '05:00' }); if (!(await s.evaluate(`document.getElementById('f_end')?.getAttribute('aria-invalid') === 'true'`))) fail('times #day', 'takes an end before the last item');
    await fill(s, { end: '14:30' });
  }
  if (!/14:30/.test(await text(s, '[data-act="endTime"]'))) fail('times #day', 'the day plan does not show the new end');
  await page(s, 'invite'); await s.evaluate(`document.querySelector('[data-act="invEdit"][data-id="sched"]').click()`); await sleep(300);
  if (!/14:30/.test(await text(s, '.modal'))) fail('times #invite', 'the card’s schedule does not show the new end'); await s.check('times app');
  if ((await s.evaluate(`JSON.parse(localStorage.getItem('inv-content:preview') || '{}').invite?.endTime`)) !== '14:30') fail('times app', 'the card does not get the new end');
  await s.evaluate(`document.querySelector('#modal-root [data-close]')?.click()`); await s.evaluate(`localStorage.removeItem('inv-content:preview')`);
}

// "Save the date": a short card for the months before the invitation is ready, at the very links the invitation will have. The couple turn it on and off in
// the app (settings.invite.save) and the database's answer decides, also when it comes late. It gives the names, the day, the place and a calendar entry for
// the whole day; the times are still a draft, so it names none, and there is nothing to reply to yet.
async function savedate(s, base) {
  const SHORT = 'cover,essentials,closing', parts = () => s.evaluate(`[...document.querySelectorAll('#cover, main > section, #closing, #rsvpBar')].filter(e => e.getClientRects().length).map(e => e.id).join()`);
  const seen = `document.body.innerText.replace(/\\u2060/g, '').replace(/\\s+/g, ' ')`;
  const until = async (is, n = 60) => { for (let i = 0; i < n && !is(await parts().catch(() => '')); i++) await sleep(150); return parts(); };
  const fresh = async () => { await s.goto(base + '/welcome/?demo=1'); await s.evaluate('sessionStorage.clear(), localStorage.clear()'); s.clear(); };
  await fresh();
  const card = { invite_content: { ok: true, invite: { save: true, endTime: '14:30' } }, guest_card: { ok: true, name: 'Smoke Guest', plusMax: 1 } };
  let off = await fakeDb(s, card);
  for (const l of ['th', 'en']) {
    const w = 'savedate ' + l; await s.goto(base + '/rsvp/?k=smoketest&g=smokeguest1&lang=' + l + '#cover'); await sleep(2600);
    const p = await parts(); if (p !== SHORT) fail(w, 'the card has ' + p);
    const t = await s.evaluate(seen);
    if (!/save the date/i.test(t)) fail(w, 'it does not say what it is');
    if (!/RARIN/.test(t) || !/Smoke Guest/.test(t)) fail(w, 'the place or the guest’s name is missing');
    if (!(l === 'th' ? /ช่วงเช้า/ : /morning/i).test(t)) fail(w, 'it does not say which part of the day');
    const early = t.match(/.{0,24}\b\d{1,2}[:.]\d{2}\b.{0,12}|.{0,12}(Kindly reply|กรุณาตอบรับ).{0,20}/g); if (early) fail(w, 'too early for this: ' + early.join(' | '));
    if (!(l === 'th' ? /ลิงก์เดิม/ : /same link/i).test(t)) fail(w, 'it does not say that the invitation follows at this link');
    const dates = await s.evaluate(`[...document.querySelectorAll('a[href*="calendar.google"]')].filter(a => a.getClientRects().length).map(a => new URL(a.href).searchParams.get('dates')).join()`);
    if (!dates || dates.split(',').some(d => d !== '20271027/20271028')) fail(w, 'Google Calendar gets ' + (dates || 'nothing'));
    const dead = await s.evaluate(`[...document.querySelectorAll('a[href^="#"]')].filter(a => a.getClientRects().length && a.hash.length > 1 && !document.querySelector(a.hash)?.getClientRects().length).map(a => a.hash + ' ' + a.textContent.trim()).join(' | ')`); if (dead) fail(w, 'links to what is not on this card: ' + dead);
    if (l === 'en') await noThai(s, w);
    const told = await s.evaluate(`__sent.map(x => x[0]).join()`); if (/card_open/.test(told)) fail(w, 'the couple’s list would say this guest has opened the invitation'); if (!/guest_card/.test(told)) fail(w, 'the guest’s name was never asked for');
    await s.check(w);
  }
  // the couple's own preview is laid out like the guest's card: no notice above it, so nothing may move up under the top bar
  const roses = () => s.evaluate(`(b => [...document.querySelectorAll('.hero-fl.fl-a, .hero-gs.gs-a')].map(e => Math.round(document.getElementById('cover').offsetTop + e.offsetTop - b)).join())(document.getElementById('topbar').offsetHeight)`), real = await roses();
  await s.goto(base + '/rsvp/?pv=1&save=1&lang=en#cover'); await sleep(900); const shown = await roses(); if (shown !== real) fail('savedate preview', `the roses stand ${shown} px below the top bar, on a guest’s link ${real}`);
  // the envelope and the pop-up card do not promise an invitation either
  for (const l of ['th', 'en']) {
    await s.evaluate('sessionStorage.clear()'); await s.goto(base + '/rsvp/?k=smoketest&g=smokeguest1&lang=' + l); await sleep(1500);
    await s.evaluate(`document.getElementById('envOpen')?.click()`); for (let i = 0; i < 70 && !(await s.evaluate(`!!document.querySelector('#puUi.on')`)); i++) await sleep(100);
    const env = await s.evaluate(`(e => e ? [e.textContent, ...[...e.querySelectorAll('[aria-label]')].map(x => x.getAttribute('aria-label')), document.title].join(' ').replace(/\\u2060/g, '').match(/.{0,20}(เชิญ|invit).{0,20}/gi)?.join(' | ') || '' : 'no envelope')(document.getElementById('env'))`);
    if (env) fail('savedate envelope ' + l, 'says ' + env); await s.check('savedate envelope ' + l);
  }
  // the wedding day and the days after are never a save-the-date
  for (const [q, cls] of [['day=09:30', 'dayof'], ['after=1', 'after']]) { await s.goto(base + '/rsvp/?k=smoketest&lang=en&' + q + '#cover'); await sleep(1200); const c = await s.evaluate('document.body.className'); if (/\bsave\b/.test(c) || !c.includes(cls)) fail('savedate ' + q, 'the page is ' + c); }
  await s.check('savedate on the day and after');
  // an iPhone gets the file of the whole day, from a real address
  const ua = await s.evaluate('navigator.userAgent');
  await s.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
  await s.goto(base + '/rsvp/?k=smoketest&lang=en&ios=1#cover'); await sleep(1900);
  for (const q of ['#heroCta a.cta', '#essCard a[data-ics]']) { const a = await s.evaluate(`(a => a ? a.getAttribute('href') + (a.hasAttribute('download') ? ' (download)' : '') : 'nothing')(document.querySelector('${q}'))`); if (a !== 'save-the-date.ics') fail('savedate iPhone', q + ' leads to ' + a); }
  await s.check('savedate iPhone'); await s.send('Emulation.setUserAgentOverride', { userAgent: ua }); await off();
  // the couple have moved on to the invitation: the old address says save=1, the database does not, so the guest gets the invitation and can reply
  await fresh(); off = await fakeDb(s, { invite_open: { ok: true, k: 'smoketest', g: '', l: 'smokegen1', invite: {} } });
  await s.goto(base + '/rsvp/?i=smokeguest1&lang=en&save=1#cover'); await sleep(1500);
  if (!/\brsvp\b/.test(await parts())) fail('savedate moved on', 'the old link still opens ' + await parts()); await s.check('savedate moved on'); await off();
  // the same with an answer that comes after the card has been drawn, both ways round
  for (const [label, q, invite, is] of [['late: on', '', { save: true }, p => p === SHORT], ['late: off', '&save=1', {}, p => /\brsvp\b/.test(p)]]) {
    await fresh(); off = await fakeDb(s, { invite_open: { ok: true, k: 'smoketest', g: '', l: 'smokegen1', invite } }, 3700);
    await s.goto(base + '/rsvp/?i=smokeguest1&lang=en' + q + '#cover'); const p = await until(is); if (!is(p)) fail('savedate ' + label, 'the card stays as it was drawn: ' + p);
    await s.check('savedate ' + label); await off();
  }
  // "share this card" hands out the general link of the short card
  await fresh(); off = await fakeDb(s, { invite_open: { ok: true, k: 'smoketest', g: 'smokeguest1', l: 'smokegen1', invite: { save: true } } });
  await s.goto(base + '/rsvp/?i=smokeguest1&lang=en#cover'); await sleep(1500);
  const given = await s.evaluate(`(async () => { let u = {}; Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { u = d; } }); document.getElementById('shareBtn').click(); await new Promise(r => setTimeout(r, 100)); return JSON.stringify([u.url, u.title, u.text]); })()`);
  if (!/\/moth-mon\/save\/en\/\?smokegen1"/.test(given) || /invit/i.test(given)) fail('savedate share', 'gives away ' + given); await s.check('savedate share'); await off();
  // the app: one switch on the invitation page. While it is on, what the couple send is the short card, and nobody counts as invited
  await fresh(); await demo(s, base); await page(s, 'invite'); const w = 'savedate app', link = () => text(s, '.inv-share .lkc-u'), copy = () => s.evaluate(`JSON.parse(localStorage.getItem('inv-content:preview') || '{}').invite?.save`);
  const pick = v => s.evaluate(`(o => o ? +o.textContent.replace(/\\D/g, '') : -1)(document.querySelector('select[data-ui="gsent"] option[value="${v}"]'))`);
  if (/\/save\//.test(await link())) fail(w, 'the short card is on before anybody asked for it');
  await page(s, 'guests'); const invited = await pick('sent'); await page(s, 'invite');
  await s.evaluate(`document.querySelector('[data-act="saveDate"][data-id="on"]')?.click()`); await sleep(350);
  if (invited > 0 && !(await s.evaluate(`!!document.getElementById('cyes')`))) fail(w, 'takes the reply form away from guests who have the invitation without asking'); await s.evaluate(`document.getElementById('cyes')?.click()`); await sleep(900);
  if (!/moth-mon\/save\/\?/.test(await link())) fail(w, 'the link to hand out is ' + await link());
  if (!/save the date/i.test(await text(s, '.inv-share .lkc b'))) fail(w, 'a chat would show ' + await text(s, '.inv-share .lkc b'));
  if (!/save the date/i.test(await text(s, '.inv-share .mini'))) fail(w, 'the small card still shows the invitation');
  if (await copy() !== true) fail(w, 'the card does not hear of it'); await s.check(w + ' on');
  await page(s, 'guests'); const left = await pick('unsaved');
  await s.evaluate(`document.querySelector('[data-act="guestCard"]').click()`); await sleep(400);
  const msg = await s.evaluate(`document.getElementById('gc_msg')?.value || ''`); if (!/moth-mon\/save\//.test(msg) || /ตอบรับ|RSVP/.test(msg)) fail(w, 'the message to a guest: ' + msg.replace(/\s+/g, ' '));
  await s.evaluate(`document.getElementById('gc_mark')?.click()`); await sleep(300); await s.check(w + ' guest'); await s.evaluate(`document.querySelector('#modal-root [data-close]')?.click()`); await sleep(500);
  if (left < 1 || await pick('unsaved') !== left - 1) fail(w, `guests still to be told: ${left} before, ${await pick('unsaved')} after one was sent`);
  if (await pick('sent') !== invited) fail(w, 'telling a guest the day counts as sending the invitation');
  await page(s, 'invite'); await s.evaluate(`document.querySelector('[data-act="saveDate"][data-id="off"]')?.click()`); await sleep(900);
  if (/\/save\//.test(await link()) || await copy() === true) fail(w, 'the short card stays after it was turned off'); await s.check(w + ' off'); await s.evaluate('localStorage.clear()');
}

// moth-mon/?<code> and moth-mon/en/?<code>: on to the invitation in that language, with whatever else the address carried. The database
// is blocked here, so this is also what a guest gets on a broken line: the card still opens.
async function links(s, base) {
  for (const [label, from, to] of [['TH', '/moth-mon/?smoketest1&pv=1#rsvp', '/rsvp/?i=smoketest1&lang=th&pv=1#rsvp'], ['EN', '/moth-mon/en/?smoketest1&fbclid=x&pv=1', '/rsvp/?i=smoketest1&lang=en&fbclid=x&pv=1'],
    ['TH', '/moth-mon/save/?smoketest1&pv=1#cover', '/rsvp/?i=smoketest1&lang=th&save=1&pv=1#cover'], ['EN', '/moth-mon/save/en/?smoketest1&fbclid=x&pv=1', '/rsvp/?i=smoketest1&lang=en&save=1&fbclid=x&pv=1']]) {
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

// The quiz in the guest's own language. The couple may write a question in English too: a guest who opens the game in English gets those words on every
// screen, alone or in the live room, and no Thai at all. A question about the wide world is not answered with "you really do know us", and the app
// offers ready questions about the two of them, in both languages, that only need the right answer tapped.
async function quiz(s, base) {
  const Q = [
    { id: 'q1', who: 'false', q: 'แมงมุมมีกี่ขา', choices: ['6 ขา', '8 ขา'], qEn: 'How many legs does a spider have?', choicesEn: ['Six', 'Eight'], about: 'gk' },
    { id: 'q2', who: 'false', q: 'เดตแรกของเราไปที่ไหน', choices: ['ทะเล', 'ร้านกาแฟ'], qEn: 'Where was our first date?', choicesEn: ['The beach', 'A café'] },
    { id: 'q3', who: 'true', q: 'ใครขี้งอนกว่ากัน', choices: ['A', 'B'], qEn: 'Who sulks more?' }];
  const bare = x => { const { qEn, choicesEn, ...o } = x; return o; }, head = { ok: true, open: true, nameA: 'Mon', nameB: 'Moth' };
  const G = { ...head, title: 'ทายใจเราสองคน', titleEn: 'The Moth & Mon quiz', prize: 'บัตรกำนัล 3 รางวัล', prizeEn: 'Three gift vouchers', questions: Q };
  const right = { ok: true, choice: 1, answer: 1, correct: true, note: 'เกร็ดภาษาไทย', noteEn: 'A story in English' }, off0 = { ok: true, on: false, now: 0 };
  // one play through all questions with the second answer each time; gives back what the guest read on the way
  const play = async (where, lang) => {
    await s.goto(base + '/game/?k=smoketest&lang=' + lang); await s.evaluate('sessionStorage.clear(), localStorage.clear()'); await s.goto(base + '/game/?k=smoketest&lang=' + lang + '&again=1'); await sleep(900);
    const r = { intro: await text(s, '#view'), q: [], fb: [] }; if (lang === 'en') await noThai(s, where + ' intro');
    await s.evaluate(`document.getElementById('pn').value = 'Smoke', document.getElementById('nf').requestSubmit()`); await sleep(500);
    for (let i = 0; i < 3; i++) {
      r.q.push(await text(s, '#qt, .opt .ot')); if (lang === 'en' && where !== 'quiz without English') await noThai(s, where + ' question ' + (i + 1));
      await s.evaluate(`document.querySelectorAll('.opt')[1].click(), document.getElementById('go').click()`); await sleep(500);
      r.fb.push(await text(s, '#fb')); if (lang === 'en' && where !== 'quiz without English') await noThai(s, where + ' answer ' + (i + 1));
      await s.evaluate(`document.getElementById('go').click()`); await sleep(600);
    }
    await sleep(900); r.end = await text(s, '#view'); if (lang === 'en') await noThai(s, where + ' result'); await s.check(where); return r;
  };
  const db = g => fakeDb(s, { get_game: g, game_answer: right, submit_game: { ok: true, score: 3, total: 3, rank: 1 }, game_board: [], game_live: off0 });

  let off = await db(G);
  const en = await play('quiz EN', 'en');
  if (!/The Moth & Mon quiz/.test(en.intro) || !/Three gift vouchers/.test(en.intro)) fail('quiz EN', 'the couple’s English name and prize are missing: ' + en.intro.slice(0, 160));
  if (!/spider/.test(en.q[0]) || !/Eight/.test(en.q[0]) || !/first date/.test(en.q[1]) || !/A café/.test(en.q[1]) || !/sulks/.test(en.q[2])) fail('quiz EN', 'questions are not in English: ' + en.q.join(' / '));
  if (/know us/.test(en.fb[0])) fail('quiz EN', 'a spider question is answered with ' + en.fb[0]);
  if (!/know us/.test(en.fb[1]) || !/A story in English/.test(en.fb[1])) fail('quiz EN', 'after a question about the couple: ' + en.fb[1]);
  const th = await play('quiz TH', 'th');
  if (!/ทายใจเราสองคน/.test(th.intro.replace(/\u2060/g, '')) || !/แมงมุม/.test(th.q[0].replace(/\u2060/g, '')) || /spider/.test(th.q[0])) fail('quiz TH', 'the Thai page lost its own words: ' + th.q[0]);
  await off();
  // nothing in English yet: the page's own words stay English, and the question itself is marked as Thai for screen readers
  off = await db({ ...head, title: G.title, prize: G.prize, questions: Q.map(bare) });
  const none = await play('quiz without English', 'en'); if (!/แมงมุม/.test(none.q[0].replace(/\u2060/g, ''))) fail('quiz without English', 'no question at all: ' + none.q[0]);
  await off();
  // only questions about the wide world: no word about knowing the couple anywhere
  off = await db({ ...G, title: '', titleEn: '', questions: Q.map(x => ({ ...x, who: 'false', about: 'gk', choices: Q[1].choices, choicesEn: Q[1].choicesEn })) });
  const gk = await play('quiz general', 'en'); if (/two of us|know us!|Soulmate|our story/.test(gk.intro + gk.end)) fail('quiz general', 'talks about the couple: ' + (gk.intro + ' … ' + gk.end).match(/.{0,40}(two of us|know us!|Soulmate|our story).{0,30}/)[0]);
  await off();
  // the live room, a question and its answer
  const room = { ok: true, on: true, session: 'smoke', i: 0, n: 3, secs: 20, joined: 4, answered: 1, title: G.title, titleEn: G.titleEn, prize: G.prize, prizeEn: G.prizeEn, nameA: 'Mon', nameB: 'Moth', q: Q[0], me: { name: 'Smoke', points: 0, score: 0, rank: 1, choice: null } };
  for (const ph of ['q', 'reveal']) {
    const now = Date.now(); off = await fakeDb(s, { get_game: G, game_live: { ...room, phase: ph, now, t0: now - 1000, t1: now + 19000, ...(ph === 'reveal' ? { answer: 1, note: right.note, noteEn: right.noteEn, dist: [1, 2], top: [], me: { ...room.me, choice: 1, pts: 800 } } : {}) } });
    await s.goto(base + '/game/?k=smoketest&lang=en&room=' + ph); await sleep(1200); await noThai(s, 'quiz live ' + ph);
    const t = await text(s, '#view'); if (!(ph === 'q' ? /spider/ : /Eight.*A story in English/).test(t)) fail('quiz live ' + ph, 'the English words are missing: ' + t.slice(0, 200)); await s.check('quiz live ' + ph); await off();
  }

  // in the app: English beside each question, what is still missing, and ready questions about the two of them
  await demo(s, base); await page(s, 'game');
  const count = () => s.evaluate(`document.querySelectorAll('.gq > li').length`), before = await count();
  await s.evaluate(`document.querySelector('.gq [data-act="editQ"]').click()`); await sleep(300);
  if (!(await s.evaluate(`!!document.getElementById('f_qEn')`))) { fail('quiz #game', 'no place for a question in English'); await s.evaluate(`document.querySelector('#modal-root [data-close]')?.click()`); }
  else { await fill(s, { q: 'ใครเป็นคนบอกรักก่อน', qEn: 'Who said it first?', note: 'คืนปีใหม่', noteEn: 'On New Year’s Eve' }); await s.evaluate(`document.querySelector('.gq [data-act="editQ"]').click()`); await sleep(300);
    const kept = await s.evaluate(`['qEn', 'noteEn'].map(k => document.getElementById('f_' + k).value).join('|')`); if (kept !== 'Who said it first?|On New Year’s Eve') fail('quiz #game', 'the English was not kept: ' + kept); await s.evaluate(`document.querySelector('#modal-root [data-close]').click()`); await sleep(300); }
  if (!(await s.evaluate(`(b => b && (b.click(), true))(document.querySelector('main [data-act="qDrafts"]'))`))) { fail('quiz #game', 'no ready questions about the couple'); return; }
  await sleep(400); await s.check('quiz ready questions');
  // two "who" questions, one with a listed answer, one with an answer of their own
  await s.evaluate(`(() => { const m = document.querySelector('.modal'), who = [...m.querySelectorAll('[data-qb="who"]')], any = [...m.querySelectorAll('[data-qb="pick"]')]; who[0].querySelectorAll('[data-a]')[1].click(); who[1].querySelectorAll('[data-a]')[0].click(); any[0].querySelectorAll('[data-a]')[2].click();
    any[1].querySelector('[data-own]').click(); const [t, e] = any[1].querySelectorAll('input'); t.value = 'ร้านหนังสือ'; e.value = 'A bookshop'; [t, e].forEach(x => x.dispatchEvent(new Event('input', { bubbles: true }))); })()`);
  const add = await text(s, '#qbAdd'); if (!/4/.test(add)) fail('quiz ready questions', 'the button does not count four: ' + add);
  await s.check('quiz ready questions filled in'); await s.evaluate(`document.getElementById('qbAdd').click()`); await sleep(600);
  const after = await count(); if (after !== before + 4) fail('quiz ready questions', `${after - before} questions were added, not 4`);
  const list = await text(s, '.gq > li:nth-last-child(-n+4)'); if (!/ร้านหนังสือ/.test(list)) fail('quiz ready questions', 'their own answer is not the right answer: ' + list);
  await s.evaluate(`document.querySelector('.gq > li:last-child [data-act="editQ"]').click()`); await sleep(300);
  const own = await s.evaluate(`[...document.querySelectorAll('#mform input')].map(e => e.value).join('|')`); if (!/A bookshop/.test(own)) fail('quiz ready questions', 'the English of their own answer is missing: ' + own);
  await s.evaluate(`document.querySelector('#modal-root [data-close]').click()`); await sleep(300); await s.check('quiz app');
}

// The morning ceremony: who carries which tray, who stands at the gates, who pours first, which group is photographed next. A ready list asks only for
// names, and keeps its order on the page, on paper and on the helpers' page.
async function morning(s, base) {
  await ownDemo(s, base, 800000); await page(s, 'day');
  const tab = async k => { await s.evaluate(`document.querySelector('#morning [data-id="morn:${k}"]')?.click()`); await sleep(350); };
  const rows = k => s.evaluate(`[...document.querySelectorAll('#morning [data-list="${k}"] li')].map(e => e.textContent.replace(/\\s+/g, ' ').trim())`);
  const press = async (act, id) => { await s.evaluate(`document.querySelector('#morning [data-act="${act}"]${id ? `[data-id="${id}"]` : ''}')?.click()`); await sleep(450); };
  if (!(await s.evaluate(`!!document.querySelector('#morning')`))) return fail('morning', 'the day page has no lists for the ceremony');
  if (await s.evaluate(`document.querySelectorAll('#morning li').length`)) fail('morning', 'starts with rows nobody asked for');
  await s.check('morning empty');
  await press('mornStart');
  for (const [t, k, first] of [['khanmak', 'khanmak', [/เถ้าแก่/, /เจ้าบ่าว.*ธูปเทียนแพ/, /ต้นกล้วย.*ต้นอ้อย/, /ขันหมากเอก.*ขันหมากโท/, /แหวน/, /สินสอด/]], ['gate', 'gate', [/ประตูชัย/, /ประตูเงิน/, /ประตูทอง/]],
    ['water', 'water', [/ประธาน/, /พ่อแม่เจ้าสาว/, /พ่อแม่เจ้าบ่าว/]], ['water', 'helper', [/พิธีกร/, /ส่งสังข์/, /เติมน้ำ/]], ['group', 'group', [/พ่อแม่/, /ครอบครัวเจ้าสาว/, /ครอบครัวเจ้าบ่าว/]]]) {
    await tab(t); const l = await rows(k), bad = first.findIndex((re, i) => !re.test(l[i] || ''));
    if (bad >= 0) fail('morning ' + k, `row ${bad + 1} of the ready list reads: ${l[bad] || 'nothing'}`);
    await s.check('morning ' + k);
  }
  // names: one box per row; two names typed on two lines become one line, and nothing typed is taken for HTML
  await tab('khanmak'); const start = await rows('khanmak');
  if (!start.every(r => /ยังไม่มีชื่อ/.test(r))) fail('morning', 'a row without a name does not say so');
  await press('mornNames', 'khanmak');
  const boxes = await s.evaluate(`document.querySelectorAll('#mform textarea').length`); if (boxes !== start.length) fail('morning names', `${boxes} boxes for ${start.length} rows`);
  await s.check('morning names');
  await s.evaluate(`(() => { const b = document.querySelectorAll('#mform textarea'); if (!b.length) return; b[0].value = 'ลุงสมชาย'; b[2].value = 'เอ\\n<i>บี</i>, '; document.getElementById('mform').requestSubmit(); })()`); await sleep(500);
  const named = await rows('khanmak');
  if (!/ลุงสมชาย/.test(named[0]) || !/เอ, <i>บี<\/i>(?!,)/.test(named[2] || '')) fail('morning names', `the rows read: ${named[0]} / ${named[2]}`);
  if (!new RegExp(`(^|\\D)2 จาก ${start.length}(\\D|$)`).test(await text(s, '#morning'))) fail('morning names', 'does not say that 2 of ' + start.length + ' rows have their people');
  // one row: its form changes the words and the place in the list, the others keep their order
  await s.evaluate(`document.querySelectorAll('#morning [data-list="khanmak"] [data-act="mornEdit"]')[4]?.click()`); await sleep(400);
  if ((await s.evaluate(`document.getElementById('f_at')?.value`)) !== '5') fail('morning row', 'does not say that this is the fifth row');
  await s.check('morning row');
  await fill(s, { title: 'พานแหวนเพชร', at: '2' });
  const moved = await rows('khanmak');
  if (moved.length !== start.length || !/ลุงสมชาย/.test(moved[0]) || !/พานแหวนเพชร/.test(moved[1]) || !/ธูปเทียนแพ/.test(moved[2]) || !/เอ,/.test(moved[3])) fail('morning order', 'after moving row 5 to place 2: ' + moved.slice(0, 5).join(' / '));
  await press('mornNew', 'khanmak');
  if (await s.evaluate(`!!document.querySelector('.modal [data-del]')`)) fail('morning add', 'a row that does not exist yet can be deleted');
  await fill(s, { title: 'วงกลองยาว', owner: 'วงบ้านสวน' });
  const more = await rows('khanmak'); if (!/วงกลองยาว.*วงบ้านสวน/.test(more[start.length] || '')) fail('morning add', 'the new row is not at the end: ' + more.at(-1));
  await s.evaluate(`document.querySelectorAll('#morning [data-list="khanmak"] [data-act="mornEdit"]')[1]?.click()`); await sleep(400);
  await s.evaluate(`document.querySelector('.modal [data-del]')?.click()`); await sleep(150); await s.evaluate(`document.querySelector('.modal [data-yes]')?.click()`); await sleep(500);
  if (/พานแหวนเพชร/.test((await rows('khanmak')).join())) fail('morning delete', 'the row is still there');
  await s.evaluate(`[...document.querySelectorAll('#toasts button')].pop()?.click()`); await sleep(500);
  if (!/พานแหวนเพชร/.test((await rows('khanmak'))[1] || '')) fail('morning undo', 'undo did not bring the row back to its place');
  // on paper: all five lists on their own sheet, and as a part of the run sheet of the day; long words go on to the next line, inside their own box
  for (const [type, v] of [['schedule', { title: 'พิธีสงฆ์', time: '07:09', owner: 'คุณน้าสมศรีและคุณอาวิเชียร', note: 'นิมนต์พระ 9 รูป เตรียมอาสนะ ภัตตาหาร ปิ่นโต ปัจจัย และรถรับส่ง ทีมงานถึงก่อนเวลาอย่างน้อยหนึ่งชั่วโมง' }], ['place', { title: 'RARIN', link: 'https://maps.app.goo.gl/' + 'SmokeTestAddress'.repeat(9) }]]) {
    await s.evaluate(`document.querySelector('main [data-act="newWday"][data-id="${type}"]').click()`); await sleep(300); await fill(s, v);
  }
  await s.evaluate('window.print = () => {}');
  for (const act of ['printMorn', 'printRun']) {
    await s.evaluate(`document.querySelector('main [data-act="${act}"]')?.click()`); await sleep(300); await onPaper(s, 'morning ' + act);
    const paper = await text(s, '#printArea'), miss = ['ขบวนขันหมาก', 'ประตูเงินประตูทอง', 'ลำดับคนรดน้ำ', 'คนช่วยในพิธี', 'คิวถ่ายรูปหมู่', 'ลุงสมชาย', 'วงบ้านสวน'].filter(t => !paper.includes(t));
    if (miss.length) fail('morning ' + act, 'not on the paper: ' + miss.join(', '));
    await s.evaluate(`window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').innerHTML = ''`);
  }
  // the helpers' page: the same lists in their order, no heading without rows, and no part at all when there are none
  const who = { ok: true, nameA: 'Mon', nameB: 'Moth', weddingDate: '2027-10-27', note: '', vendors: [] }, T = '/team/?t=' + 'x'.repeat(24);
  const day = [['khanmak', '02', 'เจ้าบ่าวและพ่อแม่', ''], ['khanmak', '01', 'เถ้าแก่', 'ลุงสมชาย'], ['schedule', '08:09', 'แห่ขันหมาก', 'พิธีกร'], ['gate', '01', 'ประตูชัย', 'นุ่น, ฝน']].map(([type, time, title, owner]) => ({ type, time, title, owner, note: '' }));
  let off = await fakeDb(s, { team_sheet: { ...who, wday: day } }); await s.goto(base + T); await sleep(600);
  const sec = await text(s, '#morning'); if (!/ขบวนขันหมาก.*เถ้าแก่.*ลุงสมชาย.*เจ้าบ่าวและพ่อแม่.*ประตูเงินประตูทอง.*ประตูชัย.*นุ่น, ฝน/.test(sec)) fail('morning team', 'the helpers read: ' + (sec || 'nothing'));
  if (/ลำดับคนรดน้ำ|คิวถ่ายรูปหมู่/.test(sec)) fail('morning team', 'a heading with nothing under it');
  if (/เถ้าแก่/.test(await text(s, '#tl'))) fail('morning team', 'a row of the ceremony stands in the timeline');
  await s.check('morning team'); await off();
  off = await fakeDb(s, { team_sheet: { ...who, wday: [day[2]] } }); await s.goto(base + T); await sleep(600);
  if (await s.evaluate(`(e => !!e && e.getBoundingClientRect().height > 0)(document.querySelector('#morning'))`)) fail('morning team', 'an empty part is shown'); await off();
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
  const groups = [['app', app], ['names', names], ['money', money], ['plan', planning], ['wall', wall], ['venue', venue], ['rsvp', rsvp], ['reply', reply], ['times', times], ['morning', morning], ['savedate', savedate], ['links', links], ['game', game], ['quiz', quiz], ['team', team], ['desk', desk], ['screens', screens]].filter(([g]) => want(g));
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
