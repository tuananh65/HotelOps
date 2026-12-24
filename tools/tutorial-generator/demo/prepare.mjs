import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';

const session = JSON.parse(readFileSync(new URL('../.work/session.json', import.meta.url)));
const { url, branch, warehouse, people, items } = session;
assert.equal(url, 'http://127.0.0.1:5278');

for (let i = 0; i < 100; i++) {
  const response = await fetch(url + '/health', { redirect: 'error' }).catch(() => null);
  if (response?.ok) break;
  if (i === 99) throw Error('Local demo health check failed');
  await delay(200);
}

async function request(path, token, body, method = body ? 'POST' : 'GET') {
  const response = await fetch(url + '/api/v2/' + path, {
    method,
    redirect: 'error',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok)
    throw Error(`${path} HTTP ${response.status}: ${result?.code || result?.error?.code || ''}`);
  return result;
}

async function login(role) {
  const { username, password } = people[role];
  const login = await request('auth/login', null, { username, password });
  assert(login.accessToken && !login.requiresPasswordChange);
  const me = await request('auth/me', login.accessToken);
  assert(me.roles.some((r) => r.code === role && r.branchId === branch));
  return login.accessToken;
}

const staff = await login('HK_STAFF');
const keeper = await login('STOREKEEPER');
const date = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const week = await request(`workday?branchId=${branch}&date=${date}`, staff);
assert(week.assignments.some((a) => a.assignmentId === session.dutyId && a.status === 'WORKING'));
console.log('Verified housekeeping login, active shift and storekeeper login.');

let receipt = await request('documents', keeper, {
  branchId: branch,
  kind: 'RECEIPT',
  destinationWarehouseId: warehouse,
  supplierName: 'Nhà cung cấp vật tư',
  reason: 'Nhập kho đầu kỳ',
  operationKey: randomUUID(),
});
const path = 'documents/' + receipt.fields.documentId;
for (const item of items) {
  const line = await request(path + '/lines', keeper, {
    ...item,
    quantity: 100,
    rowVersion: receipt.fields.rowVersion,
  });
  receipt = line.document;
}
await request(path + '/actions/post', keeper, {
  rowVersion: receipt.fields.rowVersion,
  operationKey: randomUUID(),
});
const batches = await request('inventory-lifecycle/batches?branchId=' + branch, keeper);
for (const batch of batches) {
  await request(
    'inventory-lifecycle/batches/' + batch.batchId,
    keeper,
    {
      rowVersion: batch.rowVersion,
      lotNumber: 'DV-' + batch.batchId,
      receivedAt: new Date(Date.now() - 60000).toISOString(),
      expiresOn: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      status: 'READY',
      reason: 'Đã kiểm tra hạn dùng và số lượng trên phiếu nhập',
    },
    'PUT',
  );
}
const options = await request(`requests/refill-options?branchId=${branch}&initial=true`, staff);
assert.equal(options.kit.lines.length, 12);
await request('auth/logout', keeper, {});
await request('auth/logout', staff, {});
console.log('Verified opening receipt and 12 initial kit lines.');
const pmsHeaders = { 'X-Pms-Api-Key': session.pmsKey, 'Content-Type': 'application/json' };
const rooms = await fetch(url + '/api/v2/pms/rooms', { headers: pmsHeaders, redirect: 'error' }).then((r) =>
  r.json(),
);
const occupied = rooms.filter((room) => ['301', '302'].includes(room.code));
assert.equal(occupied.length, 2);
for (const room of occupied) {
  let rowVersion = room.rowVersion;
  for (const action of ['reserve', 'check-in']) {
    const response = await fetch(url + '/api/v2/pms/rooms/' + room.roomId + '/actions/' + action, {
      method: 'POST',
      headers: pmsHeaders,
      redirect: 'error',
      body: JSON.stringify({ rowVersion, operationKey: randomUUID() }),
    });
    const result = await response.json();
    if (!response.ok) throw Error(`PMS ${action}: ${result.code || response.status}`);
    rowVersion = result.room.fields.rowVersion;
  }
}
