import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { join } from 'node:path';
import { assets, fps } from './paths.mjs';

GlobalFonts.registerFromPath('C:/Windows/Fonts/segoeui.ttf', 'UI');
GlobalFonts.registerFromPath('C:/Windows/Fonts/segoeuib.ttf', 'Strong');
const white = '#f6fcfb',
  mint = '#79e3c5',
  gold = '#f5c36b';
const number = (n) => String(n).padStart(2, '0');
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const ease = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

export async function composition(video, folder, markers = []) {
  const canvas = createCanvas(1920, 1080);
  const ctx = canvas.getContext('2d');
  const logo = await loadImage(join(assets, 'duc-vuong-logo-transparent.png'));
  const photo = await loadImage(join(assets, 'login-background.jpeg'));
  function rect(x, y, w, h, r, color, stroke = 0) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (stroke) {
      ctx.lineWidth = stroke;
      ctx.strokeStyle = color;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  function label(text, x, y, size, color = white, bold = false, width = 1800) {
    ctx.fillStyle = color;
    ctx.font = size + 'px ' + (bold ? 'Strong' : 'UI');
    ctx.fillText(text, x, y, width);
  }
  function brand(x, y) {
    ctx.drawImage(logo, x, y, 82, 82);
    label('HotelOps', x + 99, y + 55, 42, white, true);
  }
  function gradient(x, y, w, h, a, b) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  function subtitle(text, x, y, width) {
    let size = 42,
      lines = [];
    do {
      lines = [''];
      ctx.font = size + 'px UI';
      for (const word of text.split(/\s+/)) {
        const next = (lines.at(-1) + ' ' + word).trim();
        if (ctx.measureText(next).width > width) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      if (lines.length <= 3) break;
      size -= 2;
    } while (size >= 28);
    if (lines.length > 3) throw Error('Chia ngắn phụ đề: ' + text);
    rect(x, y + 12, 6, lines.length * (size + 12) - 10, 3, gold);
    lines.forEach((line, i) => label(line, x + 30, y + size + i * (size + 12), size));
  }
  function titleCard(scene, cue, progress) {
    ctx.drawImage(photo, 0, 0, 1920, 1277);
    gradient(0, 0, 1920, 1080, '#052529fc', '#083333b5');
    rect(0, 0, 1920, 1080, 0, '#031e2248');
    brand(122, 79);
    const closing = scene.kind === 'outro';
    const section = scene.kind === 'chapter';
    const x = 130 + Math.round(40 * (1 - progress));
    if (section) {
      label(video.name.toLocaleUpperCase('vi'), x, 351, 31, mint, true);
      label(
        'CHƯƠNG ' + number(scene.chapter) + '   /   ' + number(video.chapters.length),
        x,
        474,
        38,
        gold,
        true,
      );
      label(video.chapters[scene.chapter - 1], x, 606, 96, white, true, 1650);
      video.chapters.forEach((_, i) =>
        rect(x + i * 118, 688, 100, 7, 3, i === scene.chapter - 1 ? gold : '#ffffff55'),
      );
      return;
    }
    label(closing ? 'KẾT THÚC HƯỚNG DẪN' : 'HƯỚNG DẪN SỬ DỤNG', x, 283, 31, mint, true);
    label(closing ? 'Cảm ơn bạn đã theo dõi' : video.name, x, 394, 86, white, true, 1650);
    if (!closing) {
      video.chapters.forEach((name, i) => {
        const col = i < Math.ceil(video.chapters.length / 2) ? 0 : 1;
        const left = x + col * 840,
          top = 510 + (i - col * Math.ceil(video.chapters.length / 2)) * 86;
        const seconds = Math.floor((markers[i]?.start ?? 0) / fps);
        const stamp = number(Math.floor(seconds / 60)) + ':' + number(seconds % 60);
        label(stamp, left, top, 31, gold, true);
        label(name, left + 124, top, 37, white, false, 690);
      });
    } else {
      label(video.name, x, 510, 48, gold);
    }
    subtitle(cue.text, 130, 842, 1620);
  }
  function pointer(x, y, k) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (const [px, py] of [
      [4, 32],
      [11, 24],
      [19, 38],
      [26, 34],
      [18, 21],
      [30, 20],
      [0, 0],
    ])
      ctx.lineTo(px, py);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'white';
    ctx.stroke();
    ctx.fillStyle = '#10283b';
    ctx.fill();
    ctx.restore();
  }
  function demo(scene, img, cue, entry, click) {
    gradient(0, 0, 1920, 1080, '#103d42', '#061f29');
    const mobile = video.mobile;
    const screenWidth = mobile ? 390 : 1440;
    const screenHeight = mobile ? 844 : 900;
    const x = mobile ? 734 : 1376;
    const n = scene.chapter;
    const title = video.chapters[n - 1];
    brand(x - 8, 52);
    if (mobile) {
      ctx.textAlign = 'right';
      label(video.name, 1794, 106, 32, mint);
      ctx.textAlign = 'left';
    } else {
      label(video.name, x, 195, 33, mint, false, 492);
    }
    label(
      'CHƯƠNG ' + number(n) + '   /   ' + number(video.chapters.length),
      x,
      mobile ? 209 : 298,
      29,
      gold,
      true,
    );
    if (mobile) label(title, x, 290, 59, white, true, 1060);
    else {
      const lines = [''];
      ctx.font = '45px Strong';
      for (const word of title.split(' ')) {
        const next = (lines.at(-1) + ' ' + word).trim();
        if (ctx.measureText(next).width > 494) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      lines.forEach((line, i) => label(line, x, 373 + i * 57, 45, white, true, 494));
    }
    const b = scene.box ?? { x: 20, y: 110, width: 350, height: 110 };
    // A long table row or input usually starts with its identifying value.
    const wide = !mobile && b.width > 400;
    const anchorX = clamp(b.x + (wide ? 127 : b.width / 2), 0, screenWidth),
      anchorY = clamp(b.y + b.height / 2, 0, screenHeight);
    const panelWidth = mobile ? 1060 : 496,
      panelHeight = mobile ? 410 : 314;
    const zoomW = mobile
      ? clamp(Math.max(b.width + 46, 284) + 40 * (1 - entry), 284, 390)
      : clamp((wide ? 300 : Math.max(b.width + 34, 210)) + 45 * (1 - entry), 210, 440);
    const zoomH = (zoomW * panelHeight) / panelWidth;
    const left = clamp(anchorX - zoomW / 2, 0, screenWidth - zoomW),
      top = clamp(anchorY - zoomH / 2, 0, screenHeight - zoomH);
    function panel(dx, dy, w, h, sx, sy, sw, sh, full) {
      const ratio = w / sw;
      rect(dx - 7, dy - 7, w + 14, h + 14, full ? 31 : 24, '#ffffff36', 2);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(dx, dy, w, h, full ? 25 : 18);
      ctx.clip();
      ctx.drawImage(
        img,
        (sx * img.width) / screenWidth,
        (sy * img.height) / screenHeight,
        (sw * img.width) / screenWidth,
        (sh * img.height) / screenHeight,
        dx,
        dy,
        w,
        h,
      );
      if (scene.box && click < 1) {
        const px = dx + (b.x - sx) * ratio,
          py = dy + (b.y - sy) * ratio;
        const bw = b.width * ratio,
          bh = b.height * ratio;
        if (bh < h * 0.96 && (wide || bw < w * 1.04)) {
          rect(px - 4, py - 4, bw + 8, bh + 8, 10, '#ffc83313');
          rect(px - 4, py - 4, bw + 8, bh + 8, 10, '#d96a11', full ? 3 : 5);
        }
        if (scene.action) {
          const cx =
            dx + (anchorX - sx + Math.min(64, b.width * 0.3)) * ratio + (1 - entry) * (full ? 42 : 74);
          const cy =
            dy + (anchorY - sy + Math.min(10, b.height * 0.27)) * ratio + (1 - entry) * (full ? 44 : 75);
          ctx.beginPath();
          ctx.arc(cx, cy, (full ? 15 : 26) * (1 + click), 0, Math.PI * 2);
          ctx.fillStyle = '#ffb42755';
          ctx.fill();
          ctx.strokeStyle = '#f09016';
          ctx.lineWidth = 3;
          ctx.stroke();
          pointer(cx, cy, full ? 0.88 : 1.2);
        }
      }
      ctx.restore();
    }
    if (mobile) panel(151, 49, 454, 982.5, 0, 0, screenWidth, screenHeight, true);
    else panel(42, 42, 1280, 800, 0, 0, screenWidth, screenHeight, true);
    panel(x, mobile ? 357 : 528, panelWidth, panelHeight, left, top, zoomW, zoomH, false);
    subtitle(cue.text, mobile ? x : 54, mobile ? 827 : 873, mobile ? 1030 : 1770);
    const span = (mobile ? 1060 : 1820) / video.chapters.length;
    video.chapters.forEach((_, i) =>
      rect((mobile ? x : 54) + i * span, 1022, span - 10, 5, 2, i < n ? mint : '#ffffff33'),
    );
  }
  let previous = '',
    encoded,
    lastFile,
    lastImage;
  return async function draw(scene, frame) {
    const offset = frame - scene.start;
    const cue = scene.cues.find((c) => c.end + 2 >= frame) ?? scene.cues.at(-1);
    const entry = ease(offset / 14);
    const click = scene.action ? clamp((frame - scene.click) / 9, 0, 1) : 0;
    let file = scene.before;
    if (scene.action && frame >= scene.click) {
      const elapsed = ((frame - scene.click) * 1000) / fps;
      file = scene.motion.filter((f) => f.ms <= elapsed).at(-1)?.file ?? file;
      if (frame >= scene.end - 9 || elapsed > (scene.motion.at(-1)?.ms || 0)) file = scene.after;
    }
    const key = [scene.start, cue.start, entry, click, file].join('/');
    if (key !== previous) {
      if (scene.kind === 'demo') {
        if (lastFile !== file) {
          lastImage = await loadImage(join(folder, file));
          lastFile = file;
        }
        demo(scene, lastImage, cue, entry, click);
      } else titleCard(scene, cue, entry);
      encoded = canvas.toBuffer('image/jpeg', 95);
      previous = key;
    }
    return encoded;
  };
}
