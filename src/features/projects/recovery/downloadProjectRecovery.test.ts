import { describe, expect, it } from "vitest";
import { type Project } from "../../../types";
import {
  GLYFT_PROJECT_RECOVERY_FORMAT,
  GLYFT_PROJECT_RECOVERY_VERSION,
  createProjectRecoveryPackage,
} from "./downloadProjectRecovery";

describe("createProjectRecoveryPackage", () => {
  it("preserves the complete original project, including damaged canvas data", () => {
    const project: Project = {
      id: "project-1",
      name: "Damaged Project",
      width: 1200,
      height: 630,
      createdAt: 100,
      updatedAt: 200,
      canvasData: "{damaged canvas data}",
      thumbnail: "data:image/png;base64,test",
    };

    const recovery = createProjectRecoveryPackage(project);

    expect(recovery.format).toBe(GLYFT_PROJECT_RECOVERY_FORMAT);
    expect(recovery.version).toBe(GLYFT_PROJECT_RECOVERY_VERSION);
    expect(recovery.exportedAt).toBeTypeOf("number");
    expect(recovery.project).toEqual(project);
  });
});
