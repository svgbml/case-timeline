// node click.js    (needs Playwright, which is not part of the tool)
// Uses the finished program like a person: makes a case, corrects a clock, undoes, moves, saves, exports and opens again.
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
(async () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ locale: 'en-GB', viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:/, (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
  await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
  const events = page.locator('#rows tr'), marks = page.locator('#figure .ev');
  const fill = async (values) => { for (const [k, v] of Object.entries(values)) { const f = page.locator(`#eventForm [name=${k}]`); if (['when', 'status', 'source'].includes(k)) await f.selectOption(v); else await f.fill(v); } };
  const reach = () => page.evaluate((u) => fetch(u).then(() => true, () => false), `https://raw.githubusercontent.com/svgbml/${TOOL.id}/program/latest.json`);

  assert.equal(await reach(), true, 'the update address can be reached before a case is open');
  await page.click('#new');
  assert.equal(await reach(), false, 'no connection once a case is open');
  await page.fill('#title', 'Test: <b>case</b>');

  // A new source made from inside the event window.
  await page.click('#addEvent');
  await page.click('#eventForm .act');
  assert.match(await page.textContent('#eventError'), /Enter what happened/);
  await fill({ source: 'new' });
  await page.fill('#sourceForm [name=name]', 'Shop camera');
  await page.fill('#sourceForm [name=offset]', '7:20');
  assert.match(await page.textContent('#clockPreview'), /22:06:40/);
  await page.click('#sourceForm .act');
  assert.equal(await page.locator('#sourceBox').evaluate((d) => d.open), false);
  await fill({ title: '<img src=x onerror=boom()> walks in', date: '2026-03-12', time: '22:14:10', who: 'A', where: 'Shop' });
  await page.click('#eventForm .act');
  assert.match(await events.first().textContent(), /22:06:50.*walks in/);
  await page.click('#addEvent');
  await fill({ title: 'At home', source: '', when: 'period', time: '21:45', time2: '20:00', who: 'A', where: 'Home' });
  await page.click('#eventForm .act');
  assert.match(await page.textContent('#eventError'), /before the start/);
  await fill({ time2: '22:45' });
  await page.click('#eventForm .act');
  assert.equal(await events.count(), 2);
  assert.match(await page.textContent('#checks'), /two places at the same time/);

  // Undo, delete, select by mouse and keyboard, zoom and drag.
  await page.click('#undo');
  assert.equal(await events.count(), 1);
  await page.setInputFiles('#files', { name: 'more.csv', mimeType: 'text/csv', buffer: Buffer.from('Event,Date,Time,Source,People\nAlarm,12-03-2026,22:10:35,Alarm system,\nCall,2026-03-12,22:31,Phone,A\nNo time,,,,\n') });
  await page.waitForFunction(() => document.querySelectorAll('#rows tr').length === 3);
  assert.match(await page.textContent('#status'), /2 events added.*1 skipped/);
  await marks.nth(0).click();
  assert.equal(await page.locator('#rows tr[aria-selected=true]').count(), 1);
  await marks.nth(1).focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#figure .ev[aria-pressed=true]').count(), 1);
  assert.match(await page.textContent('#detail'), /Certainly came/);
  await page.click('#zoomIn');
  const before = await page.evaluate(() => view[0]), box = await page.locator('#figure').boundingBox();
  await page.mouse.move(box.x + 700, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 500, box.y + 60, { steps: 4 });
  await page.mouse.up();
  assert.ok(await page.evaluate(() => view[0]) > before, 'dragging moves the timeline');
  await page.click('#fit');

  // Files.
  const save = async (click) => { const [d] = await Promise.all([page.waitForEvent('download'), click()]); return { name: d.suggestedFilename(), bytes: fs.readFileSync(await d.path()) }; };
  const pick = (id) => async () => { await page.click('#export summary'); await page.click(id); };
  const file = await save(() => page.click('#saveCase')), png = await save(pick('#png')), svg = await save(pick('#svg')), csv = await save(pick('#csv'));
  assert.equal(file.name, 'Test b case b.json');
  assert.equal(png.bytes.toString('latin1', 1, 4), 'PNG');
  assert.ok(png.bytes.readUInt32BE(16) === 3000 && png.bytes.length > 20000);
  assert.doesNotMatch(svg.bytes.toString(), /<img|<b>/);
  assert.match(csv.bytes.toString(), /Corrected time/);
  fs.mkdirSync(`${__dirname}/shots`, { recursive: true });
  fs.writeFileSync(`${__dirname}/shots/export.png`, png.bytes);
  await page.click('#clear');
  await page.waitForSelector('#start:not([hidden])');
  await page.setInputFiles('#files', { name: file.name, mimeType: 'application/json', buffer: file.bytes });
  await page.waitForSelector('#work:not([hidden])');
  assert.equal(await events.count(), 3);
  assert.equal(await page.inputValue('#title'), 'Test: <b>case</b>');
  await page.setInputFiles('#files', { name: 'odd.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await page.waitForFunction(() => /not a case file/.test(document.getElementById('status').textContent));

  // The figure of the example, as it goes into a report.
  await page.click('#clear');
  await page.click('#example');
  fs.writeFileSync(`${__dirname}/shots/export-example.png`, (await save(pick('#png'))).bytes);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log('Everything worked.');
})().catch((e) => { console.error(e); process.exit(1); });
