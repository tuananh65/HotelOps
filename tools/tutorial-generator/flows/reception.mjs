import assert from 'node:assert/strict';

const button = (scope, name) => scope.getByRole('button', { name, exact: true });

export async function record({ page, chapter, step, api, settings }) {
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const filters = page.locator('.room-board-filters');
  const filter = (name) => filters.getByRole('button', { name: new RegExp('^' + name) });
  const tile = (code) => page.locator('.room-tile').filter({ hasText: code });
  const drawer = page.locator('dialog.room-drawer');
  const confirmation = page.getByRole('dialog', { name: 'Xác nhận thao tác phòng' });
  const search = filters.getByPlaceholder('Số phòng…');
  const requestType = 'Hỗ trợ khách lưu trú';

  await api('OPERATION_MANAGER', 'work/internal-request-types?branchId=' + settings.branch, {
    name: requestType,
    description: 'Ghi số phòng và nội dung khách cần hỗ trợ.',
    requireDescription: true,
    isActive: true,
  });

  const click = (text, target) => step(text, target, () => target.click());
  const fill = (text, target, value) => step(text, target, () => target.fill(value));
  const select = (text, target, label) => step(text, target, () => target.selectOption({ label }));

  async function submit(text, target, path, verify) {
    await step(text, target, async () => {
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) => r.request().method() === 'POST' && new URL(r.url()).pathname.endsWith(path),
        ),
        target.click(),
      ]);
      assert.ok(response.ok(), response.url() + ' · ' + response.status());
      await verify(await response.json());
    });
  }

  async function confirmRoom(text, action, expected, badge) {
    const confirm = button(confirmation, 'Xác nhận');
    await submit(text, confirm, '/actions/' + action, async ({ room }) => {
      assert.equal(room.fields.operationalStatus, expected);
      if (expected === 'DIRTY') assert.ok(room.fields.currentCleaningWorkId, 'Thiếu việc dọn theo tầng');
      await confirmation.waitFor({ state: 'hidden' });
      await drawer.locator('.toolbar').getByText(badge, { exact: true }).waitFor();
    });
  }

  await chapter(1);
  await tile('304').waitFor();
  await step(
    'Trong ca lễ tân, mở Phòng để xem tình trạng phòng tại chi nhánh đang trực.',
    button(nav, 'Phòng'),
  );
  await step(
    'Con số bên cạnh mỗi trạng thái cho biết có bao nhiêu phòng trong nhóm. Xem riêng nhóm Bảo trì trước khi tư vấn cho khách.',
    filters.locator('.tabs'),
  );
  await click('Chọn Sẵn sàng để tìm phòng có thể đón khách.', filter('Sẵn sàng'));
  await fill('Nếu đã biết số phòng, nhập vào ô Tìm phòng. Ví dụ, phòng 303.', search, '303');
  await step(
    'Đọc hạng phòng và sức chứa. Phòng này phù hợp cho hai người.',
    tile('303').locator('.room-facts'),
  );
  await fill('Xóa số vừa nhập để xem các phòng sẵn sàng khác.', search, '');
  await click('Trở về Tất cả để theo dõi phòng khi trạng thái thay đổi.', filter('Tất cả'));

  await chapter(2);
  await click('Chọn phòng 303 để mở chi tiết.', tile('303'));
  await click('Khách muốn giữ phòng. Chọn Đặt phòng.', button(drawer, 'Đặt phòng'));
  await confirmRoom(
    'Bấm Xác nhận. Trạng thái Đã đặt cho biết phòng được giữ và khách chưa vào ở.',
    'reserve',
    'RESERVED',
    'Đã đặt',
  );
  await step(
    'Nếu khách đổi ý trước khi vào ở, chọn Hủy đặt phòng rồi xác nhận để trả phòng về Sẵn sàng.',
    button(drawer, 'Hủy đặt phòng'),
  );
  await click(
    'Khi khách có mặt, đối chiếu số phòng rồi chọn Khách đến nhận phòng.',
    button(drawer, 'Khách đến nhận phòng'),
  );
  await confirmRoom('Xác nhận để ghi nhận khách đã vào ở.', 'check-in', 'OCCUPIED', 'Có khách');
  await click('Khách cần đổi sang phòng yên tĩnh hơn. Chọn Chuyển phòng.', button(drawer, 'Chuyển phòng'));
  await select(
    'Chọn phòng 304 trong danh sách phòng sẵn sàng.',
    confirmation.locator('[name=target]'),
    '304',
  );
  await fill(
    'Ghi lý do chuyển để người trực ca sau có thể tra cứu.',
    confirmation.locator('[name=reason]'),
    'Khách đề nghị đổi sang phòng yên tĩnh hơn.',
  );
  await step(
    'Nếu chuyển khi khách mới đặt, phòng cũ sẽ sẵn sàng trở lại. Khách này đã vào ở nên phòng cũ cần dọn.',
    confirmation.locator('.hint'),
  );
  await confirmRoom('Xác nhận chuyển khách sang phòng 304.', 'move', 'DIRTY', 'Cần dọn dẹp');
  await click('Đóng chi tiết để kiểm tra cả hai phòng trên bảng.', button(drawer, 'Đóng'));
  await tile('304').getByText('Có khách', { exact: true }).waitFor();
  await step('Phòng 303 cần dọn dẹp. Phòng 304 đã có khách.', tile('304'));

  await chapter(3);
  await click('Khi khách rời khách sạn, lọc theo nhóm Có khách.', filter('Có khách'));
  await click('Mở đúng phòng khách đang ở, trong ví dụ này là 304.', tile('304'));
  await click('Chọn Trả phòng và đọc lưu ý về việc vệ sinh sau khi khách đi.', button(drawer, 'Trả phòng'));
  await confirmRoom('Chỉ xác nhận khi khách đã rời phòng.', 'check-out', 'DIRTY', 'Cần dọn dẹp');
  await step(
    'Xem Sự kiện phòng để đối chiếu thời điểm và người thực hiện từng thao tác.',
    drawer.locator('.history'),
  );
  await click('Đóng lịch sử để trở lại bảng phòng.', button(drawer, 'Đóng'));
  await click('Mở nhóm Cần dọn dẹp để kiểm tra các phòng vừa bàn giao.', filter('Cần dọn dẹp'));
  await tile('303').waitFor();
  await step(
    'Tầng này có người trực nên hệ thống đã tự giao việc dọn cho cả hai phòng. Chờ phòng trở lại Sẵn sàng trước khi đón khách mới.',
    tile('304'),
  );

  await chapter(4);
  await click('Có khách báo rò nước ở phòng 301. Mở lại nhóm Có khách.', filter('Có khách'));
  await click('Chọn phòng 301 để gắn báo cáo với đúng phòng.', tile('301'));
  await click('Trong ca trực, chọn Báo sự cố.', drawer.getByRole('link', { name: 'Báo sự cố' }));
  const report = page.getByRole('dialog', { name: 'Báo cáo sự cố phòng' });
  await select('Chọn loại Hư hỏng trong phòng.', report.getByLabel('Loại báo cáo'), 'Hư hỏng trong phòng');
  await click(
    'Khi chưa xác định thiết bị cụ thể, chọn Sự cố khác trong phòng.',
    button(report, 'Sự cố khác trong phòng'),
  );
  await fill(
    'Mô tả hiện tượng và vị trí để giám sát kiểm tra.',
    report.getByLabel(/^Mô tả tình trạng/),
    'Khách báo nước rỉ liên tục dưới chậu rửa trong phòng tắm.',
  );
  await submit('Bấm Gửi báo cáo.', button(report, 'Gửi báo cáo'), '/work/room-issues/batch', ({ workIds }) =>
    assert.equal(workIds.length, 1),
  );
  await step(
    'Theo dõi tình trạng xử lý ngay trong phiếu sự cố.',
    drawer.locator('.room-issue-detail > p').first(),
  );
  await click('Đóng phiếu sau khi kiểm tra lại nội dung.', button(drawer, 'Đóng'));
  await click(
    'Với đề nghị hỗ trợ khác của khách, mở Công việc và yêu cầu.',
    button(nav, 'Công việc & yêu cầu'),
  );
  await click(
    'Chọn Yêu cầu thông thường để phối hợp với bộ phận khác.',
    button(page.locator('.request-tabs'), 'Yêu cầu thông thường'),
  );
  await click('Bấm Tạo mới để lập phiếu.', button(page, '+ Tạo mới'));
  const form = page.getByRole('dialog');
  await select(
    'Chọn loại yêu cầu mà chi nhánh đã cấu hình cho tình huống này.',
    form.locator('[name=categoryId]'),
    requestType,
  );
  await select(
    'Khách cần tìm đồ để quên. Chọn nơi nhận là bộ phận Buồng phòng.',
    form.locator('[name=requestRecipient]'),
    'Buồng phòng',
  );
  await fill(
    'Đặt tiêu đề ngắn gọn, kèm số phòng.',
    form.locator('[name=title]'),
    'Tìm kính để quên tại phòng 304',
  );
  await fill(
    'Ghi vị trí cần kiểm tra và cách phản hồi cho lễ tân.',
    form.locator('[name=description]'),
    'Khách vừa trả phòng, nhờ kiểm tra kính trên bàn cạnh cửa sổ và báo lại quầy lễ tân.',
  );
  await select('Gắn yêu cầu với phòng 304.', form.locator('[name=roomId]'), '304');
  const sender = form.locator('[name=requesterDepartmentId]');
  await select('Chọn Lễ tân ở ô Bộ phận yêu cầu.', sender, 'Lễ tân');
  await submit(
    'Kiểm tra nơi nhận rồi bấm Tạo công việc để gửi phiếu.',
    button(form, 'Tạo công việc'),
    '/api/v2/work',
    ({ fields }) => assert.equal(fields.kind, 'INTERNAL_REQUEST'),
  );
  await step(
    'Lưu mã phiếu và theo dõi trạng thái tại đây để phản hồi cho khách.',
    drawer.locator('.work-status'),
  );
}
