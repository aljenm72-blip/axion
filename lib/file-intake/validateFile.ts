import {
    ALLOWED_EXTENSIONS_BY_CATEGORY,
    ALL_ALLOWED_EXTENSIONS,
    FileCategory,
    FileExtension,
    FileValidationError,
    FileValidationResult,
    FileValidationOptions,
    MAX_FILE_SIZE_BYTES,
    ValidatedFileInfo,
  } from "./types";

// MIME cross-check config (never used alone, only after extension is accepted)
const MIME_TYPES_BY_EXTENSION: Readonly<
  Partial<Record<FileExtension, readonly string[]>>
> = {
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  png: ["image/png"],
  webp: ["image/webp"],
  mp3: ["audio/mpeg"],
  wav: ["audio/wav", "audio/x-wav"],
  m4a: ["audio/mp4", "audio/x-m4a", "audio/aac"],
  mp4: ["video/mp4"],
  mov: ["video/quicktime"],
  pdf: ["application/pdf"],
  txt: ["text/plain"],
  md: ["text/markdown", "text/plain"],
  yaml: ["text/yaml", "text/x-yaml", "application/x-yaml"],
  yml: ["text/yaml", "text/x-yaml", "application/x-yaml"],
  jsonl: ["application/json", "application/x-ndjson"],
};

function getExtension(fileName : string) : FileExtension | null {
    const lastDot = fileName.lastIndexOf(".");
    if(lastDot === -1) return null;
    const rawExt = fileName.slice(lastDot + 1).toLowerCase();
    return (ALL_ALLOWED_EXTENSIONS as readonly string[]).includes(rawExt) ? (rawExt as FileExtension) : null
}

function getCategoryFromExtension(ext: FileExtension) : FileCategory {
    if (ALLOWED_EXTENSIONS_BY_CATEGORY.image.includes(ext)) return "image";
    if (ALLOWED_EXTENSIONS_BY_CATEGORY.video.includes(ext)) return "video";
    if (ALLOWED_EXTENSIONS_BY_CATEGORY.audio.includes(ext)) return "audio";
    if (ALLOWED_EXTENSIONS_BY_CATEGORY.document.includes(ext)) return "document";
    return "AI Logic";
}

function buildError(error: FileValidationError): FileValidationResult {
    return { ok: false, error };
}

/**
 * Validates a single File against:
 * - Strict extension whitelist
 * - Category-specific size limits
 * - Optional MIME-type cross-check (never used alone)
 *
 * Does NOT:
 * - Read the file contents
 * - Parse metadata
 * - Compute any hashes
 */

export function validateFile(
    file: File,
    options?: FileValidationOptions
  ): FileValidationResult {
    
    // No size, nothing to do
    if (file.size === 0) {
      return buildError({
        code: "EMPTY_FILE",
        message: "The selected file is empty.",
        actualSizeBytes: 0,
        mimeType: file.type || undefined,
      });
    }
  
    const extension = getExtension(file.name);
    if (!extension) {
      return buildError({
        code: "UNSUPPORTED_EXTENSION",
        message: "This file type is not supported.",
        extension: file.name.split(".").pop()?.toLowerCase(),
        mimeType: file.type || undefined,
      });
    }
  
    const category = getCategoryFromExtension(extension);
    const mimeType = file.type || null;
  
    // MIME cross-check (never trust MIME alone, but require consistency if present)
    const allowedMimes = MIME_TYPES_BY_EXTENSION[extension];
    if (mimeType && allowedMimes && !allowedMimes.includes(mimeType)) {
      // Strict interpretation of "MIME-type cross-check" from spec:
      // if browser-reported MIME contradicts what we expect for this extension,
      // we reject the file to stay on the safe side.
      return buildError({
        code: "UNSUPPORTED_MIME_TYPE",
        message: "The file’s MIME type does not match the allowed type.",
        extension,
        mimeType,
      });
    }
  
    // Size limit per category (hard limits from spec)
    const effectiveMaxSize =
      options?.maxFileSizeBytesOverride?.[category] ??
      MAX_FILE_SIZE_BYTES[category];
  
    if (file.size > effectiveMaxSize) {
      return buildError({
        code: "FILE_TOO_LARGE",
        message: "The selected file exceeds the maximum allowed size.",
        category,
        maxSizeBytes: effectiveMaxSize,
        actualSizeBytes: file.size,
        extension,
        mimeType: mimeType || undefined,
      });
    }
  
    const validated: ValidatedFileInfo = {
      file,
      fileType: category,
      extension,
      mimeType,
      fileSizeBytes: file.size,
    };
  
    return { ok: true, value: validated };
}