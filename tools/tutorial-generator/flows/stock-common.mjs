import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function initialRequest(api, settings) {
  const options = await api(
    'HK_STAFF',
    'requests/refill-options?branchId=' + settings.branch + '&initial=true',
  );
  const items = options.kit.lines
    .filter((line) => line.quantity > 0)
    .map(({ itemId, quantity }) => ({ itemId, quantity }));
  const result = await api('HK_STAFF', 'requests/materials', {
    branchId: options.branchId,
    warehouseId: options.warehouseId,
    initial: true,
    kitVersion: options.kit.version,
    linenRecipientId: settings.people.STOREKEEPER.userId,
    items,
    reason: 'Yêu cầu cấp vật tư phục vụ công việc buồng phòng đầu ca.',
    operationKey: randomUUID(),
  });
  assert.equal(result.groups.length, 2);
  return result;
}

export const button = (scope, name) => scope.getByRole('button', { name, exact: true });
export const dialog = (page, name) => page.getByRole('dialog', { name, exact: true });

export function controls(page, step) {
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const click = (text, target) => step(text, target, () => target.click());
  const fill = (text, target, value) => step(text, target, () => target.fill(value));
  const select = (text, target, value) => step(text, target, () => target.selectOption(value));
  const navigate = (text, name) => click(text, button(nav, name));

  async function submit(text, target, path, method = 'POST') {
    let response;
    await step(text, target, async () => {
      [response] = await Promise.all([
        page.waitForResponse((r) => r.request().method() === method && path.test(new URL(r.url()).pathname)),
        target.click(),
      ]);
      if (!response.ok())
        throw Error(response.url() + ' ' + response.status() + ' ' + (await response.text()));
    });
    return response;
  }
  return { click, fill, select, navigate, submit };
}
