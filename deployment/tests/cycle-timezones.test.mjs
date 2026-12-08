import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildMappings, readSources, renderMappings, updatePatch } from '../generate-cycle-timezones.mjs';

const inputs = readSources();
const mapping = buildMappings(...inputs);
test('reviewed CLDR mapping includes canonical names and legacy aliases across regions', () => {
  assert.equal(mapping.size, 598);
  assert.equal(new Set(mapping.values()).size, 139);
  for (const [iana, windows] of [
    ['Asia/Ho_Chi_Minh', 'SE Asia Standard Time'], ['Asia/Saigon', 'SE Asia Standard Time'],
    ['Asia/Bangkok', 'SE Asia Standard Time'], ['Asia/Tokyo', 'Tokyo Standard Time'],
    ['Japan', 'Tokyo Standard Time'], ['America/New_York', 'Eastern Standard Time'],
    ['US/Eastern', 'Eastern Standard Time'], ['Asia/Kolkata', 'India Standard Time'],
    ['Asia/Calcutta', 'India Standard Time'], ['Europe/Kyiv', 'FLE Standard Time'],
    ['Europe/Kiev', 'FLE Standard Time'], ['Pacific/Auckland', 'New Zealand Standard Time'],
    ['NZ', 'New Zealand Standard Time'], ['Etc/UTC', 'UTC'], ['UTC', 'UTC'], ['Zulu', 'UTC'],
  ]) assert.equal(mapping.get(iana), windows, iana);
  assert.equal(mapping.get('Unknown/Zone'), undefined);
});
test('all CLDR Windows mappings and their represented alias groups are retained', () => {
  for (const [, windows, ids] of inputs[0].matchAll(/<mapZone other="([^"]+)" territory="[^"]+" type="([^"]+)"\/>/g))
    for (const id of ids.trim().split(/\s+/)) assert.equal(mapping.get(id), windows, id);
  for (const [, aliases] of inputs[1].matchAll(/<type\s[^>]*?alias="([^"]+)"[^>]*\/>/g)) {
    const ids = aliases.trim().split(/\s+/);
    if (ids.some(id => mapping.has(id))) for (const id of ids) assert.ok(mapping.has(id), id);
  }
  assert.equal(new Set([...mapping.keys()].map(id => id.toLowerCase())).size, mapping.size);
});
test('conflicting or injectable authoritative inputs fail generation', () => {
  assert.throws(() => buildMappings('<mapZone other="UTC" type="Etc/UTC"/><mapZone other="Other" type="Etc/UTC"/>', ''), /Conflicting/);
  assert.throws(() => buildMappings('<mapZone other="UTC" type="bad\x27name"/>', ''), /Unexpected/);
});
test('cycle patch embeds reproducible mappings and validates SQL names before overlap conversion', () => {
  const sql = fs.readFileSync(new URL('../../database/patches/20261207_housekeeping_cycle.sql', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  assert.equal(updatePatch(sql, renderMappings(mapping)), sql);
  assert.match(sql, /COALESCE\(native\.name,mapped\.name\)/);
  assert.match(sql, /FROM @branchZones WHERE windows_name IS NULL/);
  assert.ok(sql.indexOf('Branch timezone is unsupported') < sql.indexOf('AT TIME ZONE zi.windows_name'));
  assert.ok(!sql.includes('ELSE bi.timezone'));
  assert.ok(!/CREATE TABLE.*(?:[Tt]ime[Zz]one|ianaWindows)/.test(sql));
  assert.match(sql, /Cycle trigger definitions differ from reviewed contract/);
  assert.match(sql, /An employee cannot be assigned overlapping shifts across calendar dates or branches/);
});
