import { test, before, after } from "node:test";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

let browser, script;
before(async () => {
  const bundle = await build({
    write: false,
    bundle: true,
    jsx: "automatic",
    loader: { ".css": "empty" },
    stdin: {
      resolveDir: fileURLToPath(new URL("..", import.meta.url)),
      loader: "tsx",
      contents: `import { createRoot } from "react-dom/client";
        import { Auth } from "./src/compact/auth";
        import CrossBranchStock from "./src/compact/cross-branch-stock";
        import InventoryDocumentForm from "./src/compact/inventory-document-form";
        createRoot(document.getElementById("root")).render(
          <Auth>{window.props
            ? <InventoryDocumentForm {...window.props} />
            : <CrossBranchStock branch={1} />}</Auth>
        );`,
    },
  });
  script = bundle.outputFiles[0].text;
  const executablePath =
    process.env.COMPACT_BROWSER ||
    [
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    ].find(existsSync);
  browser = await chromium.launch({ headless: true, executablePath });
});
after(async () => browser?.close());

async function open(t, respond, props = null) {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route("https://transfer.test/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: '<div id="root"></div>',
      });
    if (url.pathname === "/api/v2/auth/me")
      return route.fulfill({
        json: { branches: [{ branchId: 1 }, { branchId: 2 }] },
      });
    return respond(route, url);
  });
  await page.goto("https://transfer.test/");
  await page.evaluate((value) => {
    sessionStorage.setItem("hotelops.compact.session", "test");
    window.props = value;
  }, props);
  await page.addScriptTag({ content: script });
  return page;
}

test("cross-branch stock matches Vietnamese names and codes with or without accents", async (t) => {
  const catalog = {
    warehouses: [{ branchId: 2, warehouseId: 20, name: "Kho B" }],
    items: [
      { itemId: 5, name: "Đèn ngủ", code: "VT-Đ01" },
      { itemId: 6, name: "Khăn tắm", code: "VT-K02" },
    ],
    balances: [5, 6].map((itemId) => ({
      itemId,
      warehouseId: 20,
      baseQty: 10,
      availableBaseQty: 10,
    })),
    units: [],
  };
  const page = await open(t, (route) => route.fulfill({ json: catalog }));
  const search = page.getByLabel("Tìm vật tư");
  const names = page.locator('td[data-label="Vật tư"]');
  for (const [term, name] of [
    [" DEN NGU ", "Đèn ngủ"],
    ["khan tam", "Khăn tắm"],
    ["vt-d01", "Đèn ngủ"],
    ["Khăn", "Khăn tắm"],
    ["đèn", "Đèn ngủ"],
  ]) {
    await search.fill(term);
    await expect(names).toHaveText([name]);
  }
  await search.fill("v");
  await expect(names).toHaveCount(0);
});

const receipt = {
  form: { type: "derive", target: "TRANSFER_RECEIPT" },
  kind: "TRANSFER",
  doc: {
    documentId: 30,
    kind: "TRANSFER",
    branchId: 1,
    sourceWarehouseId: 10,
    destinationBranchId: 2,
    destinationWarehouseId: 20,
  },
  context: {
    lines: [
      {
        lineId: 7,
        name: "Đèn ngủ",
        unit: "hộp",
        balance: 45,
        remaining: { TRANSFER_RECEIPT: 1 },
      },
    ],
  },
  lines: [{ lineId: 7, itemId: 5, conversionFactor: 2 }],
  options: { items: [], references: [], warehouses: [{ warehouseId: 10 }] },
};

test("linked receipt adds the entered quantity in base units to destination stock", async (t) => {
  const source = { warehouseId: 10, itemId: 5, baseQty: 45 };
  const destination = {
    warehouseId: 20,
    itemId: 5,
    baseQty: 80,
    availableQty: 56,
  };
  const page = await open(
    t,
    (route, url) => {
      const receiving = url.searchParams.get("branchId") === "2";
      return route.fulfill({
        json: receiving ? [source, destination] : [source],
      });
    },
    receipt,
  );
  const preview = page.locator("small");
  await expect(preview).toContainText("Tồn cơ sở: 80 → 82");
  await page.getByRole("spinbutton").fill("0.5");
  await expect(preview).toContainText("Tồn cơ sở: 80 → 81");

  const refresh = Promise.withResolvers();
  await page.route("**/insights/stock?*", async (route) => {
    await refresh.promise;
    await route.fulfill({ status: 403, json: { title: "PERMISSION_DENIED" } });
  });
  await page.evaluate(() =>
    window.dispatchEvent(new Event("compact:notification-change")),
  );
  try {
    await expect(preview).toContainText("Đang tải tồn kho nhận");
    await expect(preview).not.toContainText("→");
  } finally {
    refresh.resolve();
  }
  await expect(preview).toContainText("Chưa có dữ liệu tồn kho nhận");
  await expect(preview).not.toContainText("→");
});

test("receipt preview totals all lines of the same material in base units", async (t) => {
  const props = structuredClone(receipt);
  props.context.lines.push({
    ...props.context.lines[0], lineId: 8, unit: "cái", remaining: { TRANSFER_RECEIPT: 3 },
  });
  props.lines.push({ lineId: 8, itemId: 5, conversionFactor: 1 });
  const page = await open(t, route => route.fulfill({
    json: [{ warehouseId: 20, itemId: 5, baseQty: 80 }],
  }), props);
  const preview = page.locator("small");
  await expect(preview).toContainText(["80 → 85", "80 → 85"]);
  await page.getByRole("spinbutton").first().fill("0");
  await expect(preview).toContainText(["80 → 83", "80 → 83"]);
});

test("missing destination data never substitutes the source or a fabricated zero", async (t) => {
  for (const destinationWarehouseId of [20, null]) {
    const page = await open(
      t,
      (route) =>
        route.fulfill({
          json: [{ warehouseId: 10, itemId: 5, baseQty: 45 }],
        }),
      { ...receipt, doc: { ...receipt.doc, destinationWarehouseId } },
    );
    await expect(page.locator("small")).toContainText(
      "Chưa có dữ liệu tồn kho nhận",
    );
    await expect(page.locator("small")).not.toContainText("→");
  }
});

test("same-branch receipts show a confirmed zero at the receiving warehouse", async (t) => {
  const page = await open(
    t,
    (route, url) =>
      route.fulfill({
        json:
          url.searchParams.get("branchId") === "1"
            ? [{ warehouseId: 20, itemId: 5, baseQty: 0 }]
            : [],
      }),
    { ...receipt, doc: { ...receipt.doc, destinationBranchId: null } },
  );
  await expect(page.locator("small")).toContainText("Tồn cơ sở: 0 → 2");
});
