#!/usr/bin/env node
/**
 * Automated checks for the Causeway Studio chat widget.
 * Mocks the live sample-request endpoint so no production lead emails are sent.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = 4177;
const ARTIFACTS = process.env.ARTIFACTS_DIR || '/opt/cursor/artifacts';
const FORM_API = 'https://hlklugcwjhxhwfhbdrpv.supabase.co/functions/v1/sample-request';

function contentType(file) {
  if (file.endsWith('.html')) return 'text/html; charset=utf-8';
  if (file.endsWith('.css')) return 'text/css; charset=utf-8';
  if (file.endsWith('.js')) return 'text/javascript; charset=utf-8';
  if (file.endsWith('.svg')) return 'image/svg+xml';
  if (file.endsWith('.webp')) return 'image/webp';
  if (file.endsWith('.woff2')) return 'font/woff2';
  if (file.endsWith('.jpg')) return 'image/jpeg';
  if (file.endsWith('.png')) return 'image/png';
  if (file.endsWith('.json') || file.endsWith('.webmanifest')) return 'application/json';
  return 'application/octet-stream';
}

function startServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT)) {
      res.writeHead(403); res.end(); return;
    }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'content-type': contentType(file) });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

async function loadPuppeteer() {
  const require = createRequire(import.meta.url);
  try {
    return require('puppeteer-core');
  } catch {
    await new Promise((resolve, reject) => {
      const child = spawn('npm', ['install', '--no-save', 'puppeteer-core@23'], { cwd: ROOT, stdio: 'inherit' });
      child.on('exit', (code) => code === 0 ? resolve() : reject(new Error('npm install puppeteer-core failed')));
    });
    return require('puppeteer-core');
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function waitFor(page, fn, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await page.evaluate(fn)) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  const dump = await page.evaluate(() => ({
    open: document.getElementById('cw') && document.getElementById('cw').className,
    log: document.getElementById('cw-log') && document.getElementById('cw-log').textContent
  })).catch(() => ({}));
  throw new Error('timeout waiting for condition: ' + JSON.stringify(dump));
}

async function openWidget(page) {
  await page.$eval('#cw-launch', (b) => b.click());
  await waitFor(page, () => document.getElementById('cw').classList.contains('open'));
  await waitFor(page, () => (document.getElementById('cw-log').textContent || '').length > 10);
}

async function sendChat(page, text) {
  await page.$eval('#cw-input', (el, value) => {
    el.focus();
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, text);
  await page.$eval('#cw-form', (f) => f.requestSubmit());
}

async function logText(page) {
  return page.$eval('#cw-log', (n) => n.textContent);
}

async function runViewport(browser, label, viewport, shotName) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  const captured = [];
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (req.url().startsWith(FORM_API)) {
      const cors = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS'
      };
      if (req.method() === 'OPTIONS') {
        req.respond({ status: 204, headers: cors, body: '' });
        return;
      }
      captured.push({
        method: req.method(),
        headers: req.headers(),
        body: req.postData() || ''
      });
      const fail = page.__failNext;
      page.__failNext = false;
      req.respond({
        status: fail ? 500 : 200,
        contentType: 'application/json',
        headers: cors,
        body: JSON.stringify(fail ? { ok: false, error: 'server' } : { ok: true })
      });
      return;
    }
    req.continue();
  });

  await page.setViewport(viewport);
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitFor(page, () => !!document.getElementById('cw-launch'), 10000);
  await waitFor(page, () => {
    const v = document.getElementById('veil');
    return !v || v.classList.contains('gone') || getComputedStyle(v).display === 'none';
  }, 15000);

  const samplesTouched = await page.evaluate(() => location.pathname.startsWith('/samples/'));
  assert(!samplesTouched, 'homepage should not be a sample route');

  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  const motion = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  assert(!motion, label + ': regression check must run with transitions enabled');
  await page.click('#cw-launch');
  await new Promise((r) => setTimeout(r, 50));
  const focusedId = await page.evaluate(() => document.activeElement && document.activeElement.id);
  assert(focusedId === 'cw-input', label + ': opening chat should focus #cw-input, got ' + focusedId);
  await page.keyboard.type('how much?');
  await page.keyboard.press('Enter');
  await waitFor(page, () => document.getElementById('cw-log').textContent.includes('$300'));
  await page.keyboard.press('Escape');
  await waitFor(page, () => !document.getElementById('cw').classList.contains('open'));

  await openWidget(page);
  let text = await logText(page);
  assert(/Causeway Studio helper|free sample/i.test(text), 'welcome message missing');

  await page.keyboard.press('Escape');
  await waitFor(page, () => !document.getElementById('cw').classList.contains('open'));

  await openWidget(page);
  await page.evaluate(() => {
    [...document.querySelectorAll('#cw-chips button')].find((b) => b.textContent === 'Pricing').click();
  });
  await waitFor(page, () => document.getElementById('cw-log').textContent.includes('$300'));
  text = await logText(page);
  assert(text.includes('$150 deposit'), 'pricing must mention $150 deposit');
  assert(text.includes('$40/month') || text.includes('$40/month'.replace('/','')), 'pricing must mention care plan');
  assert(text.includes('$400/year'), 'pricing must mention $400/year');

  await sendChat(page, 'how much does a website cost?');
  await waitFor(page, () => (document.getElementById('cw-log').textContent.match(/\$300/g) || []).length >= 2);

  await page.evaluate(() => {
    [...document.querySelectorAll('#cw-chips button')].find((b) => b.textContent === 'See Local Work').click();
  });
  await waitFor(page, () => document.getElementById('cw-log').textContent.includes('carlgresenhomes.com'));
  text = await logText(page);
  assert(text.includes('samples/frpd'), 'local work should link FRPD sample');
  assert(/Dunedin/.test(text) && /Ozona/.test(text), 'local work should mention Dunedin / Ozona');
  const hrefs = await page.$$eval('#cw-log a', (as) => as.map((a) => a.getAttribute('href')));
  assert(hrefs.includes('https://carlgresenhomes.com'), 'Carl link href should not include trailing punctuation: ' + hrefs.join(','));
  assert(hrefs.includes('https://causewaystudiofl.com/samples/frpd/'), 'FRPD link href should not include trailing punctuation: ' + hrefs.join(','));

  await sendChat(page, 'my wix site is broken');
  await waitFor(page, () => /zero downtime/i.test(document.getElementById('cw-log').textContent));

  await page.evaluate(() => {
    [...document.querySelectorAll('#cw-chips button')].find((b) => b.textContent === 'Free Sample Preview').click();
  });
  await waitFor(page, () => document.getElementById('cw-log').textContent.includes('1 of 3'));
  await sendChat(page, 'Nighthawk Pressure Washing, Oldsmar');
  await waitFor(page, () => document.getElementById('cw-log').textContent.includes('2 of 3'));
  await page.evaluate(() => {
    [...document.querySelectorAll('#cw-chips button')].find((b) => /No website/.test(b.textContent)).click();
  });
  await waitFor(page, () => document.getElementById('cw-log').textContent.includes('3 of 3'));
  await sendChat(page, '7275550100');
  await waitFor(page, () => /You’re in|You're in/.test(document.getElementById('cw-log').textContent), 8000);

  assert(captured.length === 1, 'expected one mocked form submission, got ' + captured.length);
  const payload = JSON.parse(captured[0].body);
  assert(payload.company_site === '', 'honeypot must stay empty');
  assert(payload.business.includes('Nighthawk Pressure Washing'), 'business name missing');
  assert(/24\/7 Chat Widget/.test(payload.business_type), 'submission must be tagged as chat widget');
  assert(payload.phone.includes('7275550100'), 'contact phone missing');
  assert(/no website/i.test(payload.website), 'website chip value missing');
  assert(payload.name, 'name required by existing form API');
  assert(payload.page.includes('24/7 Chat Widget'), 'page field should tag the widget');

  await page.evaluate(() => {
    [...document.querySelectorAll('#cw-chips button')].find((b) => b.textContent === 'Pricing').click();
  });

  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const shot = path.join(ARTIFACTS, shotName);
  await page.screenshot({ path: shot, fullPage: false });

  // Failure path on a fresh open after resetting flow by reload
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitFor(page, () => !!document.getElementById('cw-launch'));
  await waitFor(page, () => {
    const v = document.getElementById('veil');
    return !v || v.classList.contains('gone') || getComputedStyle(v).display === 'none';
  }, 15000);
  page.__failNext = true;
  await openWidget(page);
  await page.evaluate(() => {
    [...document.querySelectorAll('#cw-chips button')].find((b) => b.textContent === 'Free Sample Preview').click();
  });
  await waitFor(page, () => document.getElementById('cw-log').textContent.includes('1 of 3'));
  await sendChat(page, 'Bayou Lawn Care, Largo');
  await waitFor(page, () => document.getElementById('cw-log').textContent.includes('2 of 3'));
  await sendChat(page, 'https://example.com');
  await waitFor(page, () => document.getElementById('cw-log').textContent.includes('3 of 3'));
  await sendChat(page, 'owner@example.com');
  await waitFor(page, () => /Couldn.t send just now/.test(document.getElementById('cw-log').textContent), 8000);
  text = await logText(page);
  assert(text.includes('tristan@causewaystudiofl.com'), 'failure fallback should include email');
  assert(text.includes('(727) 648-6904'), 'failure fallback should include phone');

  const filtered = errors.filter((e) => !/three|webgl|THREE|Failed to load resource/i.test(e));
  await page.close();
  return { label, shot, errors: filtered, payload };
}

const puppeteer = await loadPuppeteer();
const server = await startServer();
const chrome = process.env.CHROME_PATH || '/usr/local/bin/google-chrome';
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,900']
});

try {
  const desktop = await runViewport(browser, 'desktop', { width: 1440, height: 900 }, 'chat-widget-desktop.png');
  const mobile = await runViewport(browser, 'mobile', { width: 390, height: 844, isMobile: true, hasTouch: true }, 'chat-widget-mobile.png');
  const problems = [...desktop.errors, ...mobile.errors];
  if (problems.length) {
    console.error('Console/page errors:\n' + problems.join('\n'));
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify({
      ok: true,
      desktopShot: desktop.shot,
      mobileShot: mobile.shot,
      payload: desktop.payload
    }, null, 2));
  }
} finally {
  await browser.close();
  server.close();
}
