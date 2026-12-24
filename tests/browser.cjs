// 可选的浏览器验收。需要本机已安装 Playwright 和 Chromium。
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {duration} = require('../src/motion.js');

async function check() {
  const browser = await chromium.launch({headless:true, executablePath:process.env.BROWSER_BIN || undefined});
  try {
    const page = await browser.newPage({viewport:{width:1360,height:850}});
    const errors = [], remote = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => {if (/^https?:/.test(r.url())) remote.push(r.url());});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.waitForSelector('#row-0');
    const key = s => page.keyboard.press(s);
    const clock = async () => Number(await page.inputValue('#clock'));
    const mode = name => page.click('[data-mode="'+name+'"]');
    const capture = async () => {
      const [download] = await Promise.all([page.waitForEvent('download'),page.click('#save')]);
      const stream = await download.createReadStream();
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const source = Buffer.concat(chunks).toString('utf8');
      return page.evaluate(xml => {
        const doc = new DOMParser().parseFromString(xml,'image/svg+xml');
        return {
          valid: doc.documentElement.localName === 'svg' && doc.documentElement.getAttribute('viewBox') === '0 0 1280 720' &&
            !doc.querySelector('parsererror, script, image, foreignObject'),
          result: [...doc.querySelectorAll('#answer [id^="slot-"] text')].map(el => el.textContent).join(''),
          bars: doc.querySelectorAll('[id^="row-"]').length,
          clips: doc.querySelectorAll('clipPath').length
        };
      },source);
    };
    for (const [name,len] of Object.entries(duration)) {
      await mode(name);
      assert.equal(await clock(),0);
      const first = await capture();
      assert.ok(first.valid);
      if (name === 'right') assert.equal(first.bars,2);
      if (name === 'roll') {
        await page.waitForTimeout(400);
        assert.equal(first.result,'');
        assert.equal(await clock(),0);
      }
      await key('PageDown');
      await page.waitForFunction(() => +document.getElementById('clock').value > 0);
      await page.waitForFunction(() => document.getElementById('play').textContent === '重播',null,{timeout:len+2500});
      assert.equal(await clock(),len);
      const final = await capture();
      assert.ok(final.valid);
      assert.equal(final.clips,0);
      assert.equal(final.bars,['match','right'].includes(name) ? 3 : 0);
      if (name === 'roll') assert.equal(final.result,'37.280');
      await key('ArrowLeft');
      await key(']');
      assert.equal(await clock(),17);
      await key('[');
      assert.equal(await clock(),0);
      console.log('通过',name,len,'ms');
    }
    await page.fill('#a','100.001');
    await page.press('#a','Enter');
    assert.match(await page.textContent('#msg'),/100/);
    await page.fill('#a','48');
    await page.press('#a','Enter');
    await key('End');
    assert.equal((await capture()).result,'0.000');
    await key('Home'); await key('Space');
    await page.waitForFunction(() => +document.getElementById('clock').value > 90);
    await key('Space');
    const paused = await clock();
    await page.waitForTimeout(170);
    assert.equal(await clock(),paused);
    await page.setViewportSize({width:375,height:812});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors,[]);
    assert.deepEqual(remote,[]);
    console.log('通过首末帧导出、输入、按键、暂停、窄屏布局和离线检查');
  } finally {
    await browser.close();
  }
}
check().catch(e => { console.error(e); process.exitCode = 1; });

