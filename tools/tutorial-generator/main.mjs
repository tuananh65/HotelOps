import { join } from 'node:path';
import { catalog } from './catalog.mjs';
import { root, work, read } from './paths.mjs';

const [command = 'list', ...selected] = process.argv.slice(2);
if (command === 'list') {
  for (const [id, video] of Object.entries(catalog))
    console.log(
      id,
      video.name,
      '·',
      video.chapters.length,
      'chương ·',
      video.flow ? 'có kịch bản' : 'trong kế hoạch',
    );
} else {
  if (!['record', 'render', 'verify', 'make'].includes(command) || !selected.length)
    throw Error('node main.mjs list | record | render | verify | make F [mã video ...]');
  const ids = selected.flatMap((value) => value.toUpperCase().split(','));
  if (ids.some((id) => !catalog[id]?.flow))
    throw Error('Kiểm tra mã và trạng thái kịch bản với npm run list');
  for (const id of new Set(ids)) {
    const video = catalog[id];
    if (['record', 'make'].includes(command)) {
      const { capture } = await import('./capture.mjs');
      const runtime = join(root, 'demo', '.runtime');
      const owner = read(join(runtime, 'owner.json'));
      const settings = read(join(work, 'session.json'));
      if (!/^[a-f0-9]{32}$/.test(owner.run) || settings.root !== join(runtime, owner.run))
        throw Error('Cần phiên demo cục bộ do demo/start.ps1 tạo.');
      await capture(id, video, settings);
    }
    if (['render', 'make'].includes(command)) {
      const { render } = await import('./render.mjs');
      await render(id, video);
    }
    if (command === 'verify') {
      const { verify } = await import('./verify.mjs');
      await verify(id, video);
    }
  }
}
