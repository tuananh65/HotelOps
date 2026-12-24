import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export function createSupport(settings, getActor) {
  const supervisor = 'HOUSEKEEPING_SUPERVISOR';
  const keeper = 'STOREKEEPER';
  const branchId = settings.branch;
  async function api(role, path, body, method = body ? 'POST' : 'GET') {
    const page = await getActor(role);
    const result = await page.evaluate(
      async ({ path, body, method }) => {
        const token = sessionStorage.getItem('hotelops.compact.session');
        const response = await fetch('/api/v2/' + path, {
          method,
          redirect: 'error',
          body: JSON.stringify(body),
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        });
        return { status: response.status, value: response.status === 204 ? null : await response.json() };
      },
      { path, body, method },
    );
    if (result.status >= 400) throw Error(path + ' · ' + result.status + ' · ' + result.value?.title);
    return result.value;
  }
  const action = ({ fields }) => ({ rowVersion: fields.rowVersion, operationKey: randomUUID() });
  async function pms(path, body) {
    const response = await fetch('http://127.0.0.1:5278/api/v2/pms/rooms' + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      body: JSON.stringify(body),
      headers: { 'X-Pms-Api-Key': settings.pmsKey, 'Content-Type': 'application/json' },
    });
    const data = await response.json();
    if (!response.ok) throw Error('PMS ' + path + ' · ' + response.status + ' · ' + data.title);
    return data;
  }
  async function inspect(id, result, note) {
    const path = 'work/' + id;
    const { work } = await api(supervisor, path);
    await api(supervisor, path + '/inspection-result', {
      ...action(work),
      result,
      note,
      resolveFindings: true,
    });
  }
  const handlers = {
    async issue({ groups }) {
      for (const group of groups) {
        const path = 'documents/' + (group.documentId ?? group.id);
        const { document } = await api(keeper, path);
        await api(keeper, path + '/actions/approve-and-issue', action(document));
        const check = await api(keeper, path);
        assert.equal(check.document.fields.status, 'FULLY_ISSUED');
      }
    },
    async checkout({ roomCode }) {
      const room = (await pms('')).find((r) => r.code === roomCode && r.branchId === branchId);
      assert.equal(room?.operationalStatus, 'OCCUPIED');
      const result = await pms('/' + room.roomId + '/actions/check-out', {
        rowVersion: room.rowVersion,
        operationKey: randomUUID(),
      });
      assert.equal(result.room.fields.operationalStatus, 'DIRTY');
      assert(result.room.fields.currentCleaningWorkId, 'Chưa tự phân công theo tầng');
    },
    async rework({ workId }) {
      const note = 'Mặt bàn cạnh cửa sổ còn bụi. Vui lòng lau sạch và kiểm tra lại.';
      await inspect(workId, 'FAIL', note);
      await api(supervisor, 'work', {
        branchId,
        kind: 'REWORK',
        title: 'Vệ sinh lại mặt bàn phòng 301',
        description: note,
        parentWorkId: workId,
        roomId: settings.roomId,
        assigneeUserId: settings.people.HK_STAFF.userId,
        durationMinutes: 20,
      });
    },
    async rejectIssue({ issueId }) {
      const path = 'work/room-issues/' + issueId;
      const { work } = await api(supervisor, path);
      await api(supervisor, path + '/reject', {
        ...action(work),
        note: 'Đã kiểm tra ống nước. Nước bắn ra khi lau rửa, cần lau khô sàn.',
      });
    },
    async pass({ workId }) {
      await inspect(workId, 'PASS', 'Đã kiểm tra lại, các bề mặt sạch và khô.');
    },
    async handover({ workId }) {
      const path = 'work/' + workId;
      const { work } = await api(supervisor, path);
      await api(supervisor, path + '/actions/accept-handover-request', {
        ...action(work),
        reason: 'Đã nhận bàn giao để điều phối nhân viên hỗ trợ.',
      });
    },
  };
  return { api, support: (operation, payload) => handlers[operation](payload) };
}
