import { openSync, closeSync, readSync, writeSync } from 'node:fs';

// The Windows FFmpeg build enables the first MP4 subtitle track even with
// -disposition:s:0 0. Leave it selectable, with only the burned captions on by default.
export function disableAutoCaptions(file) {
  const fd = openSync(file, 'r+');
  try {
    const prefix = Buffer.alloc(8 * 1024 * 1024);
    const limit = readSync(fd, prefix, 0, prefix.length, 0);
    function* boxes(start, end, type) {
      for (let pos = start; pos + 8 <= end;) {
        const length = prefix.readUInt32BE(pos);
        if (length < 8 || pos + length > end) break;
        if (prefix.toString('ascii', pos + 4, pos + 8) === type) yield [pos + 8, pos + length];
        pos += length;
      }
    }
    for (const movie of boxes(0, limit, 'moov')) {
      for (const track of boxes(...movie, 'trak')) {
        const media = boxes(...track, 'mdia').next().value;
        if (!media) continue;
        const handler = boxes(...media, 'hdlr').next().value;
        if (!handler || prefix.toString('ascii', handler[0] + 8, handler[0] + 12) !== 'sbtl') continue;
        const header = boxes(...track, 'tkhd').next().value;
        if (!header || header[1] - header[0] < 4) throw Error('Thiếu thông tin phụ đề MP4.');
        const flag = header[0] + 3;
        prefix[flag] &= 0xfe;
        writeSync(fd, prefix, flag, 1, flag);
        return;
      }
    }
    throw Error('Không tìm thấy luồng phụ đề trong phần đầu MP4.');
  } finally {
    closeSync(fd);
  }
}
