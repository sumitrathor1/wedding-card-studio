export interface CardTemplate {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  mimeType: string;
  isBuiltIn?: boolean;
  createdAt: number;
}
