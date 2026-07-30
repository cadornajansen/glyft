import React, { useState } from "react";
import {
  AlertTriangle,
  Download,
  FileWarning,
  RefreshCw,
  Trash2,
} from "lucide-react";

interface DocumentRecoveryDialogProps {
  projectName: string;
  errorMessage: string;
  onReplaceWithBlank: () => void;
  onDeleteProject: () => void;
  onGoBack: () => void;
  onDownloadProjectData: () => void;
}

type PendingAction = "blank" | "delete" | null;

/**
 * Shown when a project's canvasData cannot be opened. Backup and navigation
 * stay non-destructive; resetting or deleting requires explicit confirmation.
 */
export function DocumentRecoveryDialog({
  projectName,
  errorMessage,
  onReplaceWithBlank,
  onDeleteProject,
  onGoBack,
  onDownloadProjectData,
}: DocumentRecoveryDialogProps) {
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const isBlankReset = pendingAction === "blank";

  const confirmPendingAction = () => {
    if (pendingAction === "blank") onReplaceWithBlank();
    if (pendingAction === "delete") onDeleteProject();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recovery-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm overscroll-contain"
    >
      <div className="w-full max-w-lg rounded-2xl border border-zinc-700/70 bg-zinc-900 shadow-2xl">
        <div className="flex items-start gap-3 border-b border-zinc-800 p-6">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/15">
            <AlertTriangle aria-hidden="true" className="h-5 w-5 text-amber-400" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Recovery needed
            </p>
            <h2
              id="recovery-dialog-title"
              className="mt-1 text-pretty text-lg font-semibold leading-snug text-zinc-100"
            >
              This project couldn&apos;t be opened
            </h2>
            <p className="mt-1 truncate text-sm text-zinc-400">{projectName}</p>
          </div>
        </div>

        <div className="space-y-4 p-6">
          <p className="text-sm leading-relaxed text-zinc-300">
            Glyft could not safely read this project&apos;s canvas data. Download a
            recovery copy before replacing or deleting the project.
          </p>

          <button
            id="recovery-download-btn"
            type="button"
            onClick={onDownloadProjectData}
            className="flex w-full items-center gap-3 rounded-xl border border-sky-400/30 bg-sky-400/10 p-4 text-left text-sky-100 transition-colors hover:bg-sky-400/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
          >
            <Download aria-hidden="true" className="h-5 w-5 shrink-0" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">Download Recovery Copy</span>
              <span className="mt-0.5 block text-xs text-sky-100/75">
                Saves the original project data as JSON without changing this project.
              </span>
            </span>
          </button>

          {pendingAction ? (
            <div
              aria-live="polite"
              className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4"
            >
              <div className="flex gap-3">
                <FileWarning aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                <div>
                  <h3 className="font-semibold text-amber-100">
                    {isBlankReset ? "Replace with a blank canvas?" : "Delete this project?"}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-amber-100/80">
                    {isBlankReset
                      ? "This permanently replaces the canvas with a blank document. Download a recovery copy first if you need the original data."
                      : "This permanently removes the project from local storage. Download a recovery copy first if you need the original data."}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
                >
                  Cancel
                </button>
                <button
                  id="recovery-confirm-btn"
                  type="button"
                  onClick={confirmPendingAction}
                  className={
                    isBlankReset
                      ? "rounded-lg bg-amber-400 px-3 py-2 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
                      : "rounded-lg bg-red-500 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
                  }
                >
                  {isBlankReset ? "Replace with Blank Canvas" : "Delete Project"}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                id="recovery-goback-btn"
                type="button"
                onClick={onGoBack}
                className="rounded-lg border border-zinc-700 px-3 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
              >
                Go Back to Projects
              </button>
              <button
                id="recovery-blank-btn"
                type="button"
                onClick={() => setPendingAction("blank")}
                className="flex items-center justify-center gap-2 rounded-lg border border-amber-500/40 px-3 py-2.5 text-sm font-semibold text-amber-200 transition-colors hover:bg-amber-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
              >
                <RefreshCw aria-hidden="true" className="h-4 w-4" />
                Start with Blank Canvas
              </button>
              <button
                id="recovery-delete-btn"
                type="button"
                onClick={() => setPendingAction("delete")}
                className="flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/10 hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900 sm:col-span-2"
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
                Delete Project
              </button>
            </div>
          )}

          {errorMessage && (
            <details className="text-xs text-zinc-500">
              <summary className="cursor-pointer select-none text-zinc-400 transition-colors hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300">
                Technical details
              </summary>
              <pre className="mt-2 max-h-32 overflow-auto rounded-lg bg-zinc-950 p-3 text-zinc-400 whitespace-pre-wrap break-all">
                {errorMessage}
              </pre>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
