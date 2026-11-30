import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";
test("asset tree preserves configured empty floors and rooms and filters only on demand", async () => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `import React from 'react';import {createRoot} from 'react-dom/client';import AssetTree from './src/compact/asset-tree';const rows=[{assetId:1,name:'Điều hòa',floorId:1,floorName:'Tầng 1',roomId:10,roomCode:'101',isActive:true,conditionCode:'GOOD'}];createRoot(document.getElementById('root')).render(<AssetTree rows={rows} allRows={rows} locations={[{locationId:1,kind:'FLOOR',name:'Tầng 1'},{locationId:2,kind:'FLOOR',name:'Tầng 2'},{locationId:3,kind:'FLOOR',name:'Tầng 3'}]} rooms={[{roomId:10,locationId:1,code:'101'},{roomId:20,locationId:2,code:'201'}]} filtered={location.hash==='#filtered'} branchName='Chi nhánh' select={()=>{}}/>);`,
    },
    bundle: true,
    write: false,
    outfile: "test.js",
    format: "iife",
    jsx: "automatic",
  });
  const browser = await chromium.launch({
    executablePath:
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.route("https://asset.test/**", (r) =>
      r.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }),
    );
    const script = bundle.outputFiles.find((f) => f.path.endsWith(".js")).text;
    await page.goto("https://asset.test");
    await page.addScriptTag({ content: script });
    await expect(page.getByText("Tầng 2", { exact: true })).toBeVisible();
    await page.getByText("Tầng 2", { exact: true }).click();
    await page.getByText("Phòng 201", { exact: true }).click();
    await expect(
      page.getByText("Chưa có tài sản được ghi nhận trong phòng.", {
        exact: true,
      }),
    ).toBeVisible();
    await page.getByText("Tầng 3", { exact: true }).click();
    await expect(
      page.getByText("Chưa có phòng hoặc tài sản.", { exact: true }),
    ).toBeVisible();
    await page.goto("https://asset.test/#filtered");
    await page.reload();
    await page.addScriptTag({ content: script });
    assert.equal(await page.getByText("Tầng 2", { exact: true }).count(), 0);
    await expect(page.getByText("Tầng 1", { exact: true })).toBeVisible();
  } finally {
    await browser.close();
  }
});
