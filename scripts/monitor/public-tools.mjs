import assert from "node:assert/strict";
import { chromium } from "playwright";

const JSON_INPUT = '{"toolio":true,"count":3}';
const JSON_OUTPUT = '{\n  "toolio": true,\n  "count": 3\n}';
const CSV_INPUT = "name,team\nToolio,QA\n\n";
const CSV_OUTPUT = "name,team\nToolio,QA";

async function checkTool(browser, site, backend, path, run) {
  // Each check gets a fresh context with no account or local tool state.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    if (backend) await context.route((url) => url.origin === backend.origin, (route) => route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const target = new URL(path, site);
    const response = await page.goto(target.href, { waitUntil: "domcontentloaded", timeout: 25_000 });
    assert.equal(response?.status(), 200, path + " failed to load");
    assert.equal(page.url(), target.href, path + " redirected unexpectedly");
    await run(page);
    assert.ok(!(await context.cookies(site.origin)).some(({ name }) => name.startsWith("sb-")),
      path + " unexpectedly acquired a Supabase session");
  } finally {
    await context.close();
  }
}

export async function checkPublicTools(site, backend, launchOptions = {}, report = console.log) {
  const browser = await chromium.launch(launchOptions);
  try {
    await checkTool(browser, site, backend, "/tools/developer/json-formatter", async (page) => {
      // A cold page can render the buttons before React handles their events.
      const minify = page.getByRole("radio", { name: "Minify", exact: true });
      const minified = page.getByRole("region", { name: "Minified", exact: true }).locator("pre");
      for (let attempt = 0; attempt < 3; attempt++) {
        await minify.click();
        try {
          await minified.waitFor({ timeout: 4_000 });
          break;
        } catch (error) {
          if (error.name !== "TimeoutError" || attempt === 2) throw error;
        }
      }
      await page.getByRole("radio", { name: "Format", exact: true }).click();
      const result = page.getByRole("region", { name: "Formatted", exact: true }).locator("pre");
      await result.waitFor();
      await page.getByRole("textbox", { name: "JSON input" }).fill(JSON_INPUT);
      await result.filter({ hasText: /"toolio": true/ }).waitFor();
      assert.equal(await result.textContent(), JSON_OUTPUT, "JSON Formatter output differs");
    });
    report("Guest JSON Formatter produced the expected formatted output.");

    await checkTool(browser, site, backend, "/tools/data/csv-cleaner", async (page) => {
      const result = page.getByRole("region", { name: "Cleaned CSV", exact: true }).locator("pre");
      await result.waitFor();
      await page.getByRole("textbox", { name: "CSV input" }).fill(CSV_INPUT);
      await result.filter({ hasText: /Toolio,QA/ }).waitFor();
      assert.equal((await result.textContent()).replace(/\r?\n$/, ""), CSV_OUTPUT, "CSV Cleaner output differs");
    });
    report("Guest CSV Cleaner produced the expected cleaned output.");
  } finally {
    await browser.close();
  }
}
