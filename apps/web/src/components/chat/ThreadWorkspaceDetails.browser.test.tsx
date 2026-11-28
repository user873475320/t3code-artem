import { EnvironmentId } from "@t3tools/contracts";
import { AsyncResult, Atom } from "effect/reactivity";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { render } from "../../../test/render";
import { ThreadHoverCardTrigger } from "../ThreadHoverCard";
import { SharedTooltipProvider } from "../ui/shared-tooltip";
import { vcsEnvironment } from "../../state/vcs";
import { ThreadWorkspaceDetails } from "./ThreadWorkspaceDetails";

const mac = EnvironmentId.make("mac");
const pc = EnvironmentId.make("pc");
const offline = EnvironmentId.make("offline");
const macFolder = "/Users/artem/Documents/Работа и проекты/aa_infa";
const pcFolder = "Z:\\Codex\\work\\aa-infa-dev";
const worktree = "Z:\\Codex\\worktrees\\проверка уроков";
const project = { workspaceRoot: pcFolder };

vi.mock(import("../../state/environments"), async (original) => ({
  ...(await original()),
  useEnvironment: ((id: EnvironmentId) => ({
    label: id === mac ? "MacBook Pro" : "artemPC",
    connection: { phase: id === offline ? "offline" : "connected" },
    serverConfig: { scratchWorkspaceRoot: "/scratch" },
  })) as never,
  useEnvironmentMachines: () =>
    new Map([
      [mac, "laptop"],
      [pc, "desktop"],
    ] as const),
}));

vi.mock(import("../../state/vcs"), async (original) => {
  const actual = await original();
  const status = Atom.family((branch: string) =>
    Atom.make(
      AsyncResult.success({
        isRepo: branch !== "plain",
        refName: branch === "detached" || branch === "plain" ? null : branch,
      }),
    ),
  );
  const idle = Atom.make(null);
  return {
    ...actual,
    vcsBranchRevalidation: (() => idle) as never,
    vcsEnvironment: {
      ...actual.vcsEnvironment,
      branch: vi.fn(({ environmentId, input: { cwd } }) => {
        if (environmentId === mac && cwd === macFolder) return status("mac/lesson");
        if (environmentId === pc && cwd === pcFolder) return status("dev/windows");
        if (environmentId === pc && cwd === worktree) return status("pc/worktree");
        return status(cwd === "/detached" ? "detached" : "plain");
      }) as typeof actual.vcsEnvironment.branch,
    },
  };
});

vi.mock(import("../../state/filesystem"), async (original) => {
  const actual = await original();
  const normal = Atom.make(AsyncResult.success({ taskFolder: null }));
  return {
    ...actual,
    filesystemEnvironment: { ...actual.filesystemEnvironment, taskFolder: (() => normal) as never },
  };
});

it("keeps the Windows worktree scoped to the hovered chat and copies the full Mac path", async () => {
  vi.mocked(vcsEnvironment.branch).mockClear();
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  await using _screen = await render(
    <SharedTooltipProvider>
      <ThreadWorkspaceDetails
        environmentId={mac}
        project={{ workspaceRoot: macFolder }}
        worktreePath={null}
        panel
      />
      <ThreadHoverCardTrigger
        render={<button type="button">Windows chat</button>}
        card={
          <ThreadWorkspaceDetails environmentId={pc} project={project} worktreePath={worktree} />
        }
      />
    </SharedTooltipProvider>,
  );
  await expect.element(page.getByText("MacBook Pro")).toBeVisible();
  await expect.element(page.getByText("mac/lesson")).toBeVisible();
  expect(
    vi.mocked(vcsEnvironment.branch).mock.calls.map(([arg]) => arg.environmentId),
  ).not.toContain(pc);
  await page.getByRole("button", { name: `Copy full path ${macFolder}` }).click();
  expect(write).toHaveBeenCalledWith(macFolder);
  await userEvent.hover(page.getByRole("button", { name: "Windows chat" }));
  await expect.element(page.getByText("artemPC")).toBeVisible();
  await expect.element(page.getByText(worktree)).toBeVisible();
  await expect.element(page.getByText("pc/worktree")).toBeVisible();
  await expect.element(page.getByText(pcFolder)).not.toBeInTheDocument();
  await expect.element(page.getByText("mac/lesson")).toBeVisible();
});

it("distinguishes a shared checkout, detached HEAD, a plain folder and an offline PC", async () => {
  const details = (id: EnvironmentId, workspaceRoot: string) => (
    <ThreadWorkspaceDetails environmentId={id} project={{ workspaceRoot }} worktreePath={null} />
  );
  await using screen = await render(details(pc, pcFolder));
  await expect.element(page.getByText(pcFolder)).toBeVisible();
  await expect.element(page.getByText("dev/windows")).toBeVisible();
  await screen.rerender(details(pc, "/detached"));
  await expect.element(page.getByText("Detached HEAD")).toBeVisible();
  await screen.rerender(details(pc, "/plain"));
  await expect.element(page.getByText("Not a Git repository")).toBeVisible();
  await screen.rerender(details(offline, pcFolder));
  await expect.element(page.getByText(pcFolder)).toBeVisible();
  await expect.element(page.getByText("Unavailable")).toBeVisible();
  await expect.element(page.getByText("dev/windows")).not.toBeInTheDocument();
});

it("keeps uncreated and removed worktrees from claiming the project's checkout", async () => {
  await using screen = await render(
    <ThreadWorkspaceDetails
      panel
      environmentId={pc}
      project={project}
      worktreePath={null}
      newWorktree
    />,
  );
  await expect.element(page.getByText("New worktree")).toBeVisible();
  await expect.element(page.getByText(pcFolder)).not.toBeInTheDocument();
  await expect.element(page.getByText("dev/windows")).not.toBeInTheDocument();
  await screen.rerender(
    <ThreadWorkspaceDetails panel environmentId={pc} project={project} worktreePath="/removed" />,
  );
  await expect.element(page.getByText("Unavailable").first()).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: /Copy full path/ }))
    .not.toBeInTheDocument();
  await expect.element(page.getByText(pcFolder)).not.toBeInTheDocument();
});
