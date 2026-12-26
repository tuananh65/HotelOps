import { tmpdir } from "node:os";
import { join } from "node:path";

// Standalone visual checks always collect evidence, outside the checkout by default.
export function browserArtifactPath(...parts) {
  const root = process.env.COMPACT_UI_ARTIFACTS || join(tmpdir(), "hotelops-ui");
  return join(root, ...parts);
}

// Automated tests assert the UI directly and only capture screenshots on request.
export async function captureScreenshot(target, name, options = {}) {
  if (!process.env.COMPACT_UI_ARTIFACTS) return;
  await target.screenshot({ ...options, path: browserArtifactPath(name) });
}
