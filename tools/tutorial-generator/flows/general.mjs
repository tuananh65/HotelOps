export async function record({ page, chapter, step, settings }) {
  const account = settings.people.RECEPTION;
  const button = (name) => page.getByRole('button', { name, exact: true });
  const click = (text, target) => step(text, target, () => target.click());
  const username = page.locator('input[name=username]');
  const password = page.locator('input[name=password]');

  await chapter(1);
  await step(
    'Nhập tên đăng nhập do quản trị viên cấp. Bạn có thể thấy ví dụ của lễ tân ở đây.',
    username,
    () => username.fill(account.username),
  );
  await step('Nhập mật khẩu của bạn. Các ký tự được che khi gõ.', password, () =>
    password.fill(account.password),
  );
  await step(
    'Nếu quên mật khẩu, chọn liên kết này để bắt đầu khôi phục tài khoản.',
    button('Quên mật khẩu?'),
  );
  await step('Chọn Đăng nhập để mở màn hình làm việc.', button('Đăng nhập'), async () => {
    await button('Đăng nhập').click();
    await page.locator('.topbar-branch').waitFor();
    await page.getByRole('button', { name: /^Có khách [1-9]/ }).waitFor();
  });
  await click('Bấm vào tên ở góc trên để kiểm tra tài khoản đang dùng.', button('Thông tin cá nhân'));
  const detail = page.getByRole('dialog');
  await step(
    'Đối chiếu họ tên với mã nhân viên. Nếu bạn dùng máy chung, hãy kiểm tra đúng người trước khi làm việc.',
    detail.locator('input[name=fullName]'),
  );
  await step(
    'Kiểm tra địa chỉ thư điện tử để có thể nhận thông tin khôi phục tài khoản.',
    detail.locator('input[name=email]'),
  );
  await click(
    'Đóng cửa sổ để quay lại màn hình chính.',
    detail.getByRole('button', { name: 'Đóng', exact: true }),
  );

  await chapter(2);
  await step(
    'Góc trên bên trái hiển thị tên và mã chi nhánh. Tài khoản trong ví dụ này làm tại Đức Vượng Demo.',
    page.locator('.topbar-branch'),
  );
  await click('Chọn biểu tượng chuông để mở danh sách thông báo.', button('Thông báo'));
  const notifications = page.locator('.notification-list');
  await notifications.waitFor();
  const unread = notifications.getByRole('button', { name: 'Đánh dấu đã đọc' }).first();
  if (await unread.isVisible()) {
    await click('Đọc nội dung rồi đánh dấu đã đọc để cập nhật danh sách.', unread);
  } else {
    await step(
      'Xem danh sách tại đây. Khi có thông báo cần xác nhận, hãy đọc kỹ nội dung trước khi xác nhận.',
      notifications.locator('article, .empty').first(),
    );
  }
  await click('Thu gọn thanh điều hướng nếu bạn cần thêm chỗ để xem dữ liệu.', button('Thu gọn điều hướng'));
  await click('Bấm lại vào mũi tên để hiện tên các mục.', button('Mở rộng điều hướng'));

  await chapter(3);
  await click('Chọn Tổng quan để xem các ca làm của bạn.', button('Tổng quan'));
  const summary = page.getByRole('region', { name: 'Thống kê ca làm của tôi' });
  await step(
    'Mặc định, bạn thấy thống kê theo tuần. Hai mốc ngày bên dưới cho biết khoảng thời gian đang xem.',
    summary.locator('small').first(),
  );
  await click('Chọn Ngày để kiểm tra ca trực hôm nay.', button('Ngày'));
  await step(
    'Dòng Đang trong ca cho biết ca nào đang được tính giờ. Ở đây có một ca đang diễn ra.',
    summary.getByRole('listitem').filter({ hasText: 'Đang trong ca' }),
  );
  await click('Chuyển sang Tháng để kiểm tra tổng số giờ đã làm.', button('Tháng'));
  await step(
    'Tổng giờ chỉ tính các ca đã kết thúc, dựa trên giờ vào và ra thực tế.',
    summary.locator('.attendance-hours'),
  );
  await click('Chọn Tuần để trở về kỳ xem ban đầu.', button('Tuần'));
  await step('Khi rời máy, chọn Đăng xuất ở góc trên bên phải.', button('Đăng xuất'), async () => {
    await button('Đăng xuất').click();
    await username.waitFor();
  });
  await step(
    'Màn hình đăng nhập xuất hiện trở lại. Phiên làm việc trên máy này đã đóng.',
    button('Đăng nhập'),
  );
}
