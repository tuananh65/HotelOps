import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { button, controls, dialog, initialRequest } from './stock-common.mjs';

const supervisor = 'HOUSEKEEPING_SUPERVISOR';
const staff = 'HK_STAFF';

// The helper for JSON requests does not send multipart files. Upload the room
// photo as the cleaner in a short-lived session on the same isolated demo.
async function uploadPhoto(page, settings, evidence, workId) {
  const origin = new URL(settings.url).origin;
  assert.equal(origin, 'http://127.0.0.1:5278');
  const { username, password } = settings.people[staff];
  const login = await page.request.post(origin + '/api/v2/auth/login', {
    data: { username, password },
    maxRedirects: 0,
  });
  assert(login.ok(), 'Đăng nhập nhân viên gửi ảnh thất bại.');
  const { accessToken } = await login.json();
  const headers = { Authorization: 'Bearer ' + accessToken };
  try {
    const response = await page.request.post(origin + '/api/v2/evidence', {
      headers,
      maxRedirects: 0,
      multipart: {
        branchId: String(settings.branch),
        workId: String(workId),
        file: { name: 'phong-301.jpeg', mimeType: 'image/jpeg', buffer: await readFile(evidence) },
      },
    });
    assert(response.ok(), 'Không thể gửi ảnh hoàn thành, HTTP ' + response.status());
    const { fields } = await response.json();
    assert(fields.attachmentId > 0);
    return fields.attachmentId;
  } finally {
    const logout = await page.request.post(origin + '/api/v2/auth/logout', {
      headers,
      maxRedirects: 0,
      data: {},
    });
    assert(logout.ok());
  }
}

