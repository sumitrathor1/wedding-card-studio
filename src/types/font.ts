export type FontCategory =
  | "Handwritten"
  | "Casual"
  | "Traditional"
  | "Elegant"
  | "Standard";

export type FontLanguageSupport = "hindi" | "english" | "both";

export interface FontDefinition {
  id: string;
  name: string;
  family: string;
  category: FontCategory;
  supports: FontLanguageSupport;
  weights: number[];
  defaultWeight: number;
  hasItalic?: boolean;
  fileUrl: string;
  licenseFile: string;
  description: string;
  sampleHindi?: string;
  sampleEnglish: string;
}
