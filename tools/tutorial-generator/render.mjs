import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { renameSync } from 'node:fs';
import { join } from 'node:path';
import { composition } from './composition.mjs';
import { timeline } from './timeline.mjs';
import { ffmpeg, fps, dir, output, read, work } from './paths.mjs';
import { verify, filename } from './verify.mjs';
import { disableAutoCaptions } from './subtitle-track.mjs';

export async function encode(video, scenes, folder) {
  const draw = await composition(
    video,
    folder,
    scenes.filter((s) => s.kind === 'chapter'),
  );
  const args = [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-c:v',
    'mjpeg',
    '-i',
    'pipe:0',
    '-f',
    's16le',
    '-ar',
    '16000',
    '-ac',
    '1',
    '-i',
    'voice.pcm',
    '-f',
    'ffmetadata',
    '-i',
    'chapters.txt',
    '-i',
    'voice.srt',
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-map',
    '3:s',
    '-map_metadata',
    '2',
    '-map_chapters',
    '2',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-preset',
    'veryfast',
    '-crf',
    '16',
    '-r',
    String(fps),
    '-g',
    '60',
    '-threads',
    '6',
    '-c:a',
    'aac',
    '-ar',
    '48000',
    '-b:a',
    '128k',
    '-metadata:s:a:0',
    'language=vie',
    '-c:s',
    'mov_text',
    '-metadata:s:s:0',
    'language=vie',
    '-disposition:s:0',
    '0',
    '-movflags',
    '+faststart',
    'pending.mp4',
  ];
  const child = spawn(ffmpeg, args, {
    cwd: folder,
    stdio: ['pipe', 'ignore', 'inherit'],
    windowsHide: true,
  });
  const complete = once(child, 'close');
  child.stdin.on('error', () => {}); // The close status below reports encoder failures.
  try {
    for (const scene of scenes) {
      if (scene.kind !== 'demo')
        console.log(scene.kind, scene.chapter || '', '·', Math.round(scene.start / fps), 's');
      for (let i = scene.start; i < scene.end; i++) {
        const jpeg = await draw(scene, i);
        if (child.stdin.destroyed) throw Error('FFmpeg đã dừng khi đang dựng video.');
        if (!child.stdin.write(jpeg)) await once(child.stdin, 'drain');
      }
    }
  } finally {
    child.stdin.end();
    const [code] = await complete;
    if (code !== 0) throw Error('FFmpeg ' + code);
  }
}

export async function render(id, video) {
  const { folder } = read(join(work, id, 'take.json'));
  const steps = read(join(folder, 'steps.json'));
  const scenes = await timeline(video, steps, folder);
  await encode(video, scenes, folder);
  const ready = join(folder, 'pending.mp4');
  disableAutoCaptions(ready);
  await verify(id, video, ready, folder);
  dir(output);
  const destination = filename(id, video);
  renameSync(ready, destination);
  console.log(destination);
}
