// supabase/functions/_shared/registryConfig.ts

export type FileCategory =
  | "image"
  | "video"
  | "audio"
  | "document"
  | "AI Logic";

export type FileExtension =
  | "jpg"
  | "jpeg"
  | "png"
  | "webp"
  | "mp4"
  | "mov"
  | "wav"
  | "mp3"
  | "m4a"
  | "pdf"
  | "txt"
  | "md"
  | "yaml"
  | "yml"
  | "jsonl";

export type PackageType = "BASIC" | "PRO";

export const ALLOWED_EXTENSIONS_BY_CATEGORY: Readonly<
  Record<FileCategory, readonly FileExtension[]>
> = {
  image: ["jpg", "jpeg", "png", "webp"],
  video: ["mp4", "mov"],
  audio: ["wav", "mp3", "m4a"],
  document: ["pdf"],
  ["AI Logic"]: ["txt", "md", "yaml", "yml", "jsonl"],
};

export function isValidCategory(value: unknown): value is FileCategory {
  return ["image", "video", "audio", "document", "AI Logic"].includes(
    value as string
  );
}

export function isValidPackageType(value: unknown): value is PackageType {
  return value === "BASIC" || value === "PRO";
}

export function isExtensionAllowedForCategory(
  category: FileCategory,
  ext: string
): ext is FileExtension {
  return ALLOWED_EXTENSIONS_BY_CATEGORY[category].includes(
    ext as FileExtension
  );
}

export function isValidSha256Hex64(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length === 64 &&
    /^[0-9a-f]+$/i.test(value)
  );
}

export function isValidShortHash(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length === 8 &&
    /^[0-9a-f]+$/i.test(value)
  );
}

// Deterministic OriginCrest ID generator based on full_hash_file
// Format example: OC-AB12-CD34
export function generateOriginCrestId(fullHashFile: string): string {
  const upper = fullHashFile.toUpperCase();
  const part1 = upper.slice(0, 4);
  const part2 = upper.slice(4, 8);
  const part3 = upper.slice(8, 12);
  return `OC-${part1}-${part2}-${part3}`;
}

export const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
