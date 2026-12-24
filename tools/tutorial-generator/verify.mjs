import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadImage } from '@napi-rs/canvas';
import { ffprobe, ffmpeg, output, fps, work, read, save } from './paths.mjs';

export const filename = (id, video) => join(output, id + ' - ' + video.name + '.mp4');
export async function verify(
  id,
  video,
  file = filename(id, video),
  folder = read(join(work, id, 'take.json')).folder,
) {
  const { frame, chapters, scenes } = read(join(folder, 'timeline.json'));
  const checks = read(join(folder, 'checks.json'));
  assert.deepEqual(checks.errors, []);
  assert(checks.responses.every((r) => r.status < 400));
  const mobile = video.role === 'HK_STAFF';
  assert.equal(Boolean(video.mobile), mobile, 'Chỉ nhân viên buồng phòng dùng giao diện điện thoại.');
  for (const [index, title] of video.chapters.entries()) {
    const first = scenes.find((scene) => scene.kind === 'demo' && scene.chapter === index + 1);
    assert(first, 'Thiếu thao tác trong chương ' + title);
    const image = await loadImage(join(folder, first.before));
    assert.equal(image.width < image.height, mobile, 'Cần quay lại đúng giao diện cho chương ' + title);
  }
  const options = { encoding: 'utf8', windowsHide: true, cwd: folder, maxBuffer: 16 * 1024 * 1024 };
  const probe = JSON.parse(
    execFileSync(
      ffprobe,
      ['-v', 'error', '-show_format', '-show_streams', '-show_chapters', '-of', 'json', file],
      options,
    ),
  );
  const stream = (type) => probe.streams.find((s) => s.codec_type === type);
  const v = stream('video'),
    a = stream('audio'),
    sub = stream('subtitle');
  assert(v, 'Không tìm thấy hình ảnh trong MP4');
  assert(a, 'Không tìm thấy âm thanh trong MP4');
  assert(sub, 'Không tìm thấy phụ đề trong MP4');
  assert.deepEqual(
    [v.width, v.height, v.codec_name, v.avg_frame_rate, +v.nb_frames],
    [1920, 1080, 'h264', '30/1', frame],
  );
  assert(a.codec_name === 'aac' && Math.abs(+a.duration - frame / fps) < 0.12);
  assert.equal(a.tags?.language, 'vie');
  assert.equal(sub.tags.language, 'vie');
  assert.equal(sub.disposition.default, 0);
  assert.deepEqual(
    probe.chapters.map((c) => c.tags.title),
    video.chapters,
  );
  probe.chapters.forEach((c, i) => assert(Math.abs(+c.start_time - chapters[i].start / 1000) < 0.04));
  const cues = scenes.flatMap((s) => s.cues);
  const extracted = execFileSync(
    ffmpeg,
    ['-v', 'error', '-i', file, '-map', '0:s:0', '-f', 'srt', '-'],
    options,
  );
  const blocks = extracted.trim().split(/\r?\n\r?\n/);
  assert.equal(blocks.length, cues.length);
  for (const [i, block] of blocks.entries()) {
    const [, range, ...lines] = block.split(/\r?\n/);
    const text = lines
      .join(' ')
      .replace(/^<font [^>]+>/, '')
      .replace(/<\/font>$/, '');
    assert.equal(text, cues[i].text);
    const endpoints = range
      .split(' --> ')
      .map((time) => Date.parse('1970-01-01T' + time.replace(',', '.') + 'Z'));
    assert(
      Math.abs(endpoints[0] - (cues[i].start * 1000) / fps) <= 3 &&
        Math.abs(endpoints[1] - (cues[i].end * 1000) / fps) <= 3,
    );
  }
  const audio = execFileSync(
    ffmpeg,
    ['-v', 'error', '-i', file, '-map', '0:a', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'],
    { ...options, encoding: 'buffer', maxBuffer: Math.ceil(frame / fps + 1) * 16000 },
  );
  for (const cue of cues) {
    let peak = 0;
    for (
      let sample = Math.floor((cue.start * 8000) / fps);
      sample < Math.floor((cue.end * 8000) / fps);
      sample++
    )
      peak = Math.max(peak, Math.abs(audio.readInt16LE(sample * 2)));
    assert(peak > 300, 'Âm thanh bị mất tại ' + cue.text);
  }
  execFileSync(
    ffmpeg,
    [
      '-hide_banner',
      '-nostats',
      '-xerror',
      '-i',
      file,
      '-an',
      '-vf',
      'blackdetect=d=0.2:pix_th=0.05,metadata=mode=print:file=black.txt',
      '-f',
      'null',
      '-',
    ],
    { ...options, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const black = readFileSync(join(folder, 'black.txt'), 'utf8');
  assert(!black.includes('black_start'), 'Phát hiện khung đen');
  const report = {
    duration: +v.duration,
    frames: frame,
    width: v.width,
    height: v.height,
    rate: v.avg_frame_rate,
    audio: a.codec_name,
    cues: cues.length,
    chapters,
    steps: scenes.filter((s) => s.kind === 'demo').length,
    black: false,
  };
  save(join(folder, 'quality.json'), report);
  console.log('Kiểm tra đạt', JSON.stringify(report));
}
