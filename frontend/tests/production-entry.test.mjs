import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

test("production entry mounts Compact and excludes retained standalone hosts", async () => {
  const output = await build({
    entryPoints: ["src/main.tsx"],
    bundle: true,
    write: false,
    metafile: true,
    outdir: ".test-output/production-graph",
    loader: { ".css": "empty" },
    external: ["/login-background.jpeg"],
    jsx: "automatic",
    define: { "import.meta.env": "{}", "process.env.NODE_ENV": '"production"' },
  });
  const paths = Object.keys(output.metafile.inputs).map((path) =>
    path.replaceAll("\\", "/"),
  );
  assert.ok(paths.includes("src/compact/app.tsx"));
  assert.ok(
    !paths.some((path) =>
      /StandaloneAuthRouteHost|legacy-app-entry|src\/services\.ts/.test(path),
    ),
  );
});
