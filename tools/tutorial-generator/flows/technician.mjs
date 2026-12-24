import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { assignRepair, button, kettle, leader, receive, report, submit } from './maintenance-common.mjs';

export async function record({ page, chapter, step, api, settings, evidence }) {
  const lampId = await assignRepair(api, settings, {
    room: '301',
    asset: 'Đèn đầu giường',
    note: 'Đèn đầu giường chập chờn khi bật.',
    instruction: 'Kiểm tra công tắc và thử đèn sau khi xử lý.',
  });
  const kettleId = await assignRepair(api, settings, kettle);
  const coolingId = await assignRepair(api, settings, {
    room: '302',
    asset: 'Điều hòa',
    note: 'Điều hòa phòng 302 chạy nhưng không mát.',
    instruction: 'Kiểm tra hệ thống làm lạnh và báo lại nguyên nhân.',
  });

  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const drawer = page.locator('dialog.maintenance-detail');
  const row = (asset) => page.getByRole('row').filter({ hasText: asset });
  const search = page.getByLabel('Tìm công việc / yêu cầu');
  const click = (text, target) => step(text, target, () => target.click());

  await chapter(1);
  await page.locator('.alert-popup:not([hidden])').first().waitFor({ state: 'hidden' });
  await click(
    'Trong menu bên trái, chọn Công việc sửa chữa để xem các phiếu trưởng đội đã giao.',
    button(nav, 'Công việc sửa chữa'),
  );
  const cooling = row('Điều hòa');
  await step(
    'Đọc tên thiết bị và số phòng trên từng phiếu. Ví dụ, điều hòa ở phòng 302.',
    cooling.locator('strong').first(),
  );
  await click('Bấm Chi tiết ở cuối dòng điều hòa để mở phiếu.', button(cooling, 'Chi tiết'));
  await step(
    'Kiểm tra người giao và xem bạn đã nhận việc chưa. Chỉ có thể đề nghị bàn giao trước khi nhận.',
    drawer.locator('.assignment-summary'),
  );
  await click(
    'Ví dụ, bạn thiếu dụng cụ kiểm tra điều hòa. Chọn Đề nghị bàn giao.',
    button(drawer, 'Đề nghị bàn giao'),
  );
  const handover = page.getByRole('dialog', { name: 'Đề nghị bàn giao', exact: true });
  const reason = handover.getByLabel('Lý do / ghi chú');
  await step('Ghi rõ lý do và phần việc cần người khác tiếp nhận.', reason, () =>
    reason.fill(
      'Tôi chưa có dụng cụ đo chuyên dụng. Nhờ trưởng đội phân công người kiểm tra điều hòa phòng 302.',
    ),
  );
  const send = button(handover, 'Xác nhận');
  await step('Xác nhận để gửi đề nghị cho trưởng đội.', send, () =>
    submit(page, send, 'work/' + coolingId + '/actions/request-handover'),
  );
  await step(
    'Trong lúc chờ bàn giao, bạn chưa thể nhận phiếu này hoặc kết thúc ca.',
    drawer.getByText(/^Đang chờ bàn giao\./),
  );
  assert.equal(await button(drawer, 'Nhận việc').count(), 0);
  await click('Đóng phiếu và chờ trưởng đội tiếp nhận.', button(drawer, 'Đóng'));
  await drawer.waitFor({ state: 'hidden' });
  const path = 'work/' + coolingId;
  const { work } = await api(leader, path);
  await api(leader, path + '/actions/accept-handover-request', {
    rowVersion: work.fields.rowVersion,
    operationKey: randomUUID(),
    reason: 'Đã tiếp nhận để phân công người có dụng cụ phù hợp.',
  });

  await step('Trưởng đội đã nhận bàn giao. Nhập số phòng 301 để tìm các việc còn lại.', search, () =>
    search.fill('301'),
  );
  await cooling.waitFor({ state: 'hidden' });
  const lamp = row('Đèn đầu giường');
  await step(
    'Ở phòng này có hai thiết bị cần kiểm tra. Chọn đúng dòng đèn đầu giường.',
    lamp.locator('strong').first(),
  );
  await click('Mở chi tiết phiếu sửa đèn.', button(lamp, 'Chi tiết'));
  await step('Đối chiếu tầng và số phòng trước khi nhận việc.', drawer.getByText(/· Phòng 301/).first());
  await receive(page, step, lampId, 'Khi đã sẵn sàng, bấm Nhận việc. Hệ thống bắt đầu tính giờ ngay.');
  await step(
    'Kiểm tra giờ nhận tại đây. Sau khi bắt đầu, nút đề nghị bàn giao sẽ biến mất.',
    drawer.getByText(/Giờ nhận:/).first(),
  );

  await chapter(2);
  await report(page, step, lampId, evidence, 'complete');
  await step(
    'Trạng thái Đã sửa chữa thành công cho biết kết quả đã được ghi nhận. Giám sát buồng phòng sẽ kiểm tra lại phòng.',
    drawer.locator('.work-status').filter({ hasText: 'Đã sửa chữa thành công' }),
  );
  await click('Đóng phiếu sửa đèn để quay về danh sách.', button(drawer, 'Đóng'));
  await click('Tiếp theo, mở phiếu ấm siêu tốc của cùng phòng.', button(row(kettle.asset), 'Chi tiết'));
  await receive(page, step, kettleId, 'Bấm Nhận việc để bắt đầu kiểm tra ấm.');
  await report(page, step, kettleId, evidence, 'unrepairable');
  await step(
    'Lần kiểm tra này đã kết thúc. Trạng thái Cần thay thế cho biết thiết bị vẫn còn hỏng.',
    drawer.locator('.work-status').filter({ hasText: 'Cần thay thế' }),
  );
  await step(
    'Cuộn xuống phần Báo cáo ảnh hoàn thành để đối chiếu lý do, thời điểm gửi và ảnh đã lưu.',
    drawer.locator('.cleaning-report-history img').first(),
  );
  await step(
    'Trưởng đội sẽ xem báo cáo và gửi đề xuất mua mới cho quản lý vận hành.',
    drawer.getByText('Chưa có đề xuất', { exact: true }),
  );
}
