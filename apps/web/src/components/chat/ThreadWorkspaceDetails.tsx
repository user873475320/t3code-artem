import { useAtomMount } from "@effect/atom-react";
import { isScratchProject } from "@t3tools/client-runtime/state/projects";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import type { EnvironmentId } from "@t3tools/contracts";
import { msg, T, useGT } from "gt-react";
import { CheckIcon, FolderIcon, GitBranchIcon } from "lucide-react";
import { Fragment, type ReactNode } from "react";

import { useCopyToClipboard } from "../../hooks/useCopyToClipboard";
import { cn } from "../../lib/utils";
import { useEnvironment, useEnvironmentMachines } from "../../state/environments";
import { filesystemEnvironment } from "../../state/filesystem";
import { useEnvironmentQuery } from "../../state/query";
import { vcsBranchRevalidation, vcsEnvironment } from "../../state/vcs";
import { withoutRemovedCheckout } from "../../worktreeCleanup";
import { EnvironmentMachineIcon } from "../EnvironmentMachineIcon";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { ThreadDetailsControl } from "./ThreadDetailsControl";
import { THREAD_DETAILS_PANEL_ROW_CONTENT_CLASS } from "./threadDetailsPanelStyles";

export interface WorkspaceBranch {
  label: string;
  refName: string | null;
}

export function ThreadWorkspaceDetails({
  environmentId,
  project,
  worktreePath,
  newWorktree = false,
  panel = false,
  machineControl,
  renderBranchControl,
}: {
  environmentId: EnvironmentId;
  project: Pick<EnvironmentProject, "workspaceRoot" | "isScratch" | "trackedFolders"> | null;
  worktreePath: string | null;
  newWorktree?: boolean;
  panel?: boolean;
  machineControl?: ReactNode;
  renderBranchControl?: ((branch: WorkspaceBranch) => ReactNode) | undefined;
}) {
  const gt = useGT();
  const environment = useEnvironment(environmentId);
  const machineKind = useEnvironmentMachines().get(environmentId) ?? "server";
  const cwd = (newWorktree ? null : worktreePath) ?? project?.workspaceRoot ?? null;
  const connected = environment?.connection.phase === "connected";
  const scratch =
    project !== null && isScratchProject(project, environment?.serverConfig?.scratchWorkspaceRoot);
  const taskFolder = useEnvironmentQuery(
    connected && worktreePath && !newWorktree && !scratch
      ? filesystemEnvironment.taskFolder({ environmentId, input: { worktreePath } })
      : null,
  );
  // A plain task folder can sit inside an unrelated repository. That ancestor's HEAD
  // belongs to neither this chat nor the repositories tracked inside its task folder.
  const plainFolder = scratch || taskFolder.data?.taskFolder?.projectIsWorktree === false;
  const checkingTaskFolder = worktreePath !== null && !newWorktree && taskFolder.isPending;
  const target =
    connected && cwd !== null && !plainFolder && !checkingTaskFolder
      ? { environmentId, cwd }
      : null;
  const branch = useEnvironmentQuery(
    target ? vcsEnvironment.branch({ environmentId, input: { cwd: target.cwd } }) : null,
  );
  useAtomMount(vcsBranchRevalidation(target));
  const awaitingWorktree =
    newWorktree &&
    !plainFolder &&
    (branch.data?.isRepo !== false || Boolean(project?.trackedFolders?.length));
  const checkout = withoutRemovedCheckout(
    { worktreePath, branch: branch.data?.refName ?? null },
    plainFolder || branch.error || !connected ? null : branch.data,
    project,
  );
  const removed = worktreePath !== null && checkout.worktreePath === null;
  const path = removed || awaitingWorktree ? null : cwd;
  const unavailable = gt("Unavailable");
  let branchLabel = unavailable;
  let refName: string | null = null;
  if (plainFolder) branchLabel = gt("Not a Git repository");
  else if (connected && checkingTaskFolder) branchLabel = gt("Loading…");
  else if (target && !removed && !awaitingWorktree && !branch.error) {
    if (branch.data?.isRepo === false) branchLabel = gt("Not a Git repository");
    else if (branch.data?.refName) {
      refName = branch.data.refName;
      branchLabel = refName;
    } else if (branch.data?.isRepo) branchLabel = gt("Detached HEAD");
    else if (branch.isPending) branchLabel = gt("Loading…");
  }

  const { copyToClipboard, isCopied } = useCopyToClipboard({
    target: {
      target: "workspace path",
      unavailableMessage: msg("Clipboard API is unavailable while copying workspace path."),
      failureMessage: msg("Failed to copy workspace path to the clipboard."),
    },
    onError: () =>
      toastManager.add(stackedThreadToast({ type: "error", title: gt("Failed to copy path") })),
  });
  const row = cn(
    "flex min-w-0 items-start",
    panel ? [THREAD_DETAILS_PANEL_ROW_CONTENT_CLASS, "py-1.5 text-sm leading-5"] : "gap-2",
  );
  const icon = cn("mt-0.5 shrink-0 text-muted-foreground", panel ? "size-4" : "size-3");
  const value = "min-w-0 whitespace-normal wrap-anywhere text-foreground/80";
  const pathLabel = path ?? (awaitingWorktree ? gt("New worktree") : unavailable);
  const pathContent = (
    <>
      {panel && isCopied ? (
        <CheckIcon aria-hidden className={icon} />
      ) : (
        <FolderIcon aria-hidden className={icon} />
      )}
      <span className={cn(value, "font-mono text-xs leading-relaxed")}>
        {path === null
          ? pathLabel
          : Array.from(path.matchAll(/[^/\\]*[/\\]|[^/\\]+$/g), (part) => (
              <Fragment key={part.index}>
                {part.index > 0 && <wbr />}
                {part[0]}
              </Fragment>
            ))}
      </span>
    </>
  );

  return (
    <div
      role="group"
      aria-label={gt("Workspace")}
      className={panel ? "grid min-w-0" : "grid min-w-0 gap-1.5"}
    >
      {machineControl ?? (
        <div className={row}>
          <EnvironmentMachineIcon kind={machineKind} className={icon} />
          <span className="sr-only">
            <T>Machine</T>{" "}
          </span>
          <span className={value}>{environment?.label ?? unavailable}</span>
        </div>
      )}
      {panel && path !== null ? (
        <ThreadDetailsControl
          multiline
          className="items-start"
          title={gt("Copy full path")}
          onClick={() => copyToClipboard(path)}
        >
          <span className="sr-only">{gt("Copy full path")} </span>
          {pathContent}
        </ThreadDetailsControl>
      ) : (
        <div className={row}>
          <span className="sr-only">
            <T>Folder</T>{" "}
          </span>
          {pathContent}
        </div>
      )}
      {renderBranchControl ? (
        renderBranchControl({ label: branchLabel, refName })
      ) : (
        <div className={row}>
          <GitBranchIcon aria-hidden className={icon} />
          <span className="sr-only">{gt("Branch")} </span>
          <span className={value}>{branchLabel}</span>
        </div>
      )}
    </div>
  );
}
