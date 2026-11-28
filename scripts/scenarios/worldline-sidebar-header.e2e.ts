/// <reference lib="dom" />
import { expect } from "e2e";

import { test, WEB } from "./t3.ts";

test(
  "The sidebar portrait stays free of captions and respects reduced motion",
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
    const artwork = browser.locator(".aa-worldline-art");
    await expect(artwork).toBeVisible();
    await expect(artwork).toHaveText("");
    const portrait = await browser.evaluate(async () => {
      const image = document.querySelector<HTMLImageElement>(".aa-worldline-portrait");
      if (!image) throw new Error("Sidebar portrait is missing");
      await image.decode();
      return { width: image.naturalWidth, rendering: getComputedStyle(image).imageRendering };
    });
    expect(portrait.width).toBeGreaterThan(0);
    expect(portrait.rendering).toBe("pixelated");
    const portraitIsZoomed = () =>
      browser.evaluate(() => {
        const portrait = document.querySelector(".aa-worldline-portrait");
        return portrait !== null && getComputedStyle(portrait).transform !== "none";
      });
    await app.screenshot("steins-gate-dark");
    await header.hover();
    await expect.poll(portraitIsZoomed).toBe(true);
    await expect(artwork).toHaveText("");

    await browser.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await expect.poll(portraitIsZoomed).toBe(false);
    await app.screenshot("steins-gate-light");
    const search = screen.getByRole("combobox", "Search threads");
    await search.fill("notebook");
    await expect(screen.getByRole("listbox", "Thread search results")).toContainText(
      "Review notebook",
    );
    await browser.setViewport({ width: 1024, height: 400 });
    await expect(search).toBeVisible();
  },
);
