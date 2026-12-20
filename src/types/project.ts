import { BulkNameRow } from "./bulk";
import { TextLayerConfig } from "./canvas";
import { ExportSettings } from "./export";
import { CardTemplate } from "./template";

export interface WeddingProject {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  activeTemplateId: string | null;
  templates: CardTemplate[];
  textLayers: TextLayerConfig[];
  bulkNames: BulkNameRow[];
  exportSettings: ExportSettings;
}
