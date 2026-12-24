import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dir, fps, save, work } from './paths.mjs';
import { synthesize } from './voice/index.mjs';

const rate = 16000;
function pcm(file) {
  const src = readFileSync(file);
  let valid = false;
  for (let i = 12; i + 8 <= src.length;) {
    const kind = src.toString('ascii', i, i + 4);
    const length = src.readUInt32LE(i + 4);
    if (kind === 'fmt ') {
      valid =
        src.readUInt16LE(i + 8) === 1 &&
        src.readUInt16LE(i + 10) === 1 &&
        src.readUInt32LE(i + 12) === rate &&
        src.readUInt16LE(i + 22) === 16;
    }
    if (kind === 'data' && valid && length > 0 && length <= src.length - i - 8)
      return src.subarray(i + 8, i + 8 + length);
    i += 8 + length + (length % 2);
  }
  throw Error('Cần WAV PCM mono 16 kHz, 16 bit tại ' + file);
}

function phrases(text) {
  const parts = [];
  let line = '';
  for (const sentence of text.trim().split(/(?<=[.!?])\s+/u)) {
    if (line && line.length + sentence.length > 92) {
      parts.push(line);
      line = '';
    }
    line = (line + ' ' + sentence).trim();
  }
  if (line) parts.push(line);
  return parts;
}
function subtitleTime(frame) {
  return new Date(Math.round((frame * 1000) / fps)).toISOString().slice(11, 23).replace('.', ',');
}

export async function timeline(video, steps, folder) {
  const scenes = [{ kind: 'intro', text: video.intro }];
  for (const step of steps) {
    if (scenes.at(-1).chapter !== step.chapter) {
      const title = video.chapters[step.chapter - 1];
      scenes.push({
        kind: 'chapter',
        chapter: step.chapter,
        text: 'Chương ' + step.chapter + '. ' + title + '.',
      });
    }
    scenes.push({ ...step, kind: 'demo' });
  }
  scenes.push({ kind: 'outro', text: video.outro });
  const cache = dir(join(work, 'speech'));
  const clips = new Map();
  for (const scene of scenes) {
    const subtitle = scene.text.replaceAll('Hotel Ops', 'HotelOps').replace('mười mê ga bai', '10 MB');
    scene.cues = phrases(subtitle).map((text) => ({ text }));
    for (const { text } of scene.cues) {
      const spoken = text
        .replaceAll('HotelOps', 'Hotel Ops')
        .replace('10 MB', 'mười mê ga bai')
        .replace(/\b301\b/g, 'ba không một')
        .replace(/\b302\b/g, 'ba không hai');
      const file = join(cache, createHash('sha256').update(spoken).digest('hex') + '.wav');
      clips.set(text, { spoken, file });
    }
  }
  const pending = [...clips.values()].filter((v) => !existsSync(v.file));
  console.log('Tổng hợp', pending.length, 'đoạn giọng Việt mới');
  const queue = pending.values();
  async function narrate() {
    for (const { spoken, file } of queue) await synthesize(spoken, file);
  }
  await Promise.all([narrate(), narrate(), narrate()]);
  const cues = [];
  let frame = 0;
  for (const scene of scenes) {
    scene.start = frame;
    frame += scene.kind === 'demo' ? 6 : 12;
    for (const cue of scene.cues) {
      const audio = pcm(clips.get(cue.text).file);
      cue.start = frame;
      frame += Math.ceil((audio.length * fps) / (2 * rate));
      cue.end = frame;
      cues.push({ ...cue, audio });
      frame += 3;
    }
    scene.click = frame - 4;
    const motion = scene.motion?.at(-1)?.ms || 0;
    frame += scene.action ? Math.min(52, Math.max(20, Math.ceil((motion * fps) / 1000) + 9)) : 11;
    scene.end = frame;
  }
  const soundtrack = Buffer.alloc(2 * Math.ceil((frame * rate) / fps));
  cues.forEach((c) => c.audio.copy(soundtrack, 2 * Math.round((c.start * rate) / fps)));
  writeFileSync(join(folder, 'voice.pcm'), soundtrack);
  const srt = cues
    .map(({ start, end, text }, i) =>
      [i + 1, subtitleTime(start) + ' --> ' + subtitleTime(end), text, ''].join('\n'),
    )
    .join('\n');
  writeFileSync(join(folder, 'voice.srt'), srt);
  const ms = (n) => Math.round((n * 1000) / fps);
  const markers = scenes.filter((s) => s.kind === 'chapter');
  const chapters = markers.map((s, i) => {
    const start = i === 0 ? 0 : ms(s.start);
    return { title: video.chapters[i], start, end: ms(markers[i + 1]?.start ?? frame) };
  });
  const meta = chapters.map((ch) =>
    ['[CHAPTER]', 'TIMEBASE=1/1000', 'START=' + ch.start, 'END=' + ch.end, 'title=' + ch.title].join('\n'),
  );
  writeFileSync(
    join(folder, 'chapters.txt'),
    [';FFMETADATA1', 'title=HotelOps · ' + video.name, ...meta, ''].join('\n'),
  );
  save(join(folder, 'timeline.json'), { frame, chapters, scenes });
  return scenes;
}
