import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

function luminance(rgb) {
  const [red, green, blue] = rgb.match(/\d+/g).map((channel) => {
    const value = Number(channel) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

test("Compact statuses have distinct, readable colors across lists and requests", async () => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import { Badge } from "./src/compact/ui";
        import { statusPalette } from "./src/compact/status-colors";
        import "./src/compact/compact.css";
        import "./src/compact/requests.css";
        const values = [...Object.keys(statusPalette), "CUSTOM_A", "CUSTOM_B"];
        createRoot(document.body).render(<>
          {values.map(value => <div key={value} data-value={value}>
            <Badge value={value} />
            <span className="request-workspace">
              <Badge className="request-status" value={value} text="Nhãn theo nghiệp vụ" />
            </span>
          </div>)}
        </>);
      `,
    },
    bundle: true,
    write: false,
    outfile: "test.js",
    external: ["/*.jpeg"],
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" },
  });
  const executablePath = [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ].find(existsSync);
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage();
    await page.route("https://status.test/", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><body></body>",
      }),
    );
    await page.goto("https://status.test/");
    for (const file of bundle.outputFiles) {
      if (file.path.endsWith(".css"))
        await page.addStyleTag({ content: file.text });
      else await page.addScriptTag({ content: file.text });
    }
    await page.locator('[data-value="PENDING_INSPECTION"]').waitFor();
    const rows = await page.locator("[data-value]").evaluateAll((nodes) =>
      nodes.map((node) => ({
        value: node.dataset.value,
        colors: [...node.querySelectorAll(".badge")].map((badge) => {
          const { color, backgroundColor } = getComputedStyle(badge);
          return [color, backgroundColor];
        }),
      })),
    );
    const backgrounds = new Map();
    for (const { value, colors } of rows) {
      assert.deepEqual(colors[0], colors[1], value);
      const [text, background] = colors[0];
      assert.ok(
        !backgrounds.has(background),
        `${value} and ${backgrounds.get(background)} share ${background}`,
      );
      backgrounds.set(background, value);
      const [dark, light] = [text, background]
        .map(luminance)
        .sort((a, b) => a - b);
      assert.ok((light + 0.05) / (dark + 0.05) >= 4.5, value);
    }
  } finally {
    await browser.close();
  }
});
