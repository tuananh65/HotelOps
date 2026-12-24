import assert from 'node:assert/strict';

// The runner supplies a fresh, isolated HK_STAFF session with an active floor pair.
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const dialog = (page, name) => page.getByRole('dialog', { name, exact: true });

async function submit(page, target, path) {
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && path.test(new URL(r.url()).pathname)),
    target.click(),
  ]);
  const endpoint = new URL(response.url()).pathname;
  if (!response.ok()) throw new Error(`${endpoint} (${response.status()}): ${await response.text()}`);
  return response;
}

export async function record({ page, chapter, step, support, evidence }) {
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const balances = page.getByRole('region', { name: 'Vật tư đang giữ trong ca' });
  const linen = balances.getByRole('region', { name: 'Đồ vải sạch' });
  const drawer = page.locator('dialog.room-drawer');
  const form = page.locator('form.cleaning-completion');
  const current = page.getByRole('link', { name: 'Công việc hiện tại', exact: true });
  const history = page.getByRole('link', { name: 'Lịch sử vệ sinh', exact: true });

  async function click(text, target) {
    await step(text, target, () => target.click());
  }

  async function fill(text, target, value) {
    await step(text, target, () => target.fill(value));
  }

  async function confirm(text, target, path) {
    let result;
    await step(text, target, async () => {
      result = await submit(page, target, path);
    });
    return result;
  }

  async function navigate(name, text) {
    const menu = button(page, 'Mở điều hướng');
    // A stock or assignment notification can cover the menu for five seconds.
    await page.locator('.alert-popup:not([hidden])').first().waitFor({ state: 'hidden' });
    await menu.click({ trial: true });
    await click(text, menu);
    await click('Chọn ' + name + '.', button(nav, name));
  }

  async function sendRequest(request, initial) {
    const sent = await confirm(
      initial ? 'Kiểm tra xong, bấm Gửi yêu cầu.' : 'Gửi phiếu bổ sung cho thủ kho.',
      button(request, 'Gửi yêu cầu'),
      /\/requests\/materials$/,
    );
    const { groups } = await sent.json();
    assert.equal(groups.length, initial ? 2 : 1);
    const receipt = dialog(page, 'Đã gửi yêu cầu vật tư');
    await step(
      initial
        ? 'Ở đây có hai phiếu, một cho vật tư cá nhân và một cho đồ vải. Chạm vào Xem phiếu để theo dõi từng yêu cầu.'
        : 'Giữ mã phiếu này để đối chiếu khi nhận thêm đồ.',
      receipt.getByRole('status', { name: 'Kết quả gửi yêu cầu' }),
    );
    await support('issue', { groups });
    await click(
      'Thủ kho đã duyệt và xuất hàng. Đóng biên nhận để kiểm tra số lượng.',
      button(receipt, 'Đóng'),
    );
  }

  async function startWork(rework) {
    await click(
      rework
        ? 'Chọn Bắt đầu khi bạn đã sẵn sàng sửa phần chưa đạt.'
        : 'Đến đúng phòng, bấm Bắt đầu. Thao tác này cũng là nhận việc.',
      button(drawer, 'Bắt đầu'),
    );
    const started = await confirm(
      rework
        ? 'Xác nhận để tính thời gian cho lượt làm lại.'
        : 'Bấm Xác nhận để hệ thống ghi giờ bắt đầu dọn.',
      button(dialog(page, 'Bắt đầu'), 'Xác nhận'),
      /\/work\/\d+\/actions\/start$/,
    );
    await button(drawer, 'Gửi hoàn thành').waitFor();
    return Number(started.url().split('/').at(-3));
  }

  async function complete(workId, rework) {
    const submitWork = button(drawer, 'Gửi hoàn thành');
    let preview;
    await step(
      rework
        ? 'Sau khi sửa xong, mở báo cáo cho lần làm lại.'
        : 'Dọn xong, chọn Gửi hoàn thành để mở báo cáo gồm ba bước.',
      submitWork,
      async () => {
        const [response] = await Promise.all([
          page.waitForResponse((r) => r.url().endsWith('/work/' + workId + '/material-checklist')),
          submitWork.click(),
        ]);
        assert.ok(response.ok(), 'Không tải được bảng vật tư của công việc.');
        preview = await response.json();
      },
    );
    const consumables = preview.lines.filter((row) => row.purpose === 'CONSUMABLE');
    const fabrics = preview.lines.filter((row) => row.purpose === 'LINEN');
    assert.ok(consumables.length && fabrics.length);
    const field = (label, row) => form.getByLabel(label + ' ' + row.name, { exact: true });
    const next = button(form, 'Tiếp tục');

    await step(
      rework
        ? 'Lần này chỉ vệ sinh lại bề mặt. Giữ số lượng bằng không để tránh ghi trùng vật tư.'
        : 'Bước một, kiểm vật tư tiêu hao. Con số gợi ý giúp bạn đối chiếu. Hãy nhập đúng lượng vừa đặt vào phòng.',
      form.locator('.completion-instructions'),
    );
    for (const [index, row] of consumables.entries()) {
      const amount = !rework && row.code === 'DEMO-ITEM-2' ? 2 : 0;
      const actual = field('Thực tế', row);
      const checked = field('Đã kiểm tra', row);
      if (amount) {
        await fill('Ví dụ, bạn vừa đặt hai chai. Nhập hai vào ô thực tế.', actual, String(amount));
      }
      assert.equal(await actual.inputValue(), String(amount));
      if (!rework && index < 2) {
        await step(
          amount
            ? 'Đánh dấu đã kiểm tra dòng này.'
            : 'Món nào chưa dùng, giữ số không và vẫn đánh dấu đã kiểm tra.',
          checked,
          () => checked.check(),
        );
      } else if (index === (rework ? 0 : 2)) {
        await step(
          rework
            ? 'Kiểm tra lại từng món trong phòng.'
            : 'Kiểm tra lần lượt các món còn lại, kể cả những món giữ nguyên số không.',
          checked,
          async () => {
            for (const item of consumables.slice(index)) {
              await field('Đã kiểm tra', item).check();
            }
          },
        );
        break;
      }
    }
    await click(
      rework
        ? 'Chuyển sang đồ vải.'
        : 'Khi đã kiểm đủ từng dòng, bấm Tiếp tục. Nếu còn thiếu, ứng dụng sẽ đưa bạn về dòng cần sửa.',
      next,
    );
    const combo = button(form, 'Thay đủ 1 combo');
    await combo.waitFor();
    if (!rework) {
      await click(
        'Bước hai, chọn một bộ gồm một ga, hai vỏ gối và hai khăn tắm. Đây là cách nhập nhanh số đồ sạch.',
        combo,
      );
    } else {
      await step(
        'Đồ vải vẫn sạch nên giữ lựa chọn Không thay đổi và kiểm lại từng dòng.',
        field('Thao tác', fabrics[0]),
      );
    }
    for (const [index, row] of fabrics.entries()) {
      const check = field('Đã kiểm tra', row);
      const action = field('Thao tác', row);
      const actual = Number(await field('Thực tế', row).inputValue());
      if (actual) {
        const replace = row.roomQuantity > 0;
        const value = replace ? 'REPLACE' : 'FIRST';
        if (index === 0) {
          await step(
            replace
              ? 'Phòng đã có đồ cũ, chọn Thay đồ tại phòng.'
              : 'Dòng này chưa có đồ trong phòng, chọn Đặt lần đầu.',
            action,
            () => action.selectOption(value),
          );
        } else {
          await step(
            'Chọn đúng thao tác cho ' + row.name.toLowerCase() + ' để khớp với số lượng đã nhập.',
            action,
            () => action.selectOption(value),
          );
        }
        if (replace) {
          const recovered = Math.min(row.recoverable, actual);
          assert.ok(recovered > 0, 'Cần đồ vải có thể thu hồi để quay thao tác thay đồ.');
          const dirty = field('Thu hồi bẩn', row);
          if (index === 0) {
            await fill(
              'Ghi riêng số thu bẩn và thu hỏng. Ở đây đồ thu về chỉ bị bẩn.',
              dirty,
              String(recovered),
            );
          } else {
            await dirty.fill(String(recovered));
          }
          if (recovered !== actual) {
            await fill(
              'Nếu số đặt sạch khác số thu về, ghi rõ lý do.',
              field('Lý do chênh lệch', row),
              'Đặt đủ bộ đồ sạch cho hai khách.',
            );
          }
        }
      }
      if (rework) {
        await step('Xác nhận từng loại đồ vải đã được kiểm tra.', check, async () => {
          for (const item of fabrics) await field('Đã kiểm tra', item).check();
        });
        break;
      }
      const instructions = [
        'Đối chiếu số đặt sạch với số thu về rồi đánh dấu đã kiểm tra.',
        'Tiếp theo, kiểm tra hai vỏ gối. Nếu có đồ cũ, chọn Thay đồ tại phòng và ghi riêng đồ bẩn, đồ hỏng.',
        'Cuối cùng, đối chiếu và xác nhận hai khăn tắm.',
      ];
      await step(instructions[index], check, () => check.check());
    }
    await click(rework ? 'Tiếp tục đến phần ảnh.' : 'Kiểm tra đủ ba dòng đồ vải rồi sang bước cuối.', next);
    const picker = form.locator('.completion-picker');
    await step(
      rework
        ? 'Đính kèm ảnh cho lượt làm lại.'
        : 'Chọn ít nhất một ảnh rõ nét của phòng sau khi dọn. Mỗi ảnh tối đa mười mê ga bai.',
      picker,
      () => picker.locator('input[type="file"]').setInputFiles(evidence),
    );
    await form.locator('.cleaning-photo-grid img').waitFor();
    if (!rework) {
      await step(
        'Xem kỹ ảnh vừa chọn. Nếu sai phòng, bạn có thể thay ảnh hoặc xóa để chọn lại.',
        form.locator('.cleaning-photo-grid figure'),
      );
    }
    await fill(
      rework
        ? 'Ghi phần bạn vừa làm lại để giám sát kiểm tra.'
        : 'Bạn có thể thêm ghi chú ngắn về phần việc đã làm.',
      form.locator('textarea[name="reason"]'),
      rework
        ? 'Đã vệ sinh lại bề mặt và kiểm tra theo góp ý của giám sát.'
        : 'Đã vệ sinh phòng, bổ sung đồ dùng và đặt đủ bộ đồ vải sạch.',
    );
    await confirm(
      rework
        ? 'Xác nhận để gửi giám sát kiểm tra lại.'
        : 'Bấm Xác nhận hoàn thành một lần và đợi tải ảnh xong.',
      button(form, 'Xác nhận hoàn thành'),
      new RegExp('/work/' + workId + '/actions/complete$'),
    );
    await form.waitFor({ state: 'hidden' });
    await step(
      rework
        ? 'Lượt làm lại đã được gửi để kiểm tra lần nữa.'
        : 'Phiếu đã chuyển sang chờ kiểm tra. Giám sát sẽ kiểm tra phòng trước khi kết luận.',
      drawer.locator('.work-status'),
    );
    await click('Đóng chi tiết để quay về danh sách.', button(drawer, 'Đóng'));
  }

  await chapter(1);
  const reminder = button(page, 'Vật tư đầu ca');
  await step(
    'Khi đến giờ và bạn đủ điều kiện, hệ thống tự mở ca. Bạn sẽ thấy lời nhắc lấy vật tư đầu ca.',
    reminder,
  );
  await click('Chạm vào lời nhắc để xem phần vật tư còn thiếu.', reminder);
  const kit = dialog(page, 'Yêu cầu vật tư đầu ca');
  await step('Đối chiếu tên ca và ngày làm việc trước khi gửi.', kit.locator('.personal-material-duty'));
  const recipient = kit.getByRole('combobox', { name: /^Người nhận yêu cầu đồ vải/ });
  await step('Chọn thủ kho đang trực để nhận yêu cầu đồ vải.', recipient, () =>
    recipient.selectOption({ index: 1 }),
  );
  await step(
    'Kiểm tra dụng cụ vệ sinh, gồm cây lau sàn, khăn lau và găng tay.',
    kit.getByRole('heading', { name: 'Dụng cụ vệ sinh' }),
  );
  await step(
    'Đọc số lượng và đơn vị của từng món tiêu hao dùng trong phòng.',
    kit.getByRole('heading', { name: 'Vật tư tiêu hao phòng' }),
  );
  await step(
    'Bộ đồ vải sạch đầu ca gồm năm ga giường, mười vỏ gối và mười khăn tắm.',
    kit.getByRole('heading', { name: 'Đồ vải sạch' }),
  );
  await sendRequest(kit, true);

  await chapter(2);
  await navigate('Vật tư của tôi', 'Mở trình đơn ở góc trên để xem số vật tư đang giữ.');
  const glove = balances.getByRole('row').filter({ hasText: 'Găng tay' });
  await step(
    'Đối chiếu số đầu ca với đồ đã nhận. Kéo bảng sang ngang để xem lượng đã dùng và lượng còn giữ.',
    glove.getByText('Găng tay', { exact: true }),
  );
  await click(
    'Ví dụ, sau khi vệ sinh xe đẩy, bạn đã dùng một đôi găng tay. Chọn Ghi nhận sử dụng trên dòng găng tay.',
    button(glove, 'Ghi nhận sử dụng'),
  );
  const use = dialog(page, 'Ghi nhận sử dụng · Găng tay');
  await fill('Nhập một đôi vào ô số lượng đã dùng.', use.getByLabel('Số lượng đã dùng'), '1');
  await confirm(
    'Bấm Xác nhận để cập nhật số còn giữ.',
    button(use, 'Xác nhận'),
    /\/supplies\/balances\/\d+\/use$/,
  );
  await step(
    'Với đồ vải sạch, nhìn số bộ còn đủ. Mỗi bộ gồm một ga, hai vỏ gối và hai khăn tắm.',
    linen.getByText(/Còn đủ tối đa/),
  );
  await click(
    'Nếu dự kiến cần thêm đồ trong ca, chọn Bổ sung vật tư giữa ca.',
    button(page, 'Bổ sung vật tư giữa ca'),
  );
  const extra = dialog(page, 'Bổ sung vật tư giữa ca');
  await click(
    'Ở đây bạn cần thêm găng tay. Chọn nhóm hóa chất và dụng cụ vệ sinh.',
    extra.getByRole('button', { name: /^Hóa chất và dụng cụ vệ sinh/ }),
  );
  const chooseGloves = extra.getByLabel('Chọn Găng tay', { exact: true });
  await step('Đánh dấu đúng dòng Găng tay.', chooseGloves, () => chooseGloves.check());
  await fill(
    'Nhập số cần bổ sung, ví dụ hai đôi.',
    extra.getByLabel('Số lượng Găng tay', { exact: true }),
    '2',
  );
  await fill(
    'Ghi rõ lý do để thủ kho biết bạn cần dùng vào việc gì.',
    extra.getByLabel('Lý do yêu cầu'),
    'Cần thêm hai đôi găng tay để vệ sinh phòng tắm trên tầng phụ trách.',
  );
  await sendRequest(extra, false);
  const added = glove.getByRole('cell').nth(2);
  await added.filter({ hasText: /^2$/ }).waitFor();
  await step('Cột Bổ sung đã tăng thêm hai đôi. Hãy đối chiếu với số thực nhận trước khi tiếp tục.', added);

  await chapter(3);
  if (await page.locator('nav button[aria-label="Lịch làm việc"]').count()) {
    await navigate('Lịch làm việc', 'Trước khi nhận phòng, mở trình đơn để kiểm tra khu vực phụ trách.');
    await step('Dòng ca đang hoạt động cho biết thời điểm bạn vào ca.', page.locator('.active-shift'));
    await step(
      'Xem cặp tầng được giao trên thẻ của ngày hôm nay.',
      page.locator('.shift-list article').first(),
    );
  }
  await support('checkout', { roomCode: '301' });
  await navigate(
    'Công việc dọn phòng',
    'Khách vừa trả phòng ở tầng của bạn. Mở trình đơn để xem việc mới.',
  );
  const queue = page.locator('.cleaning-dispatch-board');
  const waiting = page.locator('.staff-work-list tr[role=button]').filter({ hasText: 'Chờ nhận' });
  await step('Xem việc đang làm và công việc tiếp theo ở đây.', queue.locator('.dispatch-personal-slots'));
  await step(
    'Bạn trực tầng ba và tầng bốn. Phòng khách vừa trả trên hai tầng này tự động vào danh sách chờ nhận của bạn.',
    queue.locator('.hint'),
  );
  await step(
    'Lưu ý mốc thời gian ở đây. Hãy dành mười lăm phút cuối ca để trả đồ về kho.',
    queue.locator('.hint'),
  );
  await click(
    'Chạm vào dòng phòng 301 có trạng thái Chờ nhận để xem chi tiết.',
    waiting.getByText('Chờ nhận', { exact: true }).first(),
  );
  await step(
    'Đối chiếu số phòng, tầng và hạn xử lý trước khi vào phòng.',
    drawer.getByText(/· Phòng /).first(),
  );
  await step(
    'Nếu chưa thể nhận việc, bạn có thể đề nghị bàn giao ngay tại đây. Khi đã bắt đầu, bạn cần hoàn tất lượt dọn.',
    button(drawer, 'Đề nghị bàn giao'),
  );
  const workId = await startWork(false);
  await step(
    'Trạng thái Đang thực hiện cho biết thời gian dọn đã bắt đầu. Hãy dọn xong từng phòng trước khi sang phòng kế tiếp.',
    drawer.locator('.work-status'),
  );

  await chapter(4);
  await complete(workId, false);

  await chapter(5);
  await support('rework', { workId });
  await click('Giám sát vừa yêu cầu dọn lại. Mở Công việc hiện tại để xem lượt mới.', current);
  await click('Chọn Mở công việc trong phần Công việc tiếp theo.', button(queue, 'Mở công việc'));
  await step(
    'Đọc lý do không đạt để biết chính xác vị trí cần vệ sinh lại.',
    drawer.getByText(/^Lý do không đạt/),
  );
  const reworkId = await startWork(true);
  assert.notEqual(reworkId, workId);
  await click(
    'Trong khi làm lại, bạn thấy nước đọng dưới chậu rửa. Chọn Báo sự cố ngay trong phiếu đang làm.',
    drawer.getByRole('link', { name: 'Báo sự cố', exact: true }),
  );
  const report = dialog(page, 'Báo cáo sự cố phòng');
  const type = report.getByLabel('Loại báo cáo');
  await step('Kiểm tra số phòng rồi chọn loại Hư hỏng trong phòng.', type, () =>
    type.selectOption({ label: 'Hư hỏng trong phòng' }),
  );
  await click(
    'Nếu chưa xác định được thiết bị cụ thể, chọn Sự cố khác trong phòng.',
    button(report, 'Sự cố khác trong phòng'),
  );
  await fill(
    'Mô tả điều bạn quan sát được và vị trí để giám sát kiểm tra.',
    report.getByLabel(/^Mô tả tình trạng/),
    'Có nước đọng dưới chậu rửa trong phòng tắm. Nhờ kiểm tra đường ống.',
  );
  const reported = await confirm(
    'Bấm Gửi báo cáo để gắn sự cố với đúng lượt dọn.',
    button(report, 'Gửi báo cáo'),
    /\/work\/room-issues\/batch$/,
  );
  const { workIds } = await reported.json();
  await step(
    'Bạn đã trở về công việc đang làm. Tình trạng báo cáo xuất hiện ở mục Ghi nhận sự cố phòng.',
    drawer.locator('.cleaning-incident-panel'),
  );
  await support('rejectIssue', { issueId: workIds[0] });
  await step(
    'Trong ví dụ này, giám sát đã kiểm tra và xác nhận nước bắn ra khi lau rửa. Bạn lau khô vị trí đó và hoàn tất phần vệ sinh.',
    button(drawer, 'Gửi hoàn thành'),
  );
  await complete(reworkId, true);
  await support('pass', { workId });
  await click('Sau khi giám sát kiểm tra đạt, chọn Lịch sử vệ sinh để tra lại kết quả.', history);
  const original = page.locator('.housekeeping-history a[href$="kind=CLEANING&id=' + workId + '"]');
  const repeat = page.locator('.housekeeping-history a[href$="kind=REWORK&id=' + reworkId + '"]');
  await repeat.waitFor();
  await step('Lịch sử lưu riêng việc gốc và từng lượt làm lại theo ngày gửi.', original);
  await click('Chạm vào lượt làm lại để xem báo cáo chi tiết.', repeat);
  await step(
    'Kiểm tra ảnh đã gửi và thời điểm hoàn thành của lượt này.',
    drawer.locator('.cleaning-report-history img').first(),
  );
  await click('Đóng báo cáo để quay lại lịch sử.', button(drawer, 'Đóng'));

  await chapter(6);
  await support('checkout', { roomCode: '302' });
  await click('Cuối ca, quay lại Công việc hiện tại để kiểm tra xem còn phòng nào chờ nhận.', current);
  await click(
    'Bạn vừa được giao thêm phòng 302 và cần bàn giao trước khi trả đồ. Mở việc đang chờ.',
    waiting.getByText('Chờ nhận', { exact: true }).first(),
  );
  await click('Chọn Đề nghị bàn giao trước khi bắt đầu công việc.', button(drawer, 'Đề nghị bàn giao'));
  const handover = dialog(page, 'Đề nghị bàn giao');
  await fill(
    'Nêu rõ phần việc còn lại và lý do cần người tiếp nhận.',
    handover.getByLabel('Lý do / ghi chú'),
    'Phòng chưa bắt đầu dọn. Tôi cần về kho trả đồ cuối ca, nhờ giám sát điều phối người tiếp nhận.',
  );
  const requested = await confirm(
    'Xác nhận để gửi đề nghị cho giám sát.',
    button(handover, 'Xác nhận'),
    /\/work\/\d+\/actions\/request-handover$/,
  );
  await step(
    'Khi còn chờ bàn giao, bạn chưa thể kết ca. Hãy đợi giám sát tiếp nhận.',
    drawer.getByText(/^Đang chờ bàn giao/),
  );
  await click('Đóng phiếu để theo dõi danh sách.', button(drawer, 'Đóng'));
  await support('handover', { workId: Number(requested.url().split('/').at(-3)) });
  await navigate(
    'Vật tư của tôi',
    'Giám sát đã tiếp nhận phòng. Mở trình đơn để đối chiếu đồ trước khi trả kho.',
  );
  await step(
    'Kiểm đếm theo cột Còn giữ. Trả dụng cụ và vật tư dư cho thủ kho.',
    glove.getByRole('cell').nth(5),
  );
  await step(
    'Tách đồ vải sạch khỏi đồ bẩn và đồ hỏng. Đối chiếu số sạch còn lại với thủ kho.',
    linen.getByText(/Còn đủ tối đa/),
  );
  await navigate(
    'Công việc dọn phòng',
    'Sau khi đối chiếu với kho, kiểm tra danh sách phòng lần cuối trước khi kết ca.',
  );
  await balances.waitFor({ state: 'detached' });
  await queue.locator('.dispatch-personal-slots').waitFor();
  assert.equal(await waiting.count(), 0);
  await step(
    'Kiểm tra để chắc chắn bạn đã xử lý hoặc bàn giao hết các phòng.',
    queue.locator('.dispatch-personal-slots'),
  );
  await click(
    'Nhân viên buồng phòng cần chủ động bấm Kết thúc ca.',
    button(page.locator('.topbar'), 'Kết thúc ca'),
  );
  const end = dialog(page, 'Kết thúc ca');
  await click(
    'Kiểm tra lại tên ca và giờ bắt đầu rồi chọn Xác nhận kết thúc ca.',
    button(end, 'Xác nhận kết thúc ca'),
  );
  const final = dialog(page, 'Xác nhận kết thúc ca');
  await confirm(
    'Xác nhận lần cuối. Hệ thống hoàn vật tư đủ điều kiện về kho và dừng các yêu cầu bổ sung chưa cấp.',
    button(final, 'Xác nhận'),
    /\/workday\/assignments\/\d+\/end$/,
  );
  await step('Thông báo cho biết ca đã đóng.', end.getByText('Không có ca đang hoạt động cần kết thúc.'));
  await click('Đóng cửa sổ xác nhận.', button(end, 'Đóng'));
  await navigate('Vật tư của tôi', 'Mở lại trình đơn để kiểm tra kết quả hoàn vật tư.');
  await step(
    'Danh sách vật tư đang giữ đã trống. Bạn đã hoàn tất ca làm việc.',
    balances.getByText(/Chưa có ca buồng phòng đang làm/),
  );
}
