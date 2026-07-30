import { useCallback, useState } from "react";
import {
  importPortableTemplateFile,
  importPortableTemplatePackage,
  type PortableTemplatePackage,
} from "../portability/portableTemplate";
import type { Project } from "../../projects/types";
import type { CanvasDocumentWarning } from "../../editor/canvas/CanvasDocumentValidator";

interface UseTemplateImportOptions {
  onCandidate(project: Project): Promise<unknown>;
  onWarnings(warnings: CanvasDocumentWarning[]): void;
  onError(error: unknown): void;
}

export function useTemplateImport({ onCandidate, onWarnings, onError }: UseTemplateImportOptions) {
  const [isImporting, setIsImporting] = useState(false);

  const importCandidate = useCallback(async (load: () => Promise<{ project: Project; warnings: CanvasDocumentWarning[] }>) => {
    if (isImporting) return;
    setIsImporting(true);
    try {
      const imported = await load();
      onWarnings(imported.warnings);
      await onCandidate(imported.project);
    } catch (error) {
      onError(error);
    } finally {
      setIsImporting(false);
    }
  }, [isImporting, onCandidate, onError, onWarnings]);

  return {
    isImporting,
    importFile: (file: File) => importCandidate(() => importPortableTemplateFile(file)),
    importPackage: (template: PortableTemplatePackage) => importCandidate(() => importPortableTemplatePackage(template)),
  };
}