export async function record({ page, chapter, step, api, settings, evidence, support }) {
  const { click, fill, navigate, select, submit } = controls(page, step);
  const queue = page.getByRole('region', { name: 'Điều phối buồng phòng' });
  const drawer = page.locator('dialog.room-drawer');
  const close = (text) => click(text, button(drawer, 'Đóng'));
  const room = (code) => queue.getByRole('row').filter({ hasText: 'Phòng ' + code });
  const floor = queue.getByRole('combobox', { name: 'Tầng', exact: true });
  const filter = (label) => queue.getByRole('button', { name: new RegExp('^' + label + ' ') });
  const dispatch = page.locator('.cleaning-dispatch-fields');
  const inspect = dialog(page, 'Ghi kết quả kiểm tra phòng');
  const branch = settings.branch;

  async function checkout(roomCode) {
    await support('checkout', { roomCode });
    const result = await api(supervisor, 'work/cleaning-queue?branchId=' + branch + '&queue=all&page=1');
    const entry = result.items.find((item) => item.room === roomCode);
    assert(entry?.workId && entry.kind === 'CLEANING');
    return entry;
  }

  async function staffAction(id, command, extra = {}) {
    const path = 'work/' + id;
    const { work } = await api(staff, path);
    return api(staff, path + '/actions/' + command, {
      rowVersion: work.fields.rowVersion,
      operationKey: randomUUID(),
      ...extra,
    });
  }

  async function complete(id, repeat) {
    await staffAction(id, 'start');
    const checklist = await api(staff, 'work/' + id + '/material-checklist');
    assert(checklist.lines.length);
    const lines = checklist.lines.map(({ itemId, purpose, code }) => {
      if (purpose === 'LINEN') {
        return {
          itemId,
          checked: true,
          actual: repeat ? 0 : code === 'LIN-SHEET' ? 1 : 2,
          linenAction: repeat ? null : 'FIRST',
          recoveredDirty: 0,
          recoveredDamaged: 0,
        };
      }
      return { itemId, checked: true, actual: !repeat && code === 'DEMO-ITEM-2' ? 2 : 0 };
    });
    await staffAction(id, 'complete', {
      reason: repeat ? 'Đã lau sạch mặt bàn cạnh cửa sổ.' : 'Đã thay đồ vải và vệ sinh phòng.',
      attachmentIds: [await uploadPhoto(page, settings, evidence, id)],
      materialReport: { version: checklist.version, lines },
    });
  }

  async function saveInspection(pass) {
    await click(
      pass
        ? 'Sau khi kiểm tra lại tại phòng, mở biểu mẫu ghi kết quả lần nữa.'
        : 'Kiểm tra thực tế theo phiếu giấy rồi chọn Xác nhận hoàn thành.',
      button(drawer, 'Xác nhận hoàn thành'),
    );
    await select(
      pass
        ? 'Mặt bàn đã sạch. Chọn Đạt và đối chiếu lỗi cần xác nhận.'
        : 'Mặt bàn còn bụi. Chọn Không đạt, cần làm lại.',
      inspect.getByLabel('Kết quả', { exact: true }),
      pass ? 'PASS' : 'FAIL',
    );
    await fill(
      pass
        ? 'Ghi lại kết quả kiểm tra lần hai.'
        : 'Khi không đạt, hãy nêu vị trí và yêu cầu khắc phục cụ thể.',
      inspect.getByRole('textbox'),
      pass
        ? 'Mặt bàn cạnh cửa sổ đã sạch và khô.'
        : 'Mặt bàn cạnh cửa sổ còn bụi. Cần lau sạch rồi kiểm tra lại.',
    );
    const response = await submit(
      pass
        ? 'Lưu kết quả để xác nhận đã khắc phục và hoàn tất lượt dọn.'
        : 'Xem lại số phòng rồi lưu kết quả không đạt.',
      button(inspect, 'Lưu kết quả'),
      /\/inspection-result$/,
    );
    const { work } = await response.json();
    assert.equal(work.fields.status, pass ? 'COMPLETED' : 'REWORK_REQUIRED');
  }

  await chapter(1);
  await support('issue', await initialRequest(api, settings));
  const original = await checkout('301');
  await complete(original.workId, false);
  await page.reload();
  const metrics = page.locator('.branch-metrics article');
  await step(
    'Trên tổng quan, kiểm tra số việc dọn đang thực hiện. Bạn có thể đối chiếu với số việc chưa giao và quá hạn.',
    metrics.filter({ hasText: 'Việc dọn đang thực hiện' }),
  );
  await step(
    'Phòng chờ kiểm tra là nơi nhân viên đã gửi báo cáo để bạn nghiệm thu.',
    metrics.filter({ hasText: 'Phòng chờ kiểm tra' }),
  );
  await navigate('Mở Công việc để xem chi tiết từng phòng.', 'Công việc');
  await step(
    'Các nhóm trên hàng này giúp bạn theo dõi tiến độ từ lúc giao phòng đến khi kiểm tra.',
    queue.getByRole('group', { name: 'Lọc hàng đợi' }),
  );
  await select('Chọn tầng ba để xem những phòng trong khu vực này.', floor, { label: 'Tầng 3' });
  await step('Phòng 301 đã gửi báo cáo. Đối chiếu người dọn, hạn xử lý và trạng thái.', room('301'));
  await select('Trở lại tất cả các tầng để tìm phòng chưa được giao.', floor, '');

  await chapter(2);
  await click(
    'Mở Điều phối theo cặp tầng để kiểm tra tải công việc.',
    button(queue, 'Điều phối theo cặp tầng'),
  );
  const board = queue.locator('.cleaning-dispatch-board');
  await step(
    'Dự báo tính cả việc đang làm lẫn phòng chờ nhận và dành mười lăm phút cuối ca để trả đồ.',
    board.locator('.hint'),
  );
  const waiting = board.locator('.dispatch-floor-group').filter({ hasText: 'Phòng 501' });
  await step(
    'Tầng năm và sáu đang thiếu người trực. Một phòng đã vượt khả năng xử lý trong ca.',
    waiting.getByText(/phòng vượt khả năng xử lý/),
  );
  await click(
    'Ở phòng chưa bắt đầu, chọn Hỗ trợ dọn phòng để tìm người từ cặp tầng khác.',
    button(waiting, 'Hỗ trợ dọn phòng'),
  );
  await click(
    'Ước tính phòng này cần hai mươi lăm phút. Chọn thời lượng phù hợp để tính lại danh sách.',
    dispatch.getByRole('radio', { name: '25 phút' }),
  );
  const helper = dispatch.getByRole('combobox');
  await select(
    'Chọn nhân viên đủ thời gian hỗ trợ trước giờ trả đồ.',
    helper,
    String(settings.people[staff].userId),
  );
  await step(
    'Kiểm tra cặp tầng phụ trách cùng thời gian bắt đầu và kết thúc dự kiến.',
    dispatch.getByRole('status').filter({ hasText: 'Người hỗ trợ khác tầng' }),
  );
  const assignment = await submit(
    'Chọn Tạo công việc để giao phòng 501.',
    button(page.getByRole('dialog'), 'Tạo công việc'),
    /\/work$/,
  );
  const assisted = (await assignment.json()).fields.workId;
  await step(
    'Thông tin hỗ trợ khác tầng giúp bạn theo dõi ai đang nhận phòng ngoài khu vực phụ trách.',
    drawer.getByText('Hỗ trợ khác tầng', { exact: true }).first(),
  );
  await close('Đóng chi tiết để tiếp tục nghiệm thu các phòng đã dọn.');

  await chapter(3);
  await click('Chọn nhóm Chờ kiểm tra.', filter('Chờ kiểm tra'));
  await click('Mở Kiểm tra tại dòng phòng 301.', button(room('301'), 'Kiểm tra'));
  await saveInspection(false);
  await click('Chọn Tạo việc dọn lại ngay trên phiếu vừa kiểm tra.', button(drawer, 'Tạo việc dọn lại'));
  const form = page.getByRole('dialog');
  await fill(
    'Ghi phần việc cần làm lại để nhân viên xử lý đúng vị trí.',
    form.locator('[name=description]'),
    'Lau sạch mặt bàn cạnh cửa sổ phòng 301.',
  );
  await click('Chọn hai mươi phút cho lượt làm lại.', dispatch.getByRole('radio', { name: '20 phút' }));
  await step(
    'Xem nhân viên phụ trách tầng được đề xuất và kiểm tra thời gian còn trong ca.',
    dispatch.getByRole('status').filter({ hasText: 'Tự chọn nhân viên phụ trách' }),
  );
  const created = await submit(
    'Tạo công việc để gửi yêu cầu dọn lại.',
    button(form, 'Tạo công việc'),
    /\/work$/,
  );
  const reworkId = (await created.json()).fields.workId;
  await drawer.locator('.work-status').waitFor();
  await close('Đóng phiếu vừa giao để theo dõi lượt làm lại.');
  await click('Nhóm Cần dọn lại cho biết phòng nào đang chờ khắc phục.', filter('Cần dọn lại'));
  await step(
    'Kiểm tra dấu Lượt dọn lại ở phòng 301.',
    room('301').getByText('Lượt dọn lại', { exact: true }),
  );
  await navigate(
    'Trong lúc chờ nhân viên xử lý, trở lại tổng quan để theo dõi tiến độ.',
    'Tổng quan Housekeeping',
  );
  await metrics.filter({ hasText: 'Việc dọn đang thực hiện' }).waitFor();
  await complete(reworkId, true);
  await navigate('Nhân viên vừa gửi lại báo cáo. Mở Công việc để kiểm tra lần hai.', 'Công việc');
  await click('Lọc danh sách Chờ kiểm tra.', filter('Chờ kiểm tra'));
  await click('Mở phiếu gốc của phòng 301 để ghi kết quả lần hai.', button(room('301'), 'Kiểm tra'));
  await saveInspection(true);
  await step(
    'Xem lại ghi chú nghiệm thu trong lịch sử xử lý.',
    drawer.locator('section.panel').filter({ hasText: 'Mặt bàn cạnh cửa sổ đã sạch và khô.' }).first(),
  );
  await close('Đóng phiếu đã hoàn thành.');

  await chapter(4);
  await staffAction(assisted, 'request-handover', {
    reason: 'Cần bàn giao phòng 501 chưa bắt đầu vì có việc đột xuất.',
  });
  await navigate('Khi nhân viên đề nghị bàn giao, mở Tổng quan để xử lý.', 'Tổng quan Housekeeping');
  const handovers = page.getByRole('region', { name: 'Bàn giao cần xử lý' });
  await step('Đối chiếu phòng 501, người gửi và thời điểm đề nghị.', handovers.locator('article'));
  await click(
    'Chọn Tiếp nhận để xử lý đề nghị trước khi nhân viên kết ca.',
    handovers.getByRole('link', { name: 'Tiếp nhận' }),
  );
  const accept = dialog(page, 'Tiếp nhận bàn giao của nhân viên');
  await fill(
    'Ghi rõ cách bạn sẽ điều phối công việc còn lại.',
    accept.getByLabel('Lý do / ghi chú'),
    'Đã tiếp nhận phòng 501 để điều phối nhân viên tiếp theo.',
  );
  await submit(
    'Xác nhận tiếp nhận. Phòng vẫn cần được phân công dọn.',
    button(accept, 'Xác nhận'),
    /\/actions\/accept-handover-request$/,
  );
  await close('Đóng phiếu để xem các báo cáo sự cố mới.');

  const second = await checkout('302');
  await staffAction(second.workId, 'start');
  const types = await api(staff, 'work/room-issue-types?branchId=' + branch);
  const objects = await api(
    staff,
    'work/room-issue-objects?branchId=' + branch + '&roomId=' + second.roomId + '&workId=' + second.workId,
  );
  const type = types.find((item) => item.kind === 'BROKEN' && item.isActive);
  await api(staff, 'work/room-issues/batch', {
    branchId: branch,
    roomId: second.roomId,
    typeId: type.referenceId,
    roomRowVersion: objects.rowVersion,
    cleaningWorkId: second.workId,
    operationKey: randomUUID(),
    impact: 'READINESS',
    note: 'Có nước đọng dưới chậu rửa. Nhờ kiểm tra đường ống.',
    lines: [{ assetId: null, itemId: null, quantity: 1, generalIssue: true }],
  });
  await navigate('Nhân viên báo có nước đọng trong phòng tắm. Mở Yêu cầu nội bộ.', 'Yêu cầu nội bộ');
  await click('Chọn Sự cố phòng để xem báo cáo.', button(page.locator('nav.request-tabs'), 'Sự cố phòng'));
  await click(
    'Mở sự cố của phòng 302 và kiểm tra thực tế tại vị trí được báo.',
    page.locator('.room-issue-card').first(),
  );
  const incident = page.locator('dialog.room-issue-drawer');
  await step(
    'Nếu xác định có hư hỏng, hãy xác nhận báo cáo để tiếp tục quy trình khắc phục.',
    button(incident, 'Xác nhận báo cáo'),
  );
  await click(
    'Trong trường hợp này, đường ống bình thường và nước bắn ra khi lau rửa. Chọn Từ chối báo cáo.',
    button(incident, 'Từ chối báo cáo'),
  );
  const reject = dialog(page, 'Xác nhận xử lý báo cáo');
  await fill(
    'Ghi kết quả xác minh và hướng dẫn nhân viên xử lý.',
    reject.getByLabel('Lý do từ chối'),
    'Đường ống bình thường. Vui lòng lau khô nước bắn ra trong lúc vệ sinh.',
  );
  await submit(
    'Xác nhận để lưu lý do vào hồ sơ sự cố.',
    button(reject, 'Xác nhận'),
    /\/room-issues\/\d+\/reject$/,
  );
  await click('Đóng báo cáo sự cố.', button(incident, 'Đóng'));
  await navigate('Để tra cứu kết quả vệ sinh, trở lại Công việc.', 'Công việc');
  await click('Chọn Lịch sử vệ sinh.', page.getByRole('link', { name: 'Lịch sử vệ sinh' }));
  const history = page.locator('.housekeeping-history');
  await step(
    'Tra phiếu gốc theo số phòng, người hoàn thành và ngày gửi.',
    history.getByRole('link', { name: /^Việc gốc #/ }).first(),
  );
  await click(
    'Mở lượt làm lại để đối chiếu riêng báo cáo lần hai.',
    history.getByRole('link', { name: /^Làm lại #/ }).first(),
  );
  await step(
    'Xem ảnh nhân viên đã gửi và thời điểm hoàn tất lượt làm lại.',
    drawer.locator('.cleaning-report-history img').first(),
  );
}
