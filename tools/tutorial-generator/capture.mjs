import { chromium } from 'playwright';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { assets, dir, work, save } from './paths.mjs';
import { createSupport } from './support.mjs';

const waitForPaint = (page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );

async function actor(browser, settings, role, mobile, loginOnCamera, monitor) {
  const url = new URL(settings.url);
  assert.equal(url.href, 'http://127.0.0.1:5278/');
  const account = settings.people[role];
  assert(account?.username && account.password, 'Thiếu tài khoản demo ' + role);
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1.5,
    serviceWorkers: 'block',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
  });
  await context.route('**/*', (route) => {
    const dest = new URL(route.request().url());
    return dest.origin === url.origin || ['data:', 'blob:'].includes(dest.protocol)
      ? route.continue()
      : route.abort();
  });
  await context.routeWebSocket('**/*', (ws) => {
    const dest = new URL(ws.url());
    if (dest.protocol === 'ws:' && dest.host === url.host) ws.connectToServer();
    else ws.close();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(14000);
  monitor(page, role);
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  if (loginOnCamera) return page;
  await page.locator('[name=username]').fill(account.username);
  await page.locator('[name=password]').fill(account.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.locator('[name=username]').waitFor({ state: 'detached' });
  await page.waitForFunction(() => !!sessionStorage.getItem('hotelops.compact.session'));
  return page;
}

export async function capture(id, video, settings) {
  const mobile = Boolean(video.mobile);
  const folder = dir(join(work, id, randomUUID()));
  const browser = await chromium.launch({ headless: true });
  const steps = [],
    errors = [],
    responses = [];
  let page,
    current = 0,
    live,
    sequence = 0;
  function frame(data) {
    const file = String(++sequence).padStart(6, '0') + '.jpg';
    writeFileSync(join(folder, file), data);
    return file;
  }
  async function chapter(number) {
    assert.equal(number, current + 1);
    current = number;
    console.log('Chương', number, video.chapters[number - 1]);
  }
  async function step(text, locator, action) {
    assert(current && text?.trim());
    console.log(steps.length + 1, text);
    let box = null;
    if (locator) {
      await locator.waitFor({ state: 'visible' });
      await locator.evaluate((el) => {
        const b = el.getBoundingClientRect();
        if (b.top < 95 || b.bottom > innerHeight - 90 || b.left < 0 || b.right > innerWidth)
          el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      });
      await waitForPaint(page);
      // Let transient notifications clear before freezing the control under the pointer.
      await page.waitForFunction(
        (target) => {
          if (!target.isConnected || target.closest('.alert-popup')) return true;
          const rect = target.getBoundingClientRect();
          const x = rect.x + (rect.width > 400 ? 127 : rect.width / 2);
          const y = rect.y + rect.height / 2;
          return !document.elementFromPoint(x, y)?.closest('.alert-popup');
        },
        await locator.elementHandle(),
      );
      box = await locator.boundingBox();
      assert(
        box &&
          box.y + box.height > 0 &&
          box.y < page.viewportSize().height &&
          box.x + box.width > 0 &&
          box.x < page.viewportSize().width,
        'Vị trí thao tác ngoài màn hình',
      );
    }
    const before = frame(await page.screenshot({ type: 'jpeg', quality: 97 }));
    const motion = [];
    if (action) {
      const start = performance.now();
      live = (data) => {
        const ms = Math.round(performance.now() - start);
        if ((!motion.length || ms - motion.at(-1).ms >= 32) && ms < 3000)
          motion.push({ ms, file: frame(data) });
      };
      await action();
      await waitForPaint(page);
      await page.waitForTimeout(240);
      live = null;
    }
    const after = action ? frame(await page.screenshot({ type: 'jpeg', quality: 97 })) : before;
    steps.push({ chapter: current, text, box, before, after, motion, action: !!action });
  }
  try {
    const actors = new Map();
    function monitor(target, role) {
      let loggedOut = false;
      target.on('pageerror', (e) => errors.push(role + ': ' + e.message));
      target.on('response', (r) => {
        const path = new URL(r.url()).pathname;
        if (path === '/api/v2/auth/logout' && r.ok()) loggedOut = true;
        if (path === '/api/v2/auth/login' && r.ok()) loggedOut = false;
        // Long polling can finish after the server has invalidated a logged-out session.
        if (loggedOut && path === '/api/v2/realtime/notifications' && r.status() === 401) return;
        if (path.startsWith('/api/v2/') && (r.request().method() !== 'GET' || r.status() >= 400)) {
          responses.push({ role, path, status: r.status() });
          if (r.status() >= 400) console.warn('HTTP', r.status(), path);
        }
      });
    }
    const get = async (role) => {
      const main = role === video.role;
      if (!actors.has(role))
        actors.set(
          role,
          await actor(browser, settings, role, main && mobile, main && video.recordLogin, monitor),
        );
      return actors.get(role);
    };
    page = await get(video.role);
    await page.screencast.start({
      size: mobile ? { width: 780, height: 1688 } : { width: 2160, height: 1350 },
      quality: 94,
      onFrame: ({ data }) => live?.(data),
    });
    const { record } = await import('./flows/' + video.flow + '.mjs');
    const { support, api } = createSupport(settings, get);
    await record({
      page,
      chapter,
      step,
      support,
      api,
      settings,
      evidence: join(assets, 'login-background.jpeg'),
    });
    await page.screencast.stop();
    assert.equal(new Set(steps.map((s) => s.chapter)).size, video.chapters.length);
    assert(
      steps.some((s) => s.motion.length),
      'Không nhận được luồng video từ Playwright',
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(
      responses.filter((r) => r.status >= 400),
      [],
    );
    save(join(folder, 'steps.json'), steps);
    save(join(folder, 'checks.json'), { responses, errors });
    save(join(work, id, 'take.json'), { folder });
    console.log('Đã quay', steps.length, 'bước tại', folder);
  } catch (err) {
    live = null;
    writeFileSync(join(folder, 'partial.json'), JSON.stringify(steps));
    if (page) {
      await page.screenshot({ path: join(folder, 'failure.png') }).catch(() => {});
      writeFileSync(
        join(folder, 'failure.txt'),
        await page
          .locator('body')
          .ariaSnapshot()
          .catch(() => ''),
      );
      console.error('Kiểm tra', folder);
    }
    throw err;
  } finally {
    await browser.close();
  }
}
