// Same page as the Electron repro, played in Google Chrome stable on Linux (not headless).
// Prints the player's events and each streaming response's STREAM_PROTECTION_STATUS.
const puppeteer = require('puppeteer-core');
const SECONDS = Number(process.env.SECONDS || 90), VIDEO = process.env.VIDEO || '';
// index.html as published on GitHub Pages, so the embed sends a real HTTPS Referer.
const PAGE = process.env.PAGE || 'https://mirainc.github.io/youtube-attestation-repro/';
const { umpParts } = require('./ump');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: false, userDataDir: '/profile',
    args: ['--no-sandbox', '--password-store=basic', '--autoplay-policy=no-user-gesture-required', '--window-size=1280,800', '--no-first-run'],
    // Puppeteer only opens a fresh profile and reads response bodies. Without this, Chrome marks the
    // page as automated (navigator.webdriver), which a real signage player is not.
    ignoreDefaultArgs: ['--enable-automation'],
  });
  const page = (await browser.pages())[0];
  console.log(`REPRO userAgent ${await browser.userAgent()}`);
  page.on('console', (m) => { if (m.text().startsWith('REPRO')) console.log(m.text()); });
  page.on('response', async (r) => {
    if (!r.url().includes('/videoplayback')) return;
    try {
      const parts = umpParts(await r.buffer());
      const s = parts.find((x) => x.type === 58);
      const q = new URL(r.url()).searchParams;
      console.log(`REPRO stream response rn=${q.get('rn')} cpn=${q.get('cpn')} protectionStatus=${s ? s.data[1] : '-'} mediaChunks=${parts.filter((x) => x.type === 21).length}`);
    } catch (_) { /* body not kept for some responses */ }
  });
  await page.goto(`${PAGE}${VIDEO ? '?v=' + VIDEO : ''}`);
  console.log(`REPRO start ${new Date().toISOString()}`);
  await new Promise((r) => setTimeout(r, SECONDS * 1000));
  await browser.close();
})();
