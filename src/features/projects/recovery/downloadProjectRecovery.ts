import { type Project } from "../../../types";

export const GLYFT_PROJECT_RECOVERY_FORMAT = "glyft-project-recovery";
export const GLYFT_PROJECT_RECOVERY_VERSION = 1;

export interface ProjectRecoveryPackage {
  format: typeof GLYFT_PROJECT_RECOVERY_FORMAT;
  version: typeof GLYFT_PROJECT_RECOVERY_VERSION;
  exportedAt: number;
  project: Project;
}

export function createProjectRecoveryPackage(project: Project): ProjectRecoveryPackage {
  return {
    format: GLYFT_PROJECT_RECOVERY_FORMAT,
    version: GLYFT_PROJECT_RECOVERY_VERSION,
    exportedAt: Date.now(),
    project,
  };
}

export function downloadProjectRecovery(project: Project): void {
  const blob = new Blob([JSON.stringify(createProjectRecoveryPackage(project))], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const filename = project.name.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "") || "project";

  anchor.href = url;
  anchor.download = `${filename}-recovery.json`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
