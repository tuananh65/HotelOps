import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export const leader = 'MAINTENANCE_SUPERVISOR';
export const technician = 'MAINTENANCE_STAFF';
export const button = (scope, name) => scope.getByRole('button', { name, exact: true });

export const kettle = {
  room: '301',
  asset: 'Ấm siêu tốc',
  note: 'Khách báo ấm siêu tốc không đun nóng nước.',
  instruction: 'Kiểm tra đế tiếp điện và thân ấm. Ghi nhận kết quả kèm ảnh.',
};

export async function submit(page, target, path) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v2/' + path,
    ),
    target.click(),
  ]);
  if (!response.ok()) throw Error(path + ' · ' + response.status() + ' · ' + (await response.text()));
  return response.json();
}

export async function requestRepair(api, settings, job) {
  const branchId = settings.branch;
  const rooms = await api('RECEPTION', 'rooms?branchId=' + branchId);
  const room = rooms.find((item) => item.code === job.room);
  assert(room, 'Thiếu phòng ' + job.room);
  const objects = await api(
    'RECEPTION',
    `work/room-issue-objects?branchId=${branchId}&roomId=${room.roomId}`,
  );
  const asset = objects.assets.find((item) => item.name === job.asset);
  assert(asset, 'Thiếu tài sản demo ' + job.asset);
  const types = await api('RECEPTION', 'work/room-issue-types?branchId=' + branchId);
  const type = types.find((item) => item.isActive && item.kind === 'BROKEN');
  assert(type, 'Thiếu loại sự cố hư hỏng trong phòng');
  const issue = await api('RECEPTION', 'work/room-issues', {
    branchId,
    roomId: room.roomId,
    roomRowVersion: objects.rowVersion,
    typeId: type.referenceId,
    assetId: asset.assetId,
    quantity: 1,
    impact: 'READINESS',
    note: job.note,
    operationKey: randomUUID(),
  });
  const path = 'work/room-issues/' + issue.fields.workId;
  const review = await api('HOUSEKEEPING_SUPERVISOR', path);
  await api('HOUSEKEEPING_SUPERVISOR', path + '/approve', {
    rowVersion: review.work.fields.rowVersion,
    roomRowVersion: review.room.rowVersion,
    operationKey: randomUUID(),
    note: 'Đã kiểm tra tại phòng. Chuyển đội bảo trì xử lý ' + job.asset.toLowerCase() + '.',
  });
  return path;
}

export async function assignRepair(api, settings, job) {
  const path = await requestRepair(api, settings, job);
  const issue = await api(leader, path);
  assert(issue.canCreateRepair);
  await api(leader, path + '/create-repair', {
    rowVersion: issue.work.fields.rowVersion,
    roomRowVersion: issue.room.rowVersion,
    operationKey: randomUUID(),
    userId: settings.people[technician].userId,
    note: job.instruction,
  });
  const { maintenance } = await api(leader, path);
  assert.equal(maintenance.length, 1);
  return maintenance[0].workId;
}

export async function receive(page, step, id, text) {
  const drawer = page.locator('dialog.maintenance-detail');
  const accept = button(drawer, 'Nhận việc');
  await step(text, accept, async () => {
    const { fields } = await submit(page, accept, 'work/' + id + '/actions/accept');
    assert.equal(fields.status, 'IN_PROGRESS');
    assert(fields.actualStartAt);
    await button(drawer, 'Báo cáo kết quả').waitFor();
    assert.equal(await button(drawer, 'Đề nghị bàn giao').count(), 0);
  });
}

export async function report(page, step, id, evidence, result) {
  const failed = result === 'unrepairable';
  const drawer = page.locator('dialog.maintenance-detail');
  const open = button(drawer, 'Báo cáo kết quả');
  await step(
    failed ? 'Sau khi kiểm tra ấm, mở Báo cáo kết quả.' : 'Khi đã sửa xong và thử đèn, bấm Báo cáo kết quả.',
    open,
    () => open.click(),
  );
  const form = page.locator('.maintenance-result-report');
  if (failed) {
    const option = form.getByLabel('Không thể sửa chữa — Cần mua mới');
    await step('Nếu thiết bị cần thay thế, chọn Không thể sửa chữa, cần mua mới.', option, () =>
      option.check(),
    );
  } else {
    const success = form.getByLabel('Sửa thành công');
    await step('Đèn đã sáng ổn định. Giữ lựa chọn Sửa thành công.', success);
    assert(await success.isChecked());
  }
  const file = form.locator('input[type=file][multiple]');
  const photo = form.locator('.cleaning-photo-grid img');
  const buffer = await readFile(evidence);
  await step(
    failed
      ? 'Chọn ảnh chụp rõ phần hỏng của thiết bị. Trường hợp này cũng cần ảnh minh chứng.'
      : 'Chọn ít nhất một ảnh từ máy tính. Đây là ảnh phòng minh họa. Khi làm việc, hãy dùng ảnh chụp rõ thiết bị vừa sửa.',
    file,
    async () => {
      await file.setInputFiles({
        name: failed ? 'am-301.jpeg' : 'den-301.jpeg',
        mimeType: 'image/jpeg',
        buffer,
      });
      await photo.waitFor();
    },
  );
  if (failed) {
    const note = form.getByLabel('Lý do không thể sửa chữa (bắt buộc)');
    await step('Ghi rõ kết quả kiểm tra và vì sao cần mua mới.', note, () =>
      note.fill('Bộ gia nhiệt đã hỏng, liền thân ấm và không thể thay riêng. Đề nghị thay ấm mới.'),
    );
  } else {
    await step('Kiểm tra ảnh xem trước. Nếu chọn nhầm, bấm Thay ảnh hoặc Xóa ảnh.', photo);
  }
  const confirm = button(form, 'Xác nhận');
  await step(
    failed
      ? 'Kiểm tra lý do và ảnh rồi xác nhận để trưởng đội xem xét đề nghị thay thế.'
      : 'Bấm Xác nhận để tải ảnh và gửi kết quả sửa chữa.',
    confirm,
    async () => {
      const { fields } = await submit(page, confirm, 'work/' + id + '/actions/' + result);
      assert.equal(fields.status, 'COMPLETED');
      assert.equal(fields.result, failed ? 'FAIL' : 'PASS');
      await form.waitFor({ state: 'hidden' });
      await drawer.locator('.cleaning-report-history img').first().waitFor();
    },
  );
}
