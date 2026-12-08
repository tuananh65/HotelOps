import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Unicode CLDR release-48, downloaded without modification. The BCP47 data
// supplies legacy IANA aliases absent from windowsZones (e.g. US/Eastern).
export const sources = [
  ['windowsZones.xml', 'supplemental/windowsZones.xml', '9cf3db6a31fb382fee21b70be6feba1e82766b0fcd06e6261fb7936a73e537ff'],
  ['timezone.xml', 'bcp47/timezone.xml', '54ce7d9f1d385101e24356df7d48ae62cf2acc4421378da60a4007d2488c1aad'],
];
const root = fileURLToPath(new URL('../', import.meta.url));
const begin = ' -- BEGIN GENERATED CLDR TIME ZONES';
const end = ' -- END GENERATED CLDR TIME ZONES';
export function readSources() {
  return sources.map(([file, , hash]) => {
    const source = fs.readFileSync(path.join(root, 'database/timezones', file), 'utf8').replaceAll('\r\n', '\n');
    if (createHash('sha256').update(source).digest('hex') !== hash)
      throw new Error(`Unexpected CLDR source: ${file}`);
    return source;
  });
}
const attributes = tag => Object.fromEntries([...tag.matchAll(/([a-zA-Z]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
export function buildMappings(windows, aliases) {
  const mapping = new Map();
  function add(iana, windowsId) {
    if (!/^[A-Za-z0-9_+./-]+$/.test(iana) || !/^[A-Za-z0-9 ().+-]+$/.test(windowsId))
      throw new Error(`Unexpected timezone identifier: ${iana} / ${windowsId}`);
    if (mapping.has(iana) && mapping.get(iana) !== windowsId)
      throw new Error(`Conflicting timezone mapping: ${iana}`);
    mapping.set(iana, windowsId);
  }
  for (const [tag] of windows.matchAll(/<mapZone\s[^>]*\/>/g)) {
    const a = attributes(tag);
    for (const id of a.type.trim().split(/\s+/)) add(id, a.other);
  }
  for (const [tag] of aliases.matchAll(/<type\s[^>]*\/>/g)) {
    const a = attributes(tag);
    if (!a.alias) continue;
    const ids = [...new Set([...a.alias.trim().split(/\s+/), ...(a.iana ? [a.iana] : [])])];
    const targets = new Set(ids.map(id => mapping.get(id)).filter(Boolean));
    if (targets.size > 1) throw new Error(`Conflicting CLDR alias group: ${a.name}`);
    if (targets.size === 1) for (const id of ids) add(id, [...targets][0]);
  }
  return new Map([...mapping].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}
export function renderMappings(mapping) {
  const rows = [...mapping].map(([iana, windows]) => ` (N''${iana}'',N''${windows}'')`);
  return [begin,
    ' -- Unicode CLDR release-48 windowsZones + BCP47 aliases; no UTC fallback.',
    ' -- Regenerate/check: node deployment/generate-cycle-timezones.mjs [--check]',
    ' DECLARE @ianaWindows TABLE(iana nvarchar(128) COLLATE Latin1_General_100_CI_AS PRIMARY KEY,windows_name sysname);',
    ' INSERT @ianaWindows(iana,windows_name) VALUES', rows.join(',\n') + ';', end].join('\n');
}
export function updatePatch(sql, generated) {
  const start = sql.indexOf(begin), stop = sql.indexOf(end);
  if (start < 0 || stop < start || sql.indexOf(begin, start + 1) !== -1)
    throw new Error('Expected exactly one generated timezone block');
  return sql.slice(0, start) + generated + sql.slice(stop + end.length);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.slice(2).some(arg => arg !== '--check')) throw new Error('Usage: node deployment/generate-cycle-timezones.mjs [--check]');
  const mapping = buildMappings(...readSources());
  const patch = path.join(root, 'database/patches/20261207_housekeeping_cycle.sql');
  const current = fs.readFileSync(patch, 'utf8').replaceAll('\r\n', '\n');
  const expected = updatePatch(current, renderMappings(mapping));
  if (process.argv.includes('--check')) {
    if (expected !== current) throw new Error('Cycle timezone block is stale; regenerate it');
  } else fs.writeFileSync(patch, expected);
  console.log(`CLDR release-48: ${mapping.size} IANA names/aliases, ${new Set(mapping.values()).size} Windows zones; ${process.argv.includes('--check') ? 'verified' : 'generated'}.`);
}
