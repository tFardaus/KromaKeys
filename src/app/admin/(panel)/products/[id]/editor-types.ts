export type EditorImage = {
  id?: string;
  /** Client-only key for React lists */
  uid: string;
  url: string;
  key: string;
  width: number;
  height: number;
  alt: string;
};

export type EditorVariant = {
  id?: string;
  uid: string;
  name: string;
  sku: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  isActive: boolean;
  /** Units in past orders; such variants are deactivated instead of deleted */
  orderCount: number;
};

export type CustomSpec = { uid: string; label: string; value: string };

export type EditorValues = {
  name: string;
  slug: string;
  brand: string;
  type: "SWITCH" | "KEYCAP" | "ACCESSORY";
  categoryId: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isFeatured: boolean;
  isHero: boolean;
  shortDescription: string;
  description: string;
  switchType: "LINEAR" | "TACTILE" | "CLICKY" | null;
  keycapProfile: "CHERRY" | "MOA" | "XDA" | "OEM" | null;
  keycapMaterial: "PBT" | "ABS" | null;
  /** Switch/keycap specs as form strings, keyed by spec name */
  specFields: Record<string, string>;
  customSpecs: CustomSpec[];
  variantLabel: string;
  variantAxis: "SIZE" | "COLOR" | "PATTERN" | "MATERIAL" | null;
  images: EditorImage[];
  variants: EditorVariant[];
  metaTitle: string;
  metaDescription: string;
  ogImageUrl: string;
};

export type SetValues = (
  patch: Partial<EditorValues> | ((prev: EditorValues) => Partial<EditorValues>),
) => void;

export type TabId = "general" | "media" | "variants" | "specs" | "seo";

export function tabForError(key: string): TabId {
  if (key.startsWith("images")) return "media";
  if (key.startsWith("variants")) return "variants";
  if (key.startsWith("specs") || key === "switchType" || key.startsWith("keycap")) return "specs";
  if (key === "slug" || key.startsWith("meta") || key === "ogImageUrl") return "seo";
  return "general";
}

export const uid = () => Math.random().toString(36).slice(2, 10);
