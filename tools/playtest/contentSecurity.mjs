// The built game under its content safety rule (`tools/contentSecurity/policy.ts`,
// the security review's F6), as a player meets it: the title, a new game, the
// yard, a walk, the FEEDBACK panel. Every violation the page reports is a
// failure; then the review's own payload - an image whose onerror runs script -
// is put into the page, and must be refused. `botCheck.mjs` plays the map
// sender and the bot check under the same rule against the dev server; this is
// the build, served as Pages serves it (`docs/screens/content-security/`).
//
//   VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>
//   node tools/playtest/pagesLikeServer.mjs <dir> --port=N
//   node tools/playtest/contentSecurity.mjs <cdp port> https://localhost:N/escape-from-pallet-town-web/ <out dir> [phone]
//
// `phone` plays it as a phone does (390x844, touch, a phone's browser).
import { attachBrowser, sleep } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
const [port, url, out, phone] = process.argv.slice(2);
const WINDOW = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const browser = attachBrowser(Number(port), { window: WINDOW });
const page = await browser.openPage('about:blank');
const violations = [];
const result = {};
try {
  if (phone) {
    await page.send('Emulation.setDeviceMetricsOverride', { ...WINDOW, deviceScaleFactor: 2, mobile: true });
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await page.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', platform: 'Android' });
  }
  await page.send('Security.setIgnoreCertificateErrors', { ignore: true });
  await page.send('Runtime.enable');
  await page.send('Runtime.addBinding', { name: '__v' });
  page.on('Runtime.bindingCalled', ({ payload }) => violations.push(payload));
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: "document.addEventListener('securitypolicyviolation', (e) => window.__v(e.effectiveDirective + ' ' + e.blockedURI + ' ' + e.sourceFile + ':' + e.lineNumber))" });
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 120000, what: 'the title' });
  result.rule = await page.evaluate("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')?.content.slice(0, 60) ?? null");
  await page.evaluate("localStorage.setItem('escape-from-pallet-town.player.name', 'ASH'); true");
  await sleep(800);
  await page.tap('Space', 60);
  await page.waitFor(GAME + ".scene.getScene('base')?.takeStarterForDriver?.('charmander') === true", { what: 'a starter', timeoutMs: 60000 });
  await page.waitFor("(() => { const b = " + GAME + ".scene.getScene('base'); return Boolean(b?.sys.isActive() && b.ready && !b.leaving); })()", { what: 'the yard', timeoutMs: 60000 });
  await sleep(2000);
  for (let box = 0; box < 8 && (await page.evaluate(GAME + ".scene.getScene('base').dialogBox?.visible === true")); box += 1) { await page.tap('Space', 60); await sleep(400); }
  const from = await page.evaluate('JSON.stringify(' + GAME + ".scene.getScene('base').currentTile)");
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowRight']) { await page.tap(key, 60); await sleep(500); }
  result.walked = from + ' -> ' + (await page.evaluate('JSON.stringify(' + GAME + ".scene.getScene('base').currentTile)"));
  await page.screenshot(out + '/build-' + (phone ? 'phone' : 'desktop') + '-yard.png');
  await page.tap('KeyF', 60);
  await page.waitFor("!!document.querySelector('#feedback-text')", { what: 'the feedback panel', timeoutMs: 30000 });
  result.feedbackPanel = true;
  await sleep(1500);
  await page.screenshot(out + '/build-' + (phone ? 'phone' : 'desktop') + '-feedback.png');
  result.gameViolations = [...violations];
  result.controlRan = await page.evaluate("new Promise((resolve) => { document.body.insertAdjacentHTML('beforeend', '<img id=\"c\" src=\"x\" onerror=\"window.__ranAnyway = true\">'); setTimeout(() => resolve(window.__ranAnyway === true), 1500); })");
  result.controlViolations = violations.slice(result.gameViolations.length);
} catch (error) {
  result.error = String(error);
  result.violationsSoFar = violations;
  result.page = await page.evaluate("({ booted: !!window.__escapeFromPalletTownGame__, scenes: window.__escapeFromPalletTownGame__?.scene.getScenes(true).map((s) => s.sys.settings.key), body: document.body.innerText.slice(0, 200), rule: !!document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]') })").catch((e) => String(e));
} finally {
  console.log(JSON.stringify(result, null, 2));
  await page.evaluate('(() => { localStorage.clear(); return true; })()').catch(() => undefined);
  await browser.close();
}
process.exit(result.error || result.gameViolations?.length || result.controlRan ? 1 : 0);
