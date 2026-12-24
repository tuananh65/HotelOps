import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const link = (scope, name) => scope.getByRole('link', { name, exact: true });
const row = (scope, hasText) => scope.getByRole('row').filter({ hasText });

export async function record({ page, chapter, step, api, settings, support }) {
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const dialog = (name) => page.getByRole('dialog', { name, exact: true });
  const click = (text, target) => step(text, target, () => target.click());
  const navigate = (text, name) => click(text, button(nav, name));
  const fill = (text, target, value) => step(text, target, () => target.fill(value));
  const select = (text, target, label) => step(text, target, () => target.selectOption({ label }));
  const staff = settings.people.HK_STAFF.fullName;

  async function submit(text, target, path) {
    let result;
    await step(text, target, async () => {
      const [response] = await Promise.all([
        page.waitForResponse((r) => r.request().method() === 'POST' && path.test(new URL(r.url()).pathname)),
        target.click(),
      ]);
      assert.ok(response.ok(), response.url() + ' · ' + response.status());
      result = await response.json();
    });
    return result;
  }

  await support('checkout', { roomCode: '301' });
  const branchId = settings.branch;
  const { departments } = await api('RECEPTION', 'workspace/options?branchId=' + branchId);
  const requestTitle = 'Kiểm tra kính để quên ở phòng 301';
  await api('RECEPTION', 'work', {
    branchId,
    kind: 'INTERNAL_REQUEST',
    title: requestTitle,
    description: 'Nhờ kiểm tra bàn cạnh cửa sổ và báo lại cho quầy lễ tân.',
    roomId: settings.roomId,
    departmentId: departments.find((d) => d.name === 'Buồng phòng').departmentId,
    requesterDepartmentId: departments.find((d) => d.name === 'Lễ tân').departmentId,
  });
  const { kit, warehouseId } = await api(
    'HK_STAFF',
    'requests/refill-options?branchId=' + branchId + '&initial=true',
  );
  await api('HK_STAFF', 'requests/materials', {
    branchId,
    warehouseId,
    initial: true,
    kitVersion: kit.version,
    items: kit.lines
      .filter((line) => line.quantity > 0)
      .map(({ itemId, quantity }) => ({ itemId, quantity })),
    linenRecipientId: settings.people.STOREKEEPER.userId,
    reason: 'Cấp vật tư đầu ca cho nhân viên buồng phòng.',
    operationKey: randomUUID(),
  });
  // The initial dashboard was loaded before the departure and requests.
  await page.reload({ waitUntil: 'domcontentloaded' });

  await chapter(1);
  await navigate('Mở Tổng quan vận hành để cập nhật tình hình trong chi nhánh.', 'Tổng quan vận hành');
  await step('Kiểm tra tên chi nhánh trước khi xem số liệu hoặc phân công.', page.locator('.topbar-branch'));
  await step(
    'Ở phần yêu cầu vật tư, xem riêng số phiếu chờ duyệt và số phiếu đã duyệt đang chờ xuất. Chọn từng ô để tra danh sách.',
    page.getByRole('region', { name: 'Yêu cầu vật tư' }).locator('.branch-metrics'),
  );
  await step(
    'Mỗi nhóm công việc có số việc đang xử lý và số việc quá hạn. Phòng 301 vừa được trả nên đã phát sinh việc dọn.',
    page.locator('.branch-metrics article').filter({ hasText: 'Dọn phòng' }),
  );
  await step(
    'Kéo xuống Công việc cần xử lý để kiểm tra tài sản, vật tư dưới định mức và các lượt điều chuyển đang giao.',
    page.locator('.operations-action-center .metrics'),
  );

  await chapter(2);
  await navigate('Chọn Nhân sự để xem ai đang làm việc tại chi nhánh.', 'Nhân sự');
  await select('Lọc bộ phận Buồng phòng.', page.getByRole('combobox', { name: 'Bộ phận' }), 'Buồng phòng');
  await select(
    'Chọn Đang trong ca để xem người đang trực.',
    page.getByRole('combobox', { name: 'Ca làm việc' }),
    'Đang trong ca',
  );
  await fill(
    'Nhập tên hoặc mã nhân viên để tìm đúng người.',
    page.getByPlaceholder('Tên hoặc mã nhân viên'),
    'Minh Anh',
  );
  await click('Mở Thông tin chi tiết của Nguyễn Minh Anh.', button(row(page, staff), 'Thông tin chi tiết'));
  const employee = dialog(staff);
  await step(
    'Đối chiếu ngày trực, giờ bắt đầu, giờ kết thúc và trạng thái của từng ca trong tuần.',
    employee.locator('tbody tr').first(),
  );
  await click('Đóng hồ sơ để chuyển sang phần xếp lịch.', button(employee, 'Đóng'));

  await chapter(3);
  await click('Chọn Mở lịch làm việc.', link(page, 'Mở lịch làm việc'));
  const audience = page.locator('.workday-audience select');
  await select(
    'Trong mục Đối tượng, chọn Nhân viên buồng phòng của bộ phận Buồng phòng.',
    audience,
    'Nhân viên buồng phòng · Buồng phòng',
  );
  await click('Bấm Cấu hình ca để kiểm tra các khung giờ của nhóm này.', button(page, 'Cấu hình ca'));
  await click('Chọn Cấu hình ba ca để xem toàn bộ lịch trực trong một ngày.', button(page, 'Cấu hình 3 ca'));
  const cycle = dialog('Thiết lập 3 ca buồng phòng');
  await step(
    'Ca đêm từ không giờ đến tám giờ. Mỗi khung kéo dài tám tiếng.',
    cycle.locator('fieldset').nth(0),
  );
  await step(
    'Ca sáng từ tám giờ đến mười sáu giờ. Bạn có thể đổi tên ca theo cách gọi của chi nhánh.',
    cycle.getByLabel('Tên ca 2'),
  );
  await fill(
    'Sức chứa là số người tối đa được phân vào ca. Ở đây, đặt một người trực ca sáng.',
    cycle.getByLabel('Sức chứa ca 2'),
    '1',
  );
  await step(
    'Ca chiều từ mười sáu giờ đến nửa đêm. Ngày trên lịch là ngày bắt đầu ca.',
    cycle.locator('fieldset').nth(2),
  );
  const configured = await submit(
    'Kiểm tra cả ba khung giờ rồi bấm Xác nhận để lưu mẫu.',
    button(cycle, 'Xác nhận'),
    /\/workday\/housekeeping-cycle$/,
  );
  assert.equal(configured.shifts.length, 3);
  assert.equal(configured.shifts.find((s) => s.startMinute === 480).capacity, 1);
  await step(
    'Kiểm tra cột số người của ca sáng. Tiếp theo, bạn cần chọn người trực cụ thể trên lịch.',
    row(page, 'Ca sáng').locator('[data-label="Số người"]').filter({ hasText: /^1$/ }),
  );

  await chapter(4);
  await click('Bấm Quay lại lịch để giữ đúng nhóm vừa cấu hình.', button(page, 'Quay lại lịch'));
  await page.locator('.shift-person').filter({ hasText: staff }).waitFor();
  await click('Chuyển sang tuần sau. Mỗi hàng là một ca và mỗi cột là một ngày.', button(page, 'Tuần sau'));
  await page.locator('.shift-person').filter({ hasText: staff }).waitFor({ state: 'detached' });
  const morning = page.getByRole('button', { name: /^Phân Ca sáng ngày / }).first();
  await click('Tại cột thứ Hai, chọn Phân ca trên dòng Ca sáng.', morning);
  const assignment = dialog('Phân công ca');
  await step(
    'Phạm vi có thể là ngày, tuần hoặc tháng. Giữ một ngày để xếp riêng ca thứ Hai.',
    assignment.getByLabel('Phạm vi phân ca'),
  );
  await click('Mở Sức chứa theo ngày để kiểm tra số chỗ trống.', assignment.locator('summary'));
  const person = assignment.locator('.workday-people').getByRole('checkbox', { name: /Minh Anh/ });
  await step('Đánh dấu Nguyễn Minh Anh trong danh sách nhân viên đủ điều kiện.', person, () =>
    person.check(),
  );
  const pair = assignment.getByRole('combobox', { name: /^Cặp tầng của/ });
  await step('Chọn cặp tầng ba và bốn. Các phòng thuộc hai tầng này sẽ được giao theo ca trực.', pair, () =>
    pair.selectOption({ index: 1 }),
  );
  const holiday = assignment.getByRole('checkbox', { name: /Tôi đã xem/ });
  if (await holiday.isVisible()) {
    await step(
      'Ngày được chọn có mốc lễ. Sau khi rà soát lịch, đánh dấu xác nhận nếu vẫn cần người trực.',
      holiday,
      () => holiday.check(),
    );
  }
  await step(
    'Đối chiếu tổng lượt phân công. Với buồng phòng, hãy rà lại nếu có cảnh báo vượt bốn mươi giờ trong tuần.',
    assignment.getByText(/^Sẽ tạo/),
  );
  const saved = await submit(
    'Bấm Xác nhận phân ca.',
    button(assignment, 'Xác nhận phân ca'),
    /\/workday\/assignments\/batch$/,
  );
  assert.equal(saved.count, 1);
  assert.equal(saved.assignments[0].fields.userId, settings.people.HK_STAFF.userId);
  assert.ok(saved.assignments[0].fields.firstFloorLocationId);
  assert.ok(saved.assignments[0].fields.secondFloorLocationId);
  await click(
    'Mở thẻ nhân viên vừa xuất hiện để kiểm tra lịch đã lưu.',
    page.locator('.shift-person').filter({ hasText: staff }),
  );
  const detail = dialog('Chi tiết ca làm việc');
  await step(
    'Kiểm tra lại cặp tầng phụ trách, ngày làm việc và trạng thái phân công.',
    detail.getByText(/^Cặp tầng phụ trách/),
  );
  await click('Đóng chi tiết sau khi đối chiếu.', button(detail, 'Đóng'));

  await chapter(5);
  await navigate('Để kiểm tra một phòng vừa trả, mở Tình trạng phòng.', 'Tình trạng phòng');
  await click(
    'Lọc nhóm Cần phục vụ.',
    page.locator('.room-board-filters').getByRole('button', { name: /^Cần phục vụ/ }),
  );
  await click('Chọn phòng 301.', page.locator('.room-tile').filter({ hasText: '301' }));
  await step(
    'Tổng quan cho biết tình trạng phòng, việc vệ sinh và kết quả kiểm tra gần nhất.',
    page.locator('section[aria-label="Tổng quan"]'),
  );
  await step(
    'Khi cần đối chiếu các lượt trước, kéo xuống phần Lịch sử.',
    page.locator('section[aria-label="Lịch sử"] h2'),
  );
  await click('Quay về danh sách phòng.', button(page, '← Danh sách phòng'));
  await navigate('Mở Buồng phòng và Bảo trì để theo dõi công việc liên quan.', 'Buồng phòng & Bảo trì');
  const tabs = page.locator('.tabs[aria-label="Buồng phòng và bảo trì"]');
  const cleaning = row(page, 'Dọn phòng 301');
  await step('Trong mục Dọn phòng, đối chiếu số phòng với trạng thái và hạn xử lý.', cleaning);
  await click('Mở dòng công việc để tra cứu tiến độ.', cleaning.getByRole('button'));
  await step(
    'Kiểm tra trạng thái trước khi trao đổi với giám sát buồng phòng.',
    dialog('Dọn phòng 301').locator('.work-status'),
  );
  await click('Đóng phiếu để xem các nhóm khác.', button(dialog('Dọn phòng 301'), 'Đóng'));
  await click(
    'Mở Kiểm tra phòng để theo dõi các lượt kiểm tra. Nếu phải vệ sinh lại, xem mục Làm lại bên cạnh.',
    link(tabs, 'Kiểm tra phòng'),
  );
  await click('Chuyển sang Bảo trì để tra cứu công việc sửa chữa.', link(tabs, 'Bảo trì'));
  await click('Mở Bộ lọc để thu hẹp danh sách theo trạng thái và thời gian.', button(page, 'Bộ lọc'));
  await select(
    'Chọn trạng thái cần theo dõi, ví dụ các công việc quá hạn.',
    page.getByRole('combobox', { name: 'Trạng thái', exact: true }),
    'Quá hạn',
  );

  await chapter(6);
  await navigate('Chọn Tài sản để ghi nhận thiết bị vừa bàn giao cho phòng.', 'Tài sản');
  await click('Chọn Thêm tài sản cố định.', button(page, '+ Thêm tài sản cố định'));
  const registration = dialog('Thêm tài sản cố định');
  await step(
    'Giữ chế độ Một phòng cho chiếc đèn này. Khi lắp đồng loạt, chọn Nhiều phòng.',
    registration.getByRole('group', { name: 'Chế độ đăng ký' }),
  );
  await select('Chọn loại Đèn bàn từ danh mục.', registration.getByLabel('Loại tài sản'), 'Đèn bàn');
  await select(
    'Chọn phòng 301, rồi kiểm tra tên tài sản được gợi ý.',
    registration.getByLabel('Phòng', { exact: true }),
    '301',
  );
  await step(
    'Đối chiếu tình trạng ban đầu với hiện trạng thiết bị khi nhận.',
    registration.getByLabel('Tình trạng ban đầu'),
  );
  await click(
    'Mở Thông tin bổ sung để ghi số sê ri, ngày mua hoặc hạn bảo hành.',
    registration.locator('summary'),
  );
  await fill('Nhập số sê ri in trên thân đèn.', registration.getByLabel('Số sê-ri'), 'DB-301-026');
  await submit(
    'Bấm Xem trước để kiểm tra số lượng và phòng nhận.',
    button(registration, 'Xem trước'),
    /\/assets\/registration-preview$/,
  );
  await click('Mở mã dự kiến. Hệ thống sẽ kiểm tra lại mã khi lưu.', registration.locator('summary'));
  const receipt = await submit(
    'Chọn Lưu tài sản.',
    button(registration, 'Lưu tài sản'),
    /\/assets\/register$/,
  );
  assert.equal(receipt.assetCodes.length, 1);
  const [code] = receipt.assetCodes;
  await step(
    'Đây là mã đã cấp cho đèn bàn. Dùng mã này khi tra cứu và đối chiếu thiết bị.',
    registration.getByText(code, { exact: true }),
  );
  await click('Đóng biên nhận để xem tài sản theo vị trí.', button(registration, 'Đóng').last());
  const tree = page.getByRole('region', { name: 'Tài sản theo tầng và phòng' });
  await click('Mở tầng ba.', tree.locator('summary').filter({ hasText: 'Tầng 3' }));
  await click(
    'Chọn phòng 301 để xem các thiết bị trong phòng.',
    tree.locator('summary').filter({ hasText: 'Phòng 301' }),
  );
  await click('Đối chiếu mã đèn vừa cấp rồi mở Chi tiết.', button(row(tree, code), 'Chi tiết'));
  const lamp = dialog('Đèn bàn phòng 301');
  await click(
    'Khi kiểm kê, chọn Cập nhật tình trạng nếu thiết bị có thay đổi.',
    button(lamp, 'Cập nhật tình trạng'),
  );
  const change = dialog('Xác nhận thao tác tài sản');
  await step(
    'Chọn tình trạng thực tế và ghi lý do. Nếu đánh dấu thất lạc, hệ thống sẽ gỡ vị trí hiện tại.',
    change.locator('[name=condition]'),
  );
  await click('Đèn vẫn hoạt động tốt, nên bấm Hủy để giữ thông tin đã ghi nhận.', button(change, 'Hủy'));
  await step('Xem Lịch sử tài sản để tra cứu các lần thay đổi.', lamp.locator('.history'));
  await click('Đóng hồ sơ đèn bàn.', button(lamp, 'Đóng'));

  await chapter(7);
  await navigate('Mở Yêu cầu nội bộ để xem những việc cần phối hợp giữa các bộ phận.', 'Yêu cầu nội bộ');
  await fill(
    'Lễ tân nhờ tìm kính khách để quên. Nhập từ khóa vào ô Tìm yêu cầu.',
    page.getByPlaceholder('Tên yêu cầu…'),
    'kính',
  );
  await step(
    'Đọc tên phiếu, loại yêu cầu và trạng thái hiện tại trên cùng một dòng.',
    row(page, requestTitle),
  );
  await click(
    'Chuyển sang Yêu cầu vật tư để xem các phiếu cấp phát.',
    button(page.locator('.request-tabs'), 'Yêu cầu vật tư'),
  );
  await step(
    'Đối chiếu các phiếu đầu ca đang chờ thủ kho duyệt trước khi kiểm tra tồn kho.',
    page.getByText('Chờ duyệt', { exact: true }).filter({ visible: true }).first(),
  );
  await navigate('Mở Kho và Vật tư để kiểm tra khả năng đáp ứng.', 'Kho & Vật tư');
  await fill(
    'Ví dụ, nhập dầu gội vào ô Tìm vật tư.',
    page.getByLabel('Tìm vật tư', { exact: true }),
    'Dầu gội',
  );
  await step(
    'So sánh lượng có thể cấp với mức tối thiểu. Tồn cơ sở tính theo chứng từ đã ghi sổ.',
    row(page, 'Dầu gội'),
  );
  await navigate('Chọn Báo cáo và Nhật ký để đối chiếu dữ liệu trước khi bàn giao.', 'Báo cáo & Nhật ký');
  await select(
    'Chọn báo cáo Tài sản hiện tại để kiểm tra chiếc đèn vừa đăng ký.',
    page.locator('.report-controls select'),
    'Tài sản hiện tại',
  );
  await step('Tìm đúng mã tài sản và đối chiếu tình trạng trên báo cáo.', row(page, code));
  const csv = button(page, 'Xuất CSV');
  await step('Bấm Xuất để tải bảng dữ liệu về máy.', csv, async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), csv.click()]);
    assert.ok((await readFile(await download.path(), 'utf8')).includes(code));
  });
  await click('Để xem ai đã thực hiện thay đổi, chọn Nhật ký.', link(page, 'Nhật ký'));
  await step(
    'Đối chiếu thời điểm, hành động, đối tượng và người thực hiện. Dùng ô tìm kiếm để tra một đối tượng cụ thể.',
    page.locator('table.mobile-records tbody tr').first(),
  );
}
