import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
const result = await build({
  entryPoints: ["src/hotel/operations.ts"],
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
});
const { mutationFor, fields } = await import(
  "data:text/javascript;base64," +
    Buffer.from(result.outputFiles[0].text).toString("base64")
);
test("translated screens retain internal mutation keys and field definitions", () => {
  for (const [screen, noun] of Object.entries({
    floors: "Floor",
    areas: "Area",
    roomTypes: "Type",
    rooms: "Room",
    departments: "Department",
  })) {
    for (const [action, prefix] of [
      ["create", "create"],
      ["edit", "update"],
    ]) {
      const kind = mutationFor(screen, action);
      assert.equal(kind, prefix + noun);
      assert.ok(fields[kind]?.length > 0);
    }
  }
  assert.equal(mutationFor("structure", "create"), null);
  assert.equal(mutationFor("rooms", "browse"), null);
  assert.equal(mutationFor("roomTypes", "deactivate"), "deactivateType");
});
