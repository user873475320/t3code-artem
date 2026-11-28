/// <reference lib="dom" />
import { expect } from "e2e";

import { test, WEB } from "./t3.ts";

test(
  "The worldline artwork follows motion preferences and keeps sidebar search usable",
  WEB,
  async ({ app, browser, screen, t3 }) => {
    await browser.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
    const thread = await t3.thread({
      project: await t3.project("lab"),
      title: "Review notebook",
      messages: ["Check the notebook"],
    });
    await t3.open(thread);
    const header = browser.locator("[data-aa-worldline]");
    await expect(header).toBeVisible();
    const portraitWidth = await browser.evaluate(async () => {
      const image = document.querySelector<HTMLImageElement>(".aa-worldline-portrait");
      await image?.decode();
      return image?.naturalWidth ?? 0;
    });
    expect(portraitWidth).toBeGreaterThan(0);
    const digits = () =>
      browser.evaluate(() =>
        Array.from(document.querySelectorAll(".aa-worldline-wire"))
          .filter((wire) => getComputedStyle(wire).opacity === "1")
          .map((wire) => wire.textContent)
          .join(""),
      );
    await expect.poll(digits).toBe("1048596");
    await app.screenshot("steins-gate-dark");
    await header.hover();
    await expect.poll(digits).toBe("0571024");
    await app.screenshot("steins-gate-alpha");

    await browser.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await expect.poll(digits).toBe("1048596");
    await app.screenshot("steins-gate-light");
    const search = screen.getByRole("combobox", "Search threads");
    await search.fill("notebook");
    await expect(screen.getByRole("listbox", "Thread search results")).toContainText(
      "Review notebook",
    );
    await browser.setViewport({ width: 1024, height: 400 });
    await expect(browser.locator(".aa-worldline-instrument")).toBeHidden();
    await expect(search).toBeVisible();
  },
);
