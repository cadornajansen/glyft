export interface Project {
  id: string;
  name: string;
  width: number;
  height: number;
  createdAt: number;
  updatedAt: number;
  thumbnail?: string; // base64 image representation
  canvasData: string; // JSON string of a versioned canvas document
}
