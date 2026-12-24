import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { mkdirSync, writeFileSync, readFileSync, renameSync } from 'node:fs';

export const root = fileURLToPath(new URL('.', import.meta.url));
export const assets = resolve(root, '../../frontend/public');
export const work = join(root, '.work');
export const output = join(root, 'output');
export const ffmpeg = join(root, 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe');
export const ffprobe = join(root, 'node_modules/@ffprobe-installer/win32-x64/ffprobe.exe');
export const fps = 30;
export const dir = (path) => {
  mkdirSync(path, { recursive: true });
  return path;
};
export const read = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
export function save(path, object) {
  writeFileSync(path + '.tmp', JSON.stringify(object, null, 2));
  renameSync(path + '.tmp', path);
}
