import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { button, controls, dialog, initialRequest } from './stock-common.mjs';

export async function record({ page, chapter, step, api, settings }) {
  const { click, fill, select, navigate, submit } = controls(page, step);
  const drawer = page.locator('dialog.inventory-document');
  const popup = page.locator('dialog.confirmation-popup');
  const kind = page.getByLabel('Loại chứng từ', { exact: true });
  const stock = page.locator('table.mobile-records tbody tr');
  const close = (text) => click(text, button(drawer, 'Đóng'));
  const confirm = (text, path) => submit(text, button(popup, 'Xác nhận'), path);

  async function decide(receipt, openText, lineText, item, reject = false) {
    const row = page.getByRole('row').filter({ hasText: receipt.documentNo });
    await click(openText, button(row, 'Chi tiết'));
    await step(lineText, drawer.getByRole('row').filter({ hasText: item }));
    if (reject) {
      await click('Chọn Từ chối khi yêu cầu đã được cấp ở phiếu khác.', button(drawer, 'Từ chối'));
      await fill(
        'Ghi lý do cụ thể để nhân viên biết cần đối chiếu phiếu nào.',
        popup.getByLabel('Lý do từ chối'),
        'Đã cấp đủ bốn đôi găng tay theo phiếu đầu ca. Nhân viên xác nhận gửi trùng.',
      );
      await confirm('Xác nhận từ chối. Số lượng trong kho được giữ nguyên.', /\/actions\/reject$/);
    } else {
      await click('Chọn Duyệt sau khi kiểm đủ hàng và đối chiếu người nhận.', button(drawer, 'Duyệt'));
      await confirm(
        'Kiểm tra mã phiếu rồi xác nhận. Hệ thống xuất đủ số yêu cầu và trừ tồn ngay.',
        /\/actions\/approve-and-issue$/,
      );
    }
    const { document } = await api('STOREKEEPER', 'documents/' + receipt.documentId);
    assert.equal(document.fields.status, reject ? 'REJECTED' : 'FULLY_ISSUED');
    await step(
      reject
        ? 'Trạng thái phiếu đã chuyển sang Từ chối.'
        : 'Kiểm tra trạng thái Đã cấp đủ trước khi giao hàng.',
      drawer.locator('.badge').filter({ hasText: reject ? /^Từ chối$/ : /^Đã cấp đủ$/ }),
    );
    await close('Đóng chi tiết để trở về danh sách phiếu chờ duyệt.');
  }

  await chapter(1);
  await step(
    'Trên Tổng quan kho, xem số mặt hàng đang theo dõi tại chi nhánh.',
    page.locator('article').filter({ hasText: 'Mặt hàng theo dõi tại chi nhánh' }),
  );
  await step(
    'Ô dưới định mức báo số mặt hàng có lượng khả dụng thấp hơn mức tối thiểu.',
    page.locator('article').filter({ hasText: 'Dưới định mức tồn tối thiểu' }),
  );
  await navigate('Chọn Tồn kho để tra từng mặt hàng.', 'Tồn kho');
  await fill('Nhập tên vật tư cần kiểm tra, ví dụ găng tay.', page.getByLabel('Tìm vật tư'), 'Găng tay');
  const gloves = stock.filter({ hasText: 'Găng tay' });
  await step(
    'Đọc tồn cơ sở và số có thể cấp. Khi chuẩn bị hàng, hãy dựa vào lượng có thể cấp.',
    gloves.locator('td.numeric'),
  );
  await step(
    'Định mức ở kho này là năm đôi. Quản lý vận hành phụ trách thay đổi mức tối thiểu.',
    gloves.locator('td[data-label="Tối thiểu"]'),
  );
  await click('Chọn Biến động để xem chứng từ làm thay đổi số dư.', button(gloves, 'Biến động'));
  const movement = page.getByRole('dialog', { name: /Găng tay/ });
  await step('Đối chiếu số lượng nhập với thời điểm và người ghi sổ.', movement.locator('tbody tr').first());
  await click('Đóng lịch sử để quay về kho.', button(movement, 'Đóng'));

  await chapter(2);
  const { receipts, documentId } = await initialRequest(api, settings);
  const personal = receipts.find((receipt) => receipt.documentId === documentId);
  const linen = receipts.find((receipt) => receipt.documentId !== documentId);
  assert(personal && linen);
  await navigate('Buồng phòng vừa gửi yêu cầu đầu ca. Trở lại Tổng quan kho.', 'Tổng quan kho');
  const pending = page.locator('a[href$="status=PENDING_APPROVAL"]');
  await pending.locator('.branch-metric-value').filter({ hasText: /^2$/ }).waitFor();
  await step(
    'Với phiếu đã duyệt riêng, mở ô Đã duyệt chờ xuất để cấp nốt phần còn lại.',
    page.locator('a[href$="status=APPROVED"]'),
  );
  await click('Chọn Chờ duyệt để mở hai phiếu đầu ca.', pending);
  await decide(
    personal,
    'Mở chi tiết phiếu vật tư cá nhân.',
    'Kiểm từng dòng theo đơn vị tính. Nhân viên cần bốn đôi găng tay trong bộ đầu ca.',
    'Găng tay',
  );
  await decide(
    linen,
    'Mở phiếu đồ vải của cùng nhân viên. Đồ vải có chứng từ riêng.',
    'Đếm ga, vỏ gối và khăn tắm sạch. Đối chiếu số lượng với phiếu trước khi bàn giao.',
    'Ga giường',
  );
  const options = await api(
    'HK_STAFF',
    'requests/refill-options?branchId=' + settings.branch + '&initial=false',
  );
  const glove = options.items.find((item) => item.name === 'Găng tay');
  const extra = await api('HK_STAFF', 'requests/materials', {
    branchId: settings.branch,
    warehouseId: options.warehouseId,
    items: [{ itemId: glove.itemId, quantity: 4 }],
    initial: false,
    reason: 'Xin cấp bốn đôi găng tay cho ca làm việc.',
    operationKey: randomUUID(),
  });
  await navigate('Có thêm yêu cầu giữa ca. Mở lại Tổng quan kho.', 'Tổng quan kho');
  await click('Chọn phiếu đang chờ xử lý.', pending);
  await decide(
    extra.receipts[0],
    'Mở phiếu bổ sung và đối chiếu với lần cấp đầu ca.',
    'Trong ví dụ này, nhân viên xác nhận đã gửi trùng bốn đôi găng tay.',
    'Găng tay',
    true,
  );

  await chapter(3);
  await navigate('Để ghi nhận hàng mới giao, chọn Nhập, Xuất, Chuyển kho.', 'Nhập / Xuất / Chuyển kho');
  await submit('Chọn Tạo nhập kho để lập bản nháp.', button(page, 'Tạo nhập kho'), /\/documents$/);
  await fill(
    'Ghi tên nhà cung cấp từ phiếu giao hàng.',
    drawer.getByLabel('Nhà cung cấp'),
    'Xưởng dệt An Bình',
  );
  await fill(
    'Thêm thông tin để tra cứu lô hàng.',
    drawer.getByLabel('Ghi chú nhập kho'),
    'Nhập khăn tắm sạch cho buồng phòng.',
  );
  await drawer.getByText('Đã lưu', { exact: true }).waitFor();
  await click('Chọn Thêm vật tư sau khi thông tin phiếu đã lưu.', button(drawer, '+ Thêm vật tư'));
  const picker = dialog(page, 'Chọn vật tư nhập kho');
  await click('Đánh dấu đúng mặt hàng khăn tắm.', picker.getByLabel('Chọn Khăn tắm'));
  await fill('Nhập số thực nhận, ví dụ mười chiếc.', picker.getByLabel('Số lượng Khăn tắm'), '10');
  await submit('Thêm dòng hàng vào phiếu.', button(picker, 'Thêm 1 vật tư'), /\/lines$/);
  await step(
    'Đối chiếu lại tên hàng, số lượng và đơn vị.',
    drawer.getByRole('row').filter({ hasText: 'Khăn tắm' }),
  );
  await close('Đóng bản nháp để thực hiện ghi sổ từ danh sách.');
  const receiptRow = page.getByRole('row').filter({ hasText: 'Xưởng dệt An Bình' });
  await click('Chọn Xác nhận ghi sổ ở đúng dòng nhà cung cấp.', button(receiptRow, 'Xác nhận ghi sổ'));
  await step(
    'Kiểm tra thay đổi tồn dự kiến. Sau khi ghi sổ, chứng từ được khóa.',
    popup.getByText(/Khăn tắm/),
  );
  await confirm('Xác nhận nhập mười khăn tắm.', /\/actions\/post$/);
  await step(
    'Trạng thái Đã ghi sổ xác nhận phiếu nhập đã cập nhật tồn.',
    receiptRow.locator('.badge').filter({ hasText: 'Đã ghi sổ' }),
  );
  await select('Đổi loại chứng từ sang Xuất kho để tra phiếu đã cấp.', kind, 'ISSUE');
  await step('Có thể lọc phiếu xuất theo trạng thái hoặc khoảng ngày.', button(page, 'Bộ lọc'));
  await select('Chọn Chuyển kho để xem các phiếu điều chuyển.', kind, 'TRANSFER');
  const transfer = button(page, 'Tạo chuyển kho');
  if (await transfer.isVisible()) {
    await click('Mở phiếu chuyển kho để kiểm tra nơi xuất và nơi nhận.', transfer);
    const form = dialog(page, 'Tạo chuyển kho');
    await step(
      'Hai kho phải khác nhau và thuộc cùng chi nhánh. Ở đây chỉ có một kho đang hoạt động.',
      form.locator('select[name=destinationWarehouseId]'),
    );
    await click('Đóng biểu mẫu khi chưa có kho nhận phù hợp.', button(form, 'Đóng'));
  }
  await step(
    'Với kho thuộc cơ sở khác, dùng mục Điều chuyển vật tư giữa cơ sở.',
    page.getByRole('link', { name: 'Điều chuyển vật tư giữa cơ sở' }),
  );

  await chapter(4);
  await navigate('Để so sánh tồn thực tế với sổ kho, chọn Kiểm kê và Điều chỉnh.', 'Kiểm kê & Điều chỉnh');
  await select('Chọn loại chứng từ Kiểm kê.', kind, 'STOCKTAKE');
  await click('Bấm Tạo kiểm kê.', button(page, 'Tạo kiểm kê'));
  const count = dialog(page, 'Tạo kiểm kê');
  await select(
    'Kiểm tra đúng kho cần đếm.',
    count.locator('[name=sourceWarehouseId]'),
    String(settings.warehouse),
  );
  await fill('Ghi phạm vi và lý do kiểm kê.', count.getByLabel('Lý do'), 'Đối chiếu dầu gội cuối ca.');
  await submit('Tạo bản nháp để bắt đầu kiểm đếm.', button(count, 'Tạo bản nháp'), /\/documents$/);
  await click('Thêm vật tư cần kiểm kê.', button(drawer, '+ Thêm vật tư'));
  const items = dialog(page, 'Chọn vật tư kiểm kê');
  await click('Đánh dấu dòng Dầu gội.', items.getByLabel('Chọn Dầu gội'));
  await submit(
    'Thêm mặt hàng để chốt số tồn hệ thống tại thời điểm này.',
    button(items, 'Thêm 1 vật tư'),
    /\/stocktake-items$/,
  );
  const shampoo = drawer.getByRole('row').filter({ hasText: 'Dầu gội' });
  await shampoo.getByRole('cell').nth(1).filter({ hasText: /^90$/ }).waitFor();
  await fill(
    'Sổ ghi chín mươi chai. Khi thực đếm được tám mươi chín, nhập đúng số đó.',
    shampoo.getByLabel('Số lượng thực đếm'),
    '89',
  );
  await submit('Lưu số thực đếm.', button(shampoo, 'Lưu'), /\/lines\/\d+$/, 'PUT');
  await step(
    'Chênh lệch âm một nghĩa là thiếu một chai. Đếm lại để xác nhận.',
    shampoo.getByRole('cell', { name: '-1', exact: true }),
  );
  await click('Khi đã xác minh, chọn Hoàn tất kiểm đếm.', button(drawer, 'Hoàn tất kiểm đếm'));
  await confirm('Xác nhận kết quả kiểm kê.', /\/actions\/count$/);
  await click(
    'Chọn Điều chỉnh trên chính phiếu kiểm kê để liên kết phần chênh lệch.',
    button(drawer, 'Điều chỉnh'),
  );
  const adjustment = dialog(page, 'Điều chỉnh');
  await fill(
    'Ghi kết quả đối chiếu và lý do đề nghị điều chỉnh.',
    adjustment.getByLabel('Lý do'),
    'Đã kiểm đếm lần hai, thiếu một chai dầu gội so với sổ.',
  );
  await submit(
    'Tạo chứng từ liên kết. Bản nháp cần người khác duyệt trước khi ghi sổ.',
    button(adjustment, 'Tạo chứng từ liên kết'),
    /\/derive$/,
  );
  await step(
    'Kiểm tra chứng từ nguồn và người duyệt trong chi tiết phiếu điều chỉnh.',
    drawer.locator('.inventory-context').filter({ hasText: 'Chứng từ nguồn' }),
  );
  await close('Đóng phiếu để chờ duyệt.');

  await chapter(5);
  await navigate('Trở về Tồn kho để kiểm tra điều kiện cấp hàng và bàn giao đồ vải.', 'Tồn kho');
  await click('Mở Lô và hạn sử dụng.', button(page, 'Lô và hạn sử dụng'));
  await step(
    'Đối chiếu mã lô, hạn dùng và trạng thái. Chỉ cấp hàng đã xác minh, còn hạn và đủ điều kiện.',
    page.getByRole('row').filter({ hasText: 'Dầu gội' }).first(),
  );
  await click('Quay lại danh sách vật tư.', button(page, 'Quay lại tồn kho'));
  await click('Chọn Vật tư tái sử dụng để kiểm tra đồ vải đã bàn giao.', button(page, 'Vật tư tái sử dụng'));
  await step(
    'So sánh tổng sở hữu và lượng sẵn sàng. Khăn nhân viên đang giữ vẫn thuộc khách sạn.',
    page.getByRole('row').filter({ hasText: 'Khăn tắm' }).first(),
  );
  await click(
    'Mở Lịch sử luân chuyển để tra từng lần nhập và bàn giao.',
    button(page, 'Lịch sử luân chuyển'),
  );
  await step(
    'Đối chiếu thời gian, số lượng và nơi nhận với phiếu đồ vải đầu ca.',
    page.getByRole('row').filter({ hasText: 'Ga giường' }).first(),
  );
  await click(
    'Quay lại Số dư và vị trí để đối chiếu khi nhận đồ trả cuối ca.',
    button(page, 'Số dư và vị trí'),
  );
  await step(
    'Tách đồ sạch, đồ cần giặt và đồ hỏng theo tình trạng thực tế trước khi nhập lại kho.',
    page.getByRole('row').filter({ hasText: 'Nhân viên giữ' }).first(),
  );
}
