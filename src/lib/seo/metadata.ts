import type { Metadata } from "next";
import { site } from "@/lib/site";
import { META_DESCRIPTION_MAX, META_TITLE_MAX, stripMarkdown, truncateAtWord } from "./text";
import { absolute, DEFAULT_OG_IMAGE } from "./urls";

type SocialImage = { url: string; width?: number | null; height?: number | null; alt: string };

/**
 * Page metadata with the fallbacks from Requirement 21.1–21.8. The root layout's
 * `title.template` is bypassed with `absolute` so the brand never appears twice.
 */
export function buildMetadata(input: {
  title?: string | null;
  fallbackTitle: string;
  description?: string | null;
  fallbackDescription: string;
  image?: SocialImage | null;
  /** Path the canonical points to, including ?page= on paginated catalogs */
  path: string;
  type?: "website" | "article";
  noindex?: boolean;
  /** Extra <meta> tags, e.g. product price */
  other?: Record<string, string>;
}): Metadata {
  const title = metaTitle(input.title, input.fallbackTitle);
  const description = metaDescription(input.description, input.fallbackDescription);
  const image = input.image ?? DEFAULT_OG_IMAGE;
  const images = [
    {
      url: absolute(image.url),
      ...(image.width ? { width: image.width } : {}),
      ...(image.height ? { height: image.height } : {}),
      alt: image.alt,
    },
  ];

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: input.path },
    openGraph: {
      type: input.type ?? "website",
      siteName: site.name,
      locale: site.locale,
      url: input.path,
      title,
      description,
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
    // While indexing is off, the root layout's noindex stays in force for every page.
    ...(input.noindex && site.indexingEnabled ? { robots: { index: false, follow: true } } : {}),
    ...(input.other ? { other: input.other } : {}),
  };
}

/** Stored title as-is (brand appended when missing), else "<name> | KromaKeys", max 60 chars. */
export function metaTitle(stored: string | null | undefined, name: string): string {
  const clean = stored?.trim();
  if (clean) {
    return /kromakeys/i.test(clean) ? clean : withBrand(clean);
  }
  return withBrand(name);
}

function withBrand(text: string): string {
  const suffix = ` | ${site.name}`;
  const full = `${text}${suffix}`;
  if (full.length <= META_TITLE_MAX) return full;
  return `${truncateAtWord(text, META_TITLE_MAX - suffix.length)}${suffix}`;
}

/** Stored description, else the fallback with Markdown removed, max 155 chars at a word boundary. */
export function metaDescription(stored: string | null | undefined, fallback: string): string {
  const clean = stored?.trim();
  return truncateAtWord(clean || stripMarkdown(fallback), META_DESCRIPTION_MAX);
}
