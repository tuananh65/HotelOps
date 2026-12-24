import assert from 'node:assert/strict';
import {
  button,
  kettle,
  leader,
  receive,
  report,
  requestRepair,
  submit,
  technician,
} from './maintenance-common.mjs';

// The technician files the report in a separate tab while the recording stays on the supervisor's queue.
async function technicianReport(page, settings, id, evidence) {
  const worker = await page.context().newPage();
  const account = settings.people[technician];
  const errors = [];
  worker.on('pageerror', (error) => errors.push(error.message));
  worker.on('response', (response) => {
    const path = new URL(response.url()).pathname;
    if (path.startsWith('/api/v2/') && response.status() >= 400)
      errors.push(response.status() + ' ' + path);
  });
  const perform = async (_text, target, action) => {
    await target.waitFor();
    await action?.();
  };
  try {
    assert.equal(new URL(settings.url).origin, 'http://127.0.0.1:5278');
    await worker.goto(new URL('#work?kind=MAINTENANCE&id=' + id, settings.url).href);
    await worker.locator('[name=username]').fill(account.username);
    await worker.locator('[name=password]').fill(account.password);
    await button(worker, 'Đăng nhập').click();
    await receive(worker, perform, id);
    await report(worker, perform, id, evidence, 'unrepairable');
    assert.deepEqual(errors, []);
  } finally {
    await worker.close();
  }
}

export async function record({ page, chapter, step, api, settings, evidence }) {
  const path = await requestRepair(api, settings, kettle);
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const tabs = page.getByRole('group', { name: 'Trạng thái bảo trì' });
  const row = page.getByRole('row').filter({ hasText: kettle.asset });
  const incident = page.locator('dialog.room-issue-drawer');
  const click = (text, target) => step(text, target, () => target.click());

  await chapter(1);
  await page.locator('.alert-popup:not([hidden])').first().waitFor({ state: 'hidden' });
  await click(
    'Giám sát buồng phòng vừa chuyển một sự cố sang đội kỹ thuật. Mở Công việc bảo trì.',
    button(nav, 'Công việc bảo trì'),
  );
  await row.waitFor();
  await step('Số bên cạnh mỗi nhóm cho biết có bao nhiêu phiếu ở bước đó.', tabs);
  await click(
    'Chọn Chờ tiếp nhận để xem những việc cần phân công.',
    tabs.getByRole('button', { name: /^Chờ tiếp nhận/ }),
  );
  const search = page.getByLabel('Tìm sự cố / phòng');
  await step('Nhập số phòng 301 để tìm đúng sự cố.', search, () => search.fill('301'));
  await click('Trên dòng ấm siêu tốc, chọn Tiếp nhận hoặc xem.', button(row, 'Tiếp nhận / xem'));
  await step(
    'Đối chiếu tên thiết bị, số phòng và mô tả của lễ tân. Khách báo ấm không đun nóng nước.',
    incident.getByText(kettle.note, { exact: true }).first(),
  );
  const staff = incident.locator('select[name=technician]');
  await step(
    'Danh sách chỉ hiển thị nhân viên đang trong ca. Người đang rảnh được xếp trước. Chọn người sẽ xử lý.',
    staff,
    () => staff.selectOption(String(settings.people[technician].userId)),
  );
  const instructions = incident.getByLabel('Hướng dẫn xử lý');
  await step('Ghi rõ phần cần kiểm tra và kết quả cần báo lại.', instructions, () =>
    instructions.fill(kettle.instruction),
  );
  const assign = button(incident, 'Tiếp nhận và giao sửa chữa');
  await step('Kiểm tra tên nhân viên rồi bấm Tiếp nhận và giao sửa chữa.', assign, async () => {
    await submit(page, assign, path + '/create-repair');
    await incident.getByRole('link', { name: /^Khắc phục/ }).waitFor();
  });
  const { maintenance } = await api(leader, path);
  assert.equal(maintenance.length, 1);
  const id = maintenance[0].workId;
  const attempt = incident.locator('a[href="#work?kind=MAINTENANCE&id=' + id + '"]');
  await step(
    'Phiếu sửa chữa xuất hiện ngay trong sự cố gốc. Đây là nơi bạn theo dõi từng lần xử lý.',
    attempt,
  );
  await click('Đóng chi tiết để trở về danh sách.', button(incident, 'Đóng'));
  await click(
    'Chuyển sang nhóm Đang xử lý để theo dõi công việc vừa giao.',
    tabs.getByRole('button', { name: /^Đang xử lý/ }),
  );
  await step(
    'Nếu sửa thành công, yêu cầu sẽ chuyển sang bước kiểm tra phòng. Với ấm này, ta sẽ xem trường hợp cần thay mới.',
    row.getByText('Đang xử lý', { exact: true }),
  );

  await chapter(2);
  await technicianReport(page, settings, id, evidence);
  await page.locator('.alert-popup:not([hidden])').first().waitFor({ state: 'hidden' });
  await click(
    'Nhân viên vừa gửi kết quả. Bấm Tải lại để cập nhật danh sách.',
    button(page.locator('.housekeeping-filter-panel'), 'Tải lại'),
  );
  await click('Mở lại sự cố của phòng 301.', button(row, 'Xem chi tiết'));
  await step(
    'Dòng Không thể sửa chữa, cần thay thế cho biết lần sửa đã kết thúc nhưng sự cố vẫn cần xử lý.',
    incident.getByText(/Không thể sửa chữa — Cần thay thế/).first(),
  );
  await click('Bấm vào tên công việc để xem báo cáo của nhân viên.', attempt);
  const detail = page.locator('dialog.maintenance-detail');
  await step('Kiểm tra người nhận việc và thời điểm tiếp nhận.', detail.locator('.assignment-summary'));
  const history = detail.locator('.cleaning-report-history');
  await step(
    'Đọc kết luận của nhân viên. Bộ gia nhiệt liền thân ấm nên không thể thay riêng.',
    history.getByText(/^Bộ gia nhiệt/),
  );
  await step(
    'Đây là ảnh phòng minh họa. Khi xem báo cáo thực tế, hãy đối chiếu thiết bị trong ảnh với phiếu sửa chữa.',
    history.locator('img').first(),
  );
  const reason = detail.getByLabel('Kết luận không thể sửa / lý do đề xuất');
  await step('Trong phần Đề xuất thay mới thiết bị, ghi lý do cần thay cả ấm.', reason, () =>
    reason.fill('Bộ gia nhiệt hỏng và không thể thay riêng. Ấm phòng 301 không còn sử dụng được.'),
  );
  const plan = detail.getByLabel('Phương án thay mới');
  await step('Nêu cụ thể thiết bị cần mua, số lượng và nơi lắp đặt.', plan, () =>
    plan.fill('Thay một ấm siêu tốc cùng dung tích tại phòng 301 và thử hoạt động trước khi bàn giao.'),
  );
  const propose = button(detail, 'Gửi OM yêu cầu thay thế');
  await step('Chọn Gửi yêu cầu thay thế để chuyển đề xuất cho quản lý vận hành.', propose, async () => {
    const response = await submit(page, propose, 'work/' + id + '/replacement/propose');
    assert.equal(response.state, 'REPLACEMENT_CONFIRMED');
  });
  await step(
    'Đề xuất đang chờ quản lý vận hành xử lý. Sau khi thiết bị được duyệt và thay mới, giám sát buồng phòng sẽ kiểm tra lại.',
    detail.getByText('Chờ OM xử lý', { exact: true }).first(),
  );
}
