import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

// Windows PowerShell exposes the installed OneCore voices through WinRT.
// Only the fixed script is executable. Narration travels over UTF-8 stdin.
const speak = `
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$text = [Console]::In.ReadToEnd()
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$voices = [Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]::AllVoices
$voice = $voices | Where-Object {
    $_.Language -eq 'vi-VN' -and $_.DisplayName -eq 'Microsoft An'
} | Select-Object -First 1
if (-not $voice) { throw 'Install the Vietnamese speech voice (Microsoft An) in Windows Settings.' }

# Select AsTask<T>(IAsyncOperation<T>) to await the stream in PowerShell 5.1.
$streamType = [Windows.Media.SpeechSynthesis.SpeechSynthesisStream,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'
} | Select-Object -First 1

$synth = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::new()
try {
    $synth.Voice = $voice
    $pending = $synth.SynthesizeTextToStreamAsync($text)
    $stream = $asTask.MakeGenericMethod($streamType).Invoke($null, @($pending)).GetAwaiter().GetResult()
    $reader = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
    try { $reader.CopyTo([Console]::OpenStandardOutput()) }
    finally { $reader.Dispose() }
} finally {
    $synth.Dispose()
}
`;

function durationSeconds(wav) {
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Windows Speech returned invalid WAV audio.');
  }

  // WinRT includes an extended fmt chunk, so the header can exceed 44 bytes.
  let bytesPerSecond = 0;
  for (let offset = 12; offset + 8 <= wav.length;) {
    const chunk = wav.toString('ascii', offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    offset += 8;
    if (offset + size > wav.length) break;
    if (chunk === 'fmt ' && size >= 16) bytesPerSecond = wav.readUInt32LE(offset + 8);
    if (chunk === 'data' && bytesPerSecond && size) return size / bytesPerSecond;
    offset += size + (size % 2);
  }
  throw new Error('Windows Speech returned empty or incomplete WAV audio.');
}

export async function synthesize(text, absoluteWavOutputPath) {
  if (process.platform !== 'win32') throw new Error('Vietnamese narration requires Windows Speech.');
  if (!text?.trim()) throw new Error('Narration text is empty.');
  if (!isAbsolute(absoluteWavOutputPath)) throw new Error('Expected an absolute WAV path.');

  const task = run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', speak], {
    windowsHide: true,
    encoding: 'buffer',
    maxBuffer: 32 * 1024 * 1024,
    timeout: 120_000,
  });
  task.child.stdin.end(text.trim().normalize('NFC'), 'utf8');
  const { stdout } = await task.catch((error) => {
    const detail = error.stderr?.toString('utf8').trim() || error.code || error.message;
    throw new Error(
      `Không thể tạo giọng đọc tiếng Việt. Kiểm tra quyền truy cập Windows Speech và giọng Microsoft An.\n${detail}`,
    );
  });
  const seconds = durationSeconds(stdout);

  await mkdir(dirname(absoluteWavOutputPath), { recursive: true });
  const temporary = `${absoluteWavOutputPath}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, stdout);
    await rename(temporary, absoluteWavOutputPath);
  } finally {
    await rm(temporary, { force: true });
  }
  return seconds;
}
