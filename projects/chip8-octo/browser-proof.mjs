import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

assert(process.argv[2], 'Pass the generated HTML file as the first argument.');
assert(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH, 'Set the shared Chromium executable path.');
const {chromium} = createRequire(join(process.cwd(), 'package.json'))('playwright');
const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
try {
    const context = await browser.newContext({offline: true});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.install({time: new Date('2026-11-30T00:00:00Z')});
    await page.clock.pauseAt(new Date('2026-11-30T00:00:01Z'));
    await page.goto(pathToFileURL(process.argv[2]).href);
    const state = () => page.evaluate(() => [emulator.v[0], emulator.dt, emulator.st]);
    const pixel = (x, y) => page.evaluate(([x, y]) => {
        const context = document.querySelector('canvas').getContext('2d');
        return Array.from(context.getImageData(x * 12 + 6, y * 12 + 6, 1, 1).data);
    }, [x, y]);
    await page.clock.runFor(100);
    assert.equal(await page.title(), 'Pulse Panel');
    assert.deepEqual(await state(), [8, 0, 0]);
    assert.deepEqual(await pixel(9, 12), [215, 246, 232, 255]);
    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(72);
    const moved = await state();
    assert.equal(moved[0], 16);
    assert(moved[1] > 0);
    assert.equal(moved[1], moved[2]);
    assert.deepEqual(await pixel(9, 12), [16, 39, 33, 255]);
    assert.deepEqual(await pixel(17, 12), [215, 246, 232, 255]);
    await page.clock.runFor(160);
    assert.deepEqual(await state(), [16, 0, 0]);
    await page.keyboard.up('ArrowRight');
    await page.clock.runFor(50);
    await page.keyboard.down('d');
    await page.clock.runFor(80);
    await page.keyboard.up('d');
    assert.equal((await state())[0], 24);
    await page.reload();
    await page.clock.runFor(100);
    assert.deepEqual(await state(), [8, 0, 0]);
    assert.deepEqual(errors, []);
    console.log('Offline Chromium passed canvas pixels, keyboard movement, timer expiry, held-key handling and reload reset.');
} finally {
    await browser.close();
}
