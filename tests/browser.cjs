// Run a throwaway copy of the real static page in Chrome. No npm dependencies.
'use strict';

const { spawnSync } = require('node:child_process');
const { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const chrome = process.env.CHROME_BIN ||
  (process.env.GITHUB_ACTIONS && process.platform === 'linux' ? 'google-chrome' : '');
if (!chrome) {
  console.log('Browser tests skipped. Set CHROME_BIN to a Chrome or Chromium executable to run them.');
  process.exit(0);
}

function exercise() {
  const $ = (selector) => {
    const element = document.querySelector(selector);
    if (!element) throw new Error('Missing element ' + selector);
    return element;
  };
  const click = (selector) => $(selector).click();
  const enter = (selector, value, event = 'input') => {
    const el = $(selector);
    el.value = value;
    el.dispatchEvent(new Event(event, { bubbles: true }));
  };
  let passed = 0;
  const check = (ok, message) => {
    if (!ok) throw new Error('Check ' + (passed + 1) + ' failed. ' + message);
    passed++;
  };
  const pinned = () => $('#pin').getAttribute('aria-pressed') === 'true';
  const ref = () => $('#baseline').textContent;
  const diff = () => $('#changes').textContent;
  const choice = () => $('.mood-card[aria-checked=true]');
  const move = key => {
    choice().focus();
    return choice().dispatchEvent(new KeyboardEvent('keydown', {key, bubbles:true, cancelable:true}));
  };
  check(!pinned() && !ref() && !diff(), 'empty reference');
  check($('#temperature').textContent === '72°' && $('#wind-unit').textContent === 'mph', 'base profile');
  click('#pin');
  check(pinned() && ref().includes('serene · 72°F · 4 mph · 18%'), 'pin original measurements');
  check(diff().includes('Choose another'), 'same reference and current mood');
  check(!move('ArrowRight') && choice().dataset.mood === 'chaotic', 'keyboard selection');
  check(document.activeElement === choice() && document.querySelectorAll('[role=radio][tabindex="0"]').length === 1, 'roving focus');
  check(diff().includes('+19°F · +22 mph') && diff().includes('+69 percentage points'), 'compare selected to pinned');
  click('#metric');
  check(ref().includes('22°C · 6 km/h') && diff().includes('+11°C · +36 km/h'), 'rounded metric change');
  check($('#temperature').textContent === '33°' && $('#wind').textContent === '42', 'metric current');
  $('#forecast').focus();
  click('#forecast');
  check(document.activeElement === $(innerWidth <= 780 ? '.forecast' : '#forecast'), 'mobile forecast focus');
  check(diff().includes('+36 km/h') && $('#metric').checked, 'generation preserves reference and units');
  move('End');
  check(choice().dataset.mood === 'wistful' && diff().includes('-6°C'), 'negative delta');
  move('ArrowDown');
  check(choice().dataset.mood === 'serene' && diff().includes('Choose another'), 'arrow wraps to reference');
  move('ArrowUp');
  check(choice().dataset.mood === 'wistful', 'backwards wraps');
  move('Home');
  check(choice().dataset.mood === 'serene', 'Home selects first');
  click('[data-mood="cozy"]');
  check(diff().includes('-2°C · -3 km/h') && diff().includes('-9 percentage points'), 'negative change in all values');
  click('#pin');
  check(!pinned() && !diff() && !ref(), 'unpin clears values');
  click('#pin');
  check(ref().includes('cozy · 20°C'), 'pin a new baseline');
  click('[data-mood="electric"]');
  const metric = diff();
  for (let i = 0; i < 100; i++) click('#metric');
  check(diff() === metric && ref().includes('cozy · 20°C'), 'repeated unit changes never compound');
  $('#metric').checked = false;
  $('#day').textContent = 'STALE';
  window.dispatchEvent(new Event('pageshow'));
  check($('#temp-unit').textContent === 'F' && ref().includes('68°F'), 'restored checkbox respected');
  check($('#day').textContent !== 'STALE', 'restored day refreshed');
  $('#day').textContent = '';
  document.dispatchEvent(new Event('visibilitychange'));
  check(document.hidden || $('#day').textContent.length > 0, 'day refreshed when visible');
  check(document.querySelectorAll('[aria-checked=true]').length === 1 && document.body.className === 'mood-electric', 'body and selection match');
  return passed;
}

function report() {
  try {
    const n = exercise();
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth + 1) {
      throw new Error('Page overflow. Width ' + root.clientWidth + ' content ' + root.scrollWidth);
    }
    if (window.firstPageError) throw new Error(window.firstPageError);
    window.parent.document.body.textContent = 'Checks passed ' + n + ' at ' + window.innerWidth;
  } catch (err) {
    window.parent.document.body.textContent = 'Check failure ' + encodeURIComponent(err.stack || err.message);
  }
}

const root = join(__dirname, '..');
const temp = mkdtempSync(join(tmpdir(), 'static-ui-'));
try {
  for (const file of ["forecast-core.js","app.js","style.css"]) {
    copyFileSync(join(root, file), join(temp, file));
  }
  const entry = join(temp, 'index.html');
  const html = readFileSync(join(root, 'index.html'), 'utf8')
    .replace('<head>', () => '<head><script>addEventListener("error", e => { window.firstPageError ||= e.message || "Script error"; });</script>')
    .replace('</body>', () => '<script>' + exercise + '\nwindow.addEventListener(\'load\', ' + report + ', { once: true });</script></body>');
  for (const width of [320,768,1280]) {
    // A desktop Chrome window may silently clamp 320px to 500px. A same-origin
    // inline frame gives the page the requested CSS viewport, even on a laptop.
    const escaped = html.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    const frame = '<!doctype html><meta charset="utf-8"><body><iframe width="' +
      width + '" height="900" srcdoc="' + escaped + '"></iframe></body>';
    writeFileSync(entry, width < 500 ? frame : html);
    const result = spawnSync(chrome, [
      '--headless', '--window-size=' + width + ',900', '--no-first-run', '--disable-background-networking', '--disable-sync',
      '--user-data-dir=' + join(temp, 'profile-' + width), '--dump-dom', pathToFileURL(entry).href,
    ], { encoding: 'utf8', timeout: 45000, maxBuffer: 8 * 1024 * 1024 });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error('Chrome exited early. ' + result.stderr.slice(-800));
    const output = result.stdout.match(/<body[^>]*>Checks passed (\d+) at (\d+)\s*<\/body>/);
    if (!output) {
      const error = result.stdout.match(/<body[^>]*>Check failure ([^<]*)<\/body>/);
      throw new Error(error ? decodeURIComponent(error[1].trim()) : 'No test result from Chrome');
    }
    if (Number(output[2]) !== width) {
      throw new Error('Expected viewport ' + width + 'px but got ' + output[2] + 'px');
    }
    console.log('Browser checks passed ' + output[1] + ' at ' + output[2] + 'px');
  }
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
