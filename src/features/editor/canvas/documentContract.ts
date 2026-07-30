export const CANVAS_DOCUMENT_VERSION = 3;

export interface CanvasObjectData extends Record<string, unknown> {
  id?: string;
  name?: string;
  type?: string;
  left?: number;
  top?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  objects?: CanvasObjectData[];
}

export interface CanvasDocument {
  version: number;
  templateVersion?: number;
  background?: string;
  artboardLeft?: number;
  artboardTop?: number;
  objects: CanvasObjectData[];
}
