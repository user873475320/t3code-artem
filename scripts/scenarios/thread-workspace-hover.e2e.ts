import { expect } from "e2e";

import { run } from "./shell.ts";
import { runPromise, test, WEB } from "./t3.ts";

test(
  "A chat and a different sidebar row each show their own checkout and live branch",
  WEB,
  async ({ t3, app, browser, screen }) => {
    await browser.setViewport({ width: 1600, height: 950 });
    const first = await t3.project("teaching-platform");
    const other = await t3.project("lesson-editor");
    const selected = await t3.thread({
      project: first,
      title: "Prepare lessons",
      messages: ["First"],
    });
    const hovered = await t3.thread({
      project: other,
      title: "Review editor",
      messages: ["Second"],
    });
    await runPromise(run("git", ["switch", "-c", "lesson/review"], { cwd: other }));
    await t3.open(selected);

    const panel = browser.locator('[data-thread-details-panel="inline"]');
    await expect(panel).toContainText(first);
    await expect(panel).toContainText("main");
    await browser.locator(`[data-sidebar-row$="${hovered.threadId}"]`).hover();
    const tooltip = browser.locator(
      '[data-slot="tooltip-popup"]:has([role="group"][aria-label="Workspace"])',
    );
    await expect(tooltip).toContainText(other);
    await expect(tooltip).toContainText("lesson/review");
    await expect(panel).toContainText(first);
    await screen.getByRole("button", "Мои разделы", { exact: true }).tap();
    await screen.getByRole("button", "Без раздела: 2", { exact: true }).waitFor();
    await browser.locator(`[data-sidebar-row$="${hovered.threadId}"]`).hover();
    await expect(tooltip).toContainText("lesson/review");

    await runPromise(run("git", ["switch", "-c", "lesson/publish"], { cwd: first }));
    await expect(panel).toContainText("lesson/publish");
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText(other);
    await app.screenshot("active-chat-and-hovered-checkout");
  },
);
