import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { PNG } from 'pngjs';

const url = process.env.TEST_URL || 'http://127.0.0.1:5173';
const output = '.local/checks';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
const errors = [];
const warnings = [];
const requests = new Set();
const check = (name, details = {}) => results.push({ name, ...details });
const pause = page => page.waitForTimeout(250);

function sameImage(a, b) {
  const first = PNG.sync.read(a);
  const second = PNG.sync.read(b);
  if (first.width !== second.width || first.height !== second.height) return false;
  let difference = 0;
  for (let i = 0; i < first.data.length; i++) difference += Math.abs(first.data[i] - second.data[i]);
  return difference / first.data.length < .15;
}

async function ready(page) {
  await page.waitForSelector('.viewer[aria-busy="false"]');
  assert.equal(await page.locator('#fallback').isVisible(), false, '3D fallback unexpectedly shown');
  await page.locator('canvas').waitFor({ state: 'visible' });
  await pause(page);
}

function observe(page) {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
    if (msg.type() === 'warning') warnings.push(msg.text());
  });
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`HTTP ${response.status()} ${response.url()}`);
    requests.add(response.url());
  });
}

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  observe(page);
  await page.goto(url);
  await ready(page);
  const canvas = page.locator('canvas');
  const scale = async () => parseInt(await page.locator('#zoom-value').innerText(), 10);
  assert.equal(await scale(), 100);
  await page.screenshot({ path: `${output}/desktop.png` });
  check('Desktop renders a real WebGL canvas');

  for (const viewport of [{ width: 1440, height: 1000 }, { width: 1024, height: 768 }, { width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 320, height: 740 }]) {
    await page.setViewportSize(viewport);
    await pause(page);
    const layout = await page.evaluate(() => {
      const title = document.querySelector('h1');
      const range = document.createRange();
      range.selectNodeContents(title);
      return {
        viewport: innerWidth,
        width: document.documentElement.scrollWidth,
        titleRight: range.getBoundingClientRect().right,
        controlsRight: document.querySelector('.control-bar').getBoundingClientRect().right,
        renderedWidth: document.querySelector('canvas').width,
        cssWidth: document.querySelector('canvas').getBoundingClientRect().width,
      };
    });
    assert.equal(layout.width, viewport.width, 'Horizontal overflow');
    assert.ok(layout.titleRight <= viewport.width, 'Title clipped');
    assert.ok(layout.controlsRight <= viewport.width, 'Controls clipped');
    assert.ok(layout.renderedWidth / layout.cssWidth <= 1.76, 'Unbounded pixel ratio');
    await page.screenshot({ path: `${output}/layout-${viewport.width}.png`, fullPage: true });
    check(`Layout ${viewport.width} x ${viewport.height}`, layout);
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('#reset-view').click();
  const initial = await canvas.screenshot();
  await page.locator('#zoom-in').click();
  assert.ok(await scale() > 100);
  await page.locator('#zoom-out').click();
  assert.equal(await scale(), 100);
  await canvas.hover();
  await page.mouse.wheel(0, -450);
  await pause(page);
  assert.ok(await scale() > 100, 'Wheel did not zoom');
  await page.locator('#reset-view').click();
  assert.equal(await scale(), 100);
  check('Zoom buttons, wheel and reset');

  for (let i = 0; i < 25 && await page.locator('#zoom-in').isEnabled(); i++) await page.locator('#zoom-in').click();
  assert.equal(await page.locator('#zoom-in').isDisabled(), true);
  const maximum = await scale();
  await page.screenshot({ path: `${output}/closest.png` });
  for (let i = 0; i < 25 && await page.locator('#zoom-out').isEnabled(); i++) await page.locator('#zoom-out').click();
  assert.equal(await page.locator('#zoom-out').isDisabled(), true);
  const minimum = await scale();
  assert.ok(minimum < 100 && maximum > 100);
  await page.locator('#reset-view').click();
  check('Zoom limits clamp and disable buttons', { minimum, maximum });

  await canvas.focus();
  for (const view of ['side', 'back', 'other-side', 'front']) {
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
    await pause(page);
    await page.screenshot({ path: `${output}/${view}.png` });
  }
  const revolved = await canvas.screenshot();
  assert.equal(sameImage(initial, revolved), true, 'Full revolution did not return to the initial view');
  await page.keyboard.press('ArrowUp');
  const moved = await canvas.screenshot();
  assert.equal(initial.equals(moved), false, 'Arrow key did not rotate');
  await page.keyboard.press('Home');
  assert.equal(sameImage(await canvas.screenshot(), initial), true, 'Home did not restore camera');
  await page.keyboard.press('+');
  assert.ok(await scale() > 100);
  await page.keyboard.press('Home');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'zoom-out');
  const focus = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  assert.equal(focus, 'solid');
  check('Full revolution, keyboard rotation, zoom, Home and visible focus');

  await canvas.focus();
  for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowUp');
  await page.screenshot({ path: `${output}/top.png` });
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowDown');
  await page.screenshot({ path: `${output}/underside.png` });
  await page.keyboard.press('Home');
  const bounds = await canvas.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 170, bounds.y + bounds.height / 2 + 30, { steps: 12 });
  await page.mouse.up();
  assert.equal(initial.equals(await canvas.screenshot()), false, 'Mouse drag did not rotate');
  await page.locator('#reset-view').click();
  check('Mouse rotation and top / underside views');

  const idleA = await canvas.screenshot();
  await page.waitForTimeout(400);
  assert.equal(idleA.equals(await canvas.screenshot()), true, 'Unexpected automatic animation');
  check('Reduced motion and no automatic rotation');

  const touchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const touchPage = await touchContext.newPage();
  observe(touchPage);
  await touchPage.goto(url);
  await ready(touchPage);
  const touchCanvas = touchPage.locator('canvas');
  const touchBefore = await touchCanvas.screenshot();
  const cdp = await touchContext.newCDPSession(touchPage);
  const rect = await touchCanvas.boundingBox();
  const x = Math.round(rect.x + rect.width / 2);
  const y = Math.round(rect.y + rect.height / 2);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 0 }] });
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 10, y: y + i * 2, id: 0 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await pause(touchPage);
  assert.equal(touchBefore.equals(await touchCanvas.screenshot()), false, 'One finger did not rotate');
  await touchPage.locator('#reset-view').tap();
  const scaleBefore = parseInt(await touchPage.locator('#zoom-value').innerText(), 10);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 30, y, id: 0 }, { x: x + 30, y, id: 1 }] });
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 30 - i * 5, y, id: 0 }, { x: x + 30 + i * 5, y, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await pause(touchPage);
  assert.ok(parseInt(await touchPage.locator('#zoom-value').innerText(), 10) > scaleBefore, 'Pinch did not zoom');
  await touchPage.locator('#reset-view').tap();
  await touchPage.screenshot({ path: `${output}/touch-mobile.png`, fullPage: true });
  check('Mobile touch rotation, pinch, reset and DPR cap');
  await touchContext.close();

  assert.equal(errors.length, 0, errors.join('\n'));
  const external = [...requests].filter(request => /^https?:/.test(request) && new URL(request).origin !== new URL(url).origin);
  assert.equal(external.length, 0, `External runtime resources: ${external.join(', ')}`);
  check('No page errors, HTTP errors or external runtime requests');

  await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.locator('#fallback').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#zoom-in').isDisabled(), true);
  await page.locator('#retry').click();
  await ready(page);
  assert.equal(await page.locator('canvas').count(), 1);
  check('Context loss fallback and retry without duplicate canvases');

  const fallbackContext = await browser.newContext();
  const fallbackPage = await fallbackContext.newPage();
  await fallbackPage.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl2' || type === 'webgl') return null;
      return original.call(this, type, ...args);
    };
  });
  await fallbackPage.goto(url);
  await fallbackPage.locator('#fallback').waitFor({ state: 'visible' });
  assert.equal(await fallbackPage.locator('#fallback img').evaluate(img => img.complete && img.naturalWidth === 500), true);
  assert.equal(await fallbackPage.locator('#reset-view').isDisabled(), true);
  await fallbackPage.screenshot({ path: `${output}/no-webgl.png` });
  check('WebGL unavailable: local reference and disabled controls');
  await fallbackContext.close();

  const noJsContext = await browser.newContext({ javaScriptEnabled: false });
  const noJsPage = await noJsContext.newPage();
  await noJsPage.goto(url);
  assert.equal(await noJsPage.locator('.no-script').isVisible(), true);
  check('No JavaScript fallback');
  await noJsContext.close();
  await context.close();
} finally {
  await writeFile(`${output}/results.json`, JSON.stringify({ url, results, errors, warnings: [...new Set(warnings)], requests: [...requests].map(request => request.slice(0, 200)) }, null, 2));
  await browser.close();
}

console.log(JSON.stringify({ passed: results.length, results, warnings: [...new Set(warnings)] }, null, 2));
