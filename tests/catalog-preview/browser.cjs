// Optional isolated browser checks. Start serve.cjs first.
const { chromium } = require("playwright-core");
async function main() {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.BROWSER_PATH
      ? { executablePath: process.env.BROWSER_PATH }
      : { channel: "msedge" }),
  });
  try {
    const p = await browser.newPage({
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    const assert = require("node:assert/strict");
    const check = async () => {
      assert.deepEqual(errors, []);
      assert.equal(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [
              ...document.querySelectorAll(
                "dialog[open],main,.paper,button:not(.lineItem)",
              ),
            ].every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
        true,
        await p.title(),
      );
    };
    const by = (a) => p.locator('[data-act="' + a + '"]').first();
    const click = (a) => by(a).click();
    const text = (sel) => p.locator(sel).first().innerText();
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    p.on("request", (req) => {
      if (!req.url().startsWith("http://127.0.0.1:4178/"))
        errors.push(req.url());
    });
    p.setDefaultTimeout(4200);
    await p.goto("http://127.0.0.1:4178/");
    await p.evaluate(() => document.fonts.ready);
    assert.equal(
      await p.evaluate(
        () =>
          Array.from(document.fonts).filter((f) => f.status === "loaded")
            .length,
      ),
      2,
    );
    assert.equal(
      await p
        .locator(".entry .code")
        .filter({ hasText: /^AHON$/ })
        .count(),
      2,
    );
    assert.equal(
      await p.locator("#future option").filter({ hasText: "AHON" }).count(),
      1,
    );
    await p.locator(".flag").first().hover();
    await p.locator(".hint .link").first().hover();
    await p.locator(".hint .link").first().click();
    assert.match(await text("#sheet"), /Review faculty/);
    await p.keyboard.press("Escape");
    await p.locator(".flag").first().focus();
    await p.keyboard.press("Tab");
    await p.keyboard.press("Enter");
    await click("central:1");
    assert.match(await text(".attempt"), /Archived/);
    await click("past:0");
    await p.selectOption("#pastForm select", "f1");
    await p.locator("#pastForm .primary-btn").click();
    assert.doesNotMatch(await text(".attempt"), /Archived/);
    await click("notices");
    await p.locator('#notifications [data-act="review:0"]').click();
    await click("mine:0");
    await click("new");
    await p.fill("[name=key]", "AHON");
    assert.ok(await p.isDisabled("#addForm .primary-btn"));
    await p.fill("[name=key]", "ZZZ");
    await p.fill("[name=name]", "Zara Demo");
    await p.fill("[name=email]", "AHON@EXAMPLE.ORG");
    assert.ok(await p.isDisabled("#addForm .primary-btn"));
    await p.fill("[name=email]", "zara@example.org");
    await p.locator("#addForm .primary-btn").click();
    assert.match(await text("#rows"), /Zara Demo/);
    await click("manage:4");
    await click("confirm:4");
    await click("archive:4");
    await p.selectOption("#source", { label: "Archived" });
    assert.match(await text("#rows"), /ZZZ/);
    await click("admin");
    await p.fill("#initial", "AHON");
    await click("approve");
    assert.match(await text("#problem"), /already in use/);
    await p.fill("#search", "Samira");
    await p.fill("#initial", "SAM");
    await click("approve");
    assert.equal(await p.inputValue("#search"), "Samira");
    assert.equal(await p.evaluate(() => document.activeElement.id), "search");
    await p.fill("#search", "");
    await click("approve");
    await click("reject");
    await click("defer");
    await click("log");
    assert.equal(await p.locator("details").count(), 4);
    await click("student");
    await click("sync");
    await p.fill("#search", "SAM");
    assert.match(await text("#rows"), /Samira/);
    assert.match(await text(".attempt"), /3 credits/);
    await click("backup");
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      click("download"),
    ]);
    await p.setInputFiles("#file", {
      name: "bad.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await p.waitForSelector("#problem:not(:empty)");
    await p.setInputFiles("#file", await dl.path());
    await p.click("#restore");
    await check();

    // Restart the synthetic fixture: the previous flow archived the AHON match.
    await p.reload();
    for (const theme of ["light", "dark"]) {
      if (theme === "dark") await click("theme");
      for (const width of [320, 375, 412, 640, 768, 900, 1024, 1366]) {
        await p.setViewportSize({ width, height: 850 });
        for (const action of [
          "student",
          "kind:faculty",
          "kind:course",
          "kind:department",
          "admin",
          "backup",
        ]) {
          await click(action);
          await check();
          if (action === "kind:faculty") {
            await p.locator(".flag").first().click();
            await p.locator(".hint .link").first().click();
            await check();
            await p.keyboard.press("Escape");
          }
        }
      }
    }
    await p.emulateMedia({ reducedMotion: "reduce" });
    await click("student");
    await click("notices");
    assert.equal(
      await p.evaluate(
        () =>
          document.getAnimations().filter((a) => a.playState === "running")
            .length,
      ),
      0,
    );
    await check();
    console.log("Catalog preview browser checks passed.");
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
