import type { Project } from "../../projects/types";

export type ToolType =
  | "select"
  | "rectangle"
  | "circle"
  | "line"
  | "arrow"
  | "text"
  | "image"
  | "pan";

export interface EditorState {
  currentProject: Project | null;
  activeTool: ToolType;
  zoom: number;
  panX: number;
  panY: number;
  selectedIds: string[];
  isLocked: boolean;
  showGrid: boolean;
  gridSize: number;
}
