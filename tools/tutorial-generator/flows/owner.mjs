export async function record({ page, chapter, step, settings, support, api }) {
  const role = (kind, name) => page.getByRole(kind, { name, exact: true });
  const nav = (name) => role('navigation', 'Điều hướng chính').getByRole('button', { name, exact: true });
  const click = (text, locator) => step(text, locator, () => locator.click());
  const choose = (text, locator, value) => step(text, locator, () => locator.selectOption(value));
  const main = page.getByRole('main');
  const scope = role('combobox', 'Chi nhánh giám sát');
  const filter = role('button', 'Bộ lọc');
  const report = role('combobox', 'Loại báo cáo');
  const row = (name) => main.getByRole('row').filter({ hasText: name }).first();
  await chapter(1);
  await page.locator('.branch-metrics article').first().waitFor();
  await step('Tổng quan ban đầu gộp số liệu của các chi nhánh bạn được phép xem.', scope);
  await click('Mở bộ lọc để xem kỳ thống kê.', filter);
  await step(
    'Ngày bắt đầu và ngày kết thúc giới hạn công việc phát sinh hoặc hoàn thành trong kỳ.',
    page.locator('input[type=date]').first(),
  );
  await choose(
    'Gộp số liệu theo tuần để dễ so sánh các thời điểm trong tháng.',
    role('combobox', 'Gộp biểu đồ theo'),
    'week',
  );
  await step(
    'Biểu đồ cho biết số công việc phát sinh trong từng tuần.',
    role('heading', 'Phát sinh theo tuần (công việc)'),
  );
  await click('Chọn Chi nhánh để so sánh tình hình từng cơ sở.', nav('Chi nhánh'));
  await click(
    'Mở chi tiết chi nhánh Đức Vượng để đối chiếu số phòng và lượng công việc.',
    page.locator('.branch-metrics').getByRole('button', { name: 'Xem chi tiết' }).first(),
  );
  await step(
    'Kiểm tra mã cơ sở và múi giờ trước khi đọc các chỉ số.',
    page.getByRole('dialog').locator('p').first(),
  );
  await click('Đóng bảng thông tin chi nhánh.', role('button', 'Đóng'));
  await choose('Chọn riêng chi nhánh cần theo dõi để thu hẹp phạm vi.', scope, String(settings.branch));

  await chapter(2);
  const rooms = await api('RECEPTION', 'rooms?branchId=' + settings.branch);
  if (rooms.some((room) => room.code === '301' && room.operationalStatus === 'OCCUPIED'))
    await support('checkout', { roomCode: '301' });
  await click('Mở Tình trạng phòng để kiểm tra phòng vừa trả.', nav('Tình trạng phòng'));
  const cleaning = main.getByRole('button', { name: /^Cần phục vụ [1-9]/ });
  await click('Chọn Cần phục vụ để tìm phòng đang chờ dọn.', cleaning);
  await step(
    'Phòng ba không một vừa trả đang cần dọn. Tiếp theo, hãy kiểm tra công việc tương ứng.',
    main.getByText('301', { exact: true }).first(),
  );
  await click('Mở Công việc và vận hành để xem tiến độ buồng phòng.', nav('Công việc & Vận hành'));
  await step(
    'Đối chiếu số phòng, người phụ trách và trạng thái của lượt dọn vừa phát sinh.',
    main.getByText(/301/).first(),
  );
  await click('Chọn Sự cố và bảo trì để kiểm tra các vấn đề kỹ thuật.', nav('Sự cố & Bảo trì'));
  await click('Chuyển sang Bảo trì để theo dõi các công việc sửa chữa.', role('link', 'Bảo trì'));
  await click('Mở Tài sản và kho để kiểm tra nguồn vật tư.', nav('Tài sản & Kho'));
  await click('Chọn Tồn kho và đối chiếu lượng hàng theo từng mặt hàng.', role('link', 'Tồn kho'));
  await step(
    'Ví dụ, hãy tìm dầu gội và đối chiếu lượng đang có với ngưỡng tồn.',
    main.getByText('Dầu gội', { exact: true }).first(),
  );

  await chapter(3);
  await click('Chọn Báo cáo và phân tích.', nav('Báo cáo & Phân tích'));
  await step(
    'Ở mục tổng quan, bạn có thể tải bảng so sánh chi nhánh.',
    role('button', 'Xuất bảng so sánh CSV'),
  );
  await choose('Đổi loại báo cáo sang Tình trạng phòng hiện tại.', report, 'rooms');
  await step('Đối chiếu phòng ba không một với tình trạng vừa xem.', row('301'));
  await step(
    'Chọn Xuất trang để tải các dòng đang hiển thị về máy.',
    role('button', 'Xuất trang CSV'),
    async () => {
      const [file] = await Promise.all([
        page.waitForEvent('download'),
        role('button', 'Xuất trang CSV').click(),
      ]);
      if (await file.failure()) throw Error('Tải báo cáo thất bại');
    },
  );
  await choose('Chọn Chứng từ kho để tra cứu lịch sử nhập xuất theo quyền được cấp.', report, 'documents');
  await step(
    'Xem thời điểm và trạng thái của phiếu nhập. Báo cáo này giúp truy lại biến động của kho.',
    main.locator('tbody tr').first(),
  );
  await click('Mở bộ lọc để kiểm tra khoảng ngày của báo cáo.', filter);
  await step(
    'Chọn lại ngày bắt đầu khi cần tra cứu một khoảng thời gian khác.',
    main.locator('input[type=date]').first(),
  );
}
