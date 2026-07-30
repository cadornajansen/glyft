import { type CanvasDocumentWarning } from "./CanvasDocumentValidator";

export interface CanvasHistoryState {
  canUndo: boolean;
  canRedo: boolean;
}

export type CanvasRestoreResult =
  | { status: "success"; warnings: CanvasDocumentWarning[] }
  | { status: "aborted" }
  | { status: "failed"; error: Error };

export interface CanvasHistoryManagerOptions {
  restore: (snapshot: string) => Promise<CanvasRestoreResult> | CanvasRestoreResult;
  onStateChange?: (state: CanvasHistoryState) => void;
  limit?: number;
}

/**
 * Owns undo/redo stack transitions and guarantees that failed restoration
 * cannot leave history permanently locked.
 */
export class CanvasHistoryManager {
  private readonly undoStack: string[] = [];
  private readonly redoStack: string[] = [];
  private readonly limit: number;
  private applying = false;

  public constructor(private readonly options: CanvasHistoryManagerOptions) {
    this.limit = Math.max(1, options.limit ?? 50);
  }

  public get isApplying(): boolean {
    return this.applying;
  }

  public push(snapshot: string): void {
    if (this.applying) return;
    if (this.undoStack.at(-1) === snapshot) return;

    this.undoStack.push(snapshot);
    this.trimUndoStack();

    this.redoStack.length = 0;
    this.emitState();
  }

  public async undo(currentSnapshot: string): Promise<CanvasRestoreResult | null> {
    if (this.applying || this.undoStack.length <= 1) return null;

    const current = this.undoStack.at(-1);
    const target = this.undoStack.at(-2);
    if (!current || !target) return null;

    this.applying = true;

    try {
      const result = await this.options.restore(target);
      if (result.status !== "success") return result;

      this.undoStack.pop();
      this.redoStack.push(currentSnapshot || current);
      return result;
    } catch (error) {
      return {
        status: "failed",
        error: error instanceof Error ? error : new Error(String(error)),
      };
    } finally {
      this.applying = false;
      this.emitState();
    }
  }

  public async redo(currentSnapshot: string): Promise<CanvasRestoreResult | null> {
    if (this.applying || this.redoStack.length === 0) return null;

    const target = this.redoStack.at(-1);
    if (!target) return null;

    this.applying = true;

    try {
      const result = await this.options.restore(target);
      if (result.status !== "success") return result;

      this.redoStack.pop();
      this.undoStack.push(currentSnapshot);
      this.trimUndoStack();
      return result;
    } catch (error) {
      return {
        status: "failed",
        error: error instanceof Error ? error : new Error(String(error)),
      };
    } finally {
      this.applying = false;
      this.emitState();
    }
  }

  public reset(initialSnapshot?: string): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;

    if (initialSnapshot) {
      this.undoStack.push(initialSnapshot);
    }

    this.emitState();
  }

  public getState(): CanvasHistoryState {
    return {
      canUndo: this.undoStack.length > 1,
      canRedo: this.redoStack.length > 0,
    };
  }

  public getSnapshotStacks(): { undo: string[]; redo: string[] } {
    return { undo: [...this.undoStack], redo: [...this.redoStack] };
  }

  private trimUndoStack(): void {
    if (this.undoStack.length > this.limit) {
      this.undoStack.splice(0, this.undoStack.length - this.limit);
    }
  }

  private emitState(): void {
    this.options.onStateChange?.(this.getState());
  }
}
