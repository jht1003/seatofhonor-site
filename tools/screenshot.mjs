// usage: node tools/screenshot.mjs <url> <outPrefix>
import { createRequire } from 'module';
const require = createRequire('/workspace/tabletrust/node_modules/');
const puppeteer = require('puppeteer-core');
const [,, url, prefix] = process.argv;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-gpu'] });
for (const [name, w, h, dpr, mobile] of [['desktop',1440,900,1,false],['mobile',390,844,2,true]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  // open FAQ items so the full copy shows in the review shot
  await page.evaluate(() => document.querySelectorAll('.faq details').forEach(d => d.open = true));
  await new Promise(r => setTimeout(r, 500));
  await page.screenshot({ path: prefix + '-' + name + '.png', fullPage: true });
  const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h: document.documentElement.scrollHeight }));
  console.log(name, JSON.stringify(dims));
  await page.close();
}
await browser.close();
