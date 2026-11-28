import { expect } from "e2e";
import * as Effect from "effect/Effect";

import { SECOND_HOME, startSecondServer } from "./second-server.ts";
import { makeState, rpcClient, runPromise, test, WEB } from "./t3.ts";

test(
  "Sidebar rows and search show the machine that owns each chat",
  WEB,
  async ({ t3, app, browser, screen }) => {
    const local = await t3.thread({
      project: await t3.project("shared-project"),
      title: "Review laptop changes",
      messages: ["Local work"],
    });
    const server = startSecondServer(app.baseUrl ?? "");
    try {
      const { host, token } = await server.ready;
      await runPromise(
        Effect.gen(function* () {
          const remote = yield* rpcClient(SECOND_HOME, host);
          yield* remote["server.updateSettings"]({ patch: { environmentIcon: "desktop" } });
        }).pipe(Effect.scoped),
      );
      const pc = makeState(SECOND_HOME).state;
      const remote = await pc.thread({
        project: await pc.project("shared-project"),
        title: "Review desktop changes",
        messages: ["Remote work"],
      });
      await t3.open("/settings/connections");
      await screen.getByRole("button", "Add environment").tap();
      const dialog = screen.getByRole("dialog");
      await dialog.getByPlaceholder("backend.example.com").fill(host);
      await dialog.getByPlaceholder("PAIRCODE").fill(token);
      await dialog.getByRole("button", "Add environment").tap();
      await expect(screen.getByRole("heading", "Backend added")).toBeVisible();
      await t3.open(local);

      const laptop = browser.locator(
        `[data-sidebar-row$="${local.threadId}"] svg.lucide-laptop[role="img"]`,
      );
      const desktop = browser.locator(
        `[data-sidebar-row$="${remote.threadId}"] svg.lucide-monitor[role="img"]`,
      );
      await expect(laptop).toBeVisible();
      await expect(desktop).toBeVisible();
      await screen.getByRole("button", "Мои разделы", { exact: true }).tap();
      await expect(laptop).toBeVisible();
      await expect(desktop).toBeVisible();
      await expect(
        browser.locator("[data-sidebar-row]").getByText(/^(now|\d+[smhdwy])$/),
      ).toHaveCount(0);
      await app.screenshot("laptop-and-desktop-threads");
      await desktop.hover();
      await expect(
        browser.locator('[data-slot="tooltip-popup"] [role="group"][aria-label="Workspace"]'),
      ).toContainText("Scenario");
      await expect(desktop).toBeVisible();

      await screen.getByRole("combobox", "Search threads").fill("Review");
      const results = screen.getByRole("listbox", "Thread search results");
      await expect(
        results.getByRole("option", /Review laptop changes/).getByRole("img", "Scenario"),
      ).toHaveAttribute("class", /lucide-laptop/);
      await expect(
        results.getByRole("option", /Review desktop changes/).getByRole("img", "Scenario"),
      ).toHaveAttribute("class", /lucide-monitor/);
    } finally {
      await server.stop();
    }
  },
);
