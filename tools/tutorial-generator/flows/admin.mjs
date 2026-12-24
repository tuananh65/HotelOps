import { randomUUID } from 'node:crypto';

export async function record({ page, chapter, step, settings }) {
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const modal = page.getByRole('dialog');
  const main = page.getByRole('main');
  const click = (text, locator) => step(text, locator, () => locator.click());
  const input = (text, name, value) => {
    const target = modal.locator('input[name=' + name + ']');
    return step(text, target, () => target.fill(value));
  };
  const choose = (text, target, label) => step(text, target, () => target.selectOption({ label }));
  await chapter(1);
  await click('Từ trang tổng quan, mở Cấu trúc khách sạn.', button('Cấu trúc khách sạn', nav));
  await click(
    'Bấm vào tên khách sạn để mở danh sách các tầng.',
    main.locator('summary').filter({ hasText: 'Đức Vượng Demo' }),
  );
  await click('Mở tầng ba để xem các phòng trực thuộc.', main.getByRole('button', { name: /^Tầng 3 / }));
  await step(
    'Các phòng được xếp dưới đúng tầng. Kiểm tra số phòng trước khi điều chỉnh.',
    button('Phòng 301'),
  );
  await click(
    'Chọn liên kết thông tin và chỉnh sửa chi nhánh.',
    page.getByRole('link', { name: 'Thông tin & chỉnh sửa chi nhánh' }),
  );
  await step(
    'Dùng nút Thêm tầng hoặc khu vực để khai báo vị trí mới cho khách sạn.',
    button('+ Thêm tầng / khu vực'),
  );
  await chapter(2);
  await click('Chuyển đến Nhân sự và truy cập.', button('Nhân sự & truy cập', nav));
  await click('Kiểm tra danh sách trước rồi chọn Tạo tài khoản.', button('+ Tạo tài khoản'));
  await input(
    'Nhập tên đăng nhập riêng cho nhân viên. Mã nhân viên sẽ được tạo tự động.',
    'username',
    'demo.lananh',
  );
  await input('Ghi họ tên đầy đủ để đồng nghiệp dễ nhận diện.', 'fullName', 'Võ Lan Anh');
  await input(
    'Điền địa chỉ thư điện tử của nhân viên. Ở đây ta dùng địa chỉ mẫu.',
    'email',
    'lananh@example.com',
  );
  await step('Chọn đúng chi nhánh nhân viên làm việc.', modal.locator('select[name=branchId]'), () =>
    modal.locator('select[name=branchId]').selectOption(String(settings.branch)),
  );
  await choose('Chọn bộ phận Lễ tân.', modal.locator('select[name=departmentId]'), 'Lễ tân');
  await input(
    'Đặt mật khẩu tạm đáp ứng các điều kiện hiển thị bên dưới.',
    'password',
    'Dv!7' + randomUUID().slice(0, 10),
  );
  await step(
    'Mật khẩu tạm có hiệu lực trong hai mươi bốn giờ. Nhân viên cần đổi khi đăng nhập lần đầu.',
    modal.getByText(/Mật khẩu tạm có hiệu/),
  );
  await step('Bấm Tạo tài khoản để lưu hồ sơ.', button('Tạo tài khoản', modal), async () => {
    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/v2/users') && r.request().method() === 'POST'),
      button('Tạo tài khoản', modal).click(),
    ]);
    if (!res.ok()) throw Error('Tạo tài khoản ' + res.status() + ': ' + (await res.json()).code);
    await modal.waitFor({ state: 'hidden' });
  });
  const search = page.getByRole('searchbox', { name: 'Tìm tài khoản' });
  await step('Tìm lại nhân viên vừa tạo theo tên đăng nhập.', search, () => search.fill('demo.lananh'));
  const row = main.getByRole('row').filter({ hasText: 'demo.lananh' });
  await step(
    'Kiểm tra cột trạng thái. Công tắc ở đây dùng để kích hoạt hoặc ngừng tài khoản.',
    row.getByRole('switch'),
  );
  await chapter(3);
  await click('Chọn Quản lý trên đúng dòng của nhân viên mới.', button('Quản lý', row));
  await click('Chọn Gán vai trò để cấp quyền theo công việc.', button('Gán vai trò', modal));
  await choose('Chọn vai trò Lễ tân cho nhân viên ở quầy.', modal.locator('select[name=roleId]'), 'Lễ tân');
  await click('Kiểm tra lại lựa chọn rồi bấm Xác nhận.', button('Xác nhận', modal));
  await step(
    'Kiểm tra vai trò vừa cấp trong danh sách ở cuối hồ sơ.',
    modal.getByRole('region', { name: 'Vai trò đã cấp' }).getByText('Lễ tân', { exact: false }).first(),
  );
  await click('Đóng hồ sơ cá nhân.', button('Đóng', modal));
  await click('Mở Cấu hình hệ thống để kiểm tra quyền của một vai trò.', button('Cấu hình hệ thống', nav));
  await click(
    'Tại dòng Lễ tân, chọn Phân quyền.',
    button('Phân quyền', main.getByRole('row').filter({ hasText: 'Lễ tân' })),
  );
  const selected = modal
    .locator('tr')
    .filter({ has: page.locator('input:checked') })
    .first();
  await step(
    'Dấu tích cho biết quyền đã cấp. Cột bên cạnh thể hiện phạm vi áp dụng.',
    selected.getByRole('combobox'),
  );
  await click(
    'Mọi thay đổi ở đây sẽ tác động đến cả nhóm. Đóng cửa sổ sau khi kiểm tra.',
    button('Đóng', modal),
  );
  await chapter(4);
  const config = page.getByRole('combobox', { name: 'Nội dung cấu hình' });
  await choose(
    'Trong Nội dung cấu hình, chọn Bộ phận để tra cứu các đơn vị tại khách sạn.',
    config,
    'Bộ phận',
  );
  await step(
    'Kiểm tra tên và chi nhánh của bộ phận Lễ tân.',
    main.locator('tbody tr').filter({ hasText: 'Lễ tân' }).first(),
  );
  await choose('Chuyển sang Loại phòng để xem các hạng phòng đã khai báo.', config, 'Loại phòng');
  await step('Chọn đúng dòng khi cần cập nhật thông tin hạng phòng.', main.locator('tbody tr').first());
  await choose(
    'Chọn Danh mục dùng chung để kiểm tra các giá trị dùng ở nhiều màn hình.',
    config,
    'Danh mục dùng chung',
  );
  await step(
    'Dùng ô tìm kiếm để thu hẹp danh sách trước khi chỉnh sửa.',
    main.getByRole('textbox', { name: 'Tìm trong danh mục' }),
  );
}
