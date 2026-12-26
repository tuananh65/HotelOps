import { build } from "esbuild";

// A data URL has no node_modules lookup path. Resolve package imports here so
// the bundle and the test renderer use the same React instance.
const resolvePackages = {
  name: "test-package-urls",
  setup(builder) {
    builder.onResolve({ filter: /^[\w@]/ }, ({ path, kind }) => {
      if (kind === "entry-point") return;
      return { path: import.meta.resolve(path), external: true };
    });
  },
};

export async function importTestModule(
  entryPoint,
  { plugins = [], ...options } = {},
) {
  const { outputFiles } = await build({
    entryPoints: [entryPoint],
    bundle: true,
    platform: "node",
    format: "esm",
    ...options,
    plugins: [...plugins, resolvePackages],
    outfile: "module.mjs",
    write: false,
  });
  const script = outputFiles.find((file) => file.path.endsWith(".mjs"));
  const source = Buffer.from(script.contents).toString("base64");
  return import(`data:text/javascript;base64,${source}`);
}
