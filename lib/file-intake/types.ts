
export type FileCategory = 
    | 'image'
    | 'video'
    | 'audio'
    | 'document'
    | 'AI Logic'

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
    | "jsonl"

//Strict whitelist per category (no other extensions allowed)
export const ALLOWED_EXTENSIONS_BY_CATEGORY: Readonly<Record<FileCategory, readonly FileExtension[]>> = {
    image: ["jpg", "jpeg", "png", "webp"],
    video: ["mp4", "mov"],
    audio: ["wav", "mp3", "m4a"],
    document: ["pdf"],
    ["AI Logic"]: ["txt", "md", "yaml", "yml", "jsonl"],
}

export const ALL_ALLOWED_EXTENSIONS: readonly FileExtension[] = [
    ...ALLOWED_EXTENSIONS_BY_CATEGORY.image,
    ...ALLOWED_EXTENSIONS_BY_CATEGORY.video,
    ...ALLOWED_EXTENSIONS_BY_CATEGORY.audio,
    ...ALLOWED_EXTENSIONS_BY_CATEGORY.document,
    ...ALLOWED_EXTENSIONS_BY_CATEGORY["AI Logic"],
];

// Category-based size limits (bytes)
// From spec 2.3: Images 30MB, Audio 50MB, Video 200MB, Documents 20MB, Dev 5MB
export const MAX_FILE_SIZE_BYTES: Readonly<Record<FileCategory, number>> = {
    image: 30 * 1024 * 1024,
    audio: 50 * 1024 * 1024,
    video: 200 * 1024 * 1024,
    document: 20 * 1024 * 1024,
    ["AI Logic"]: 5 * 1024 * 1024,
};


// ----------------AI-DNA types-----------------

//common metadata that is always safe to send
export interface AiDnaBase {
    category : FileCategory;
    mimeType : string | null;
    fileSizeBytes : number;
    // For text-like files; optional for others
    encoding?: string | null
}

// Image AI-DNA: width/height/aspect, size
export interface ImageAiDna extends AiDnaBase {
    category: "image";
    width: number | null;
    height: number | null;
    aspectRatio: number | null; // width / height
    // Not EXIF; just high-level color model when available
    colorSpace?: "RGB" | "CMYK" | "Greyscale" | string | null;
}

//Video AI-DNA : resolution, duration, framerate, size
export interface VideoAiDna extends AiDnaBase {
    category: "video";
    width: number | null;
    height: number | null;
    durationSeconds: number | null;
    frameRate: number | null;
}

// Audio AI-DNA: duration, bitrate, sample rate, size
export interface AudioAiDna extends AiDnaBase {
    category: "audio";
    durationSeconds: number | null;
    bitrateKbps: number | null;
    sampleRateHz: number | null;
}

// PDF AI-DNA: pages, color space, size
export interface PdfAiDna extends AiDnaBase {
    category: "document";
    // We only support PDFs in document category for V1
    // (other doc types are not allowed by the spec)
    pageCount: number | null;
    colorSpace?: "RGB" | "CMYK" | "Greyscale" | string | null;
}

//AI Logic file AI-DNA : line count, encoding, size
export interface AiLogicAiDna extends AiDnaBase {
    category : 'AI Logic',
    lineCount?:number | null,
    encoding: string | null
}

export type AiDna =
  | ImageAiDna
  | VideoAiDna
  | AudioAiDna
  | PdfAiDna
  | AiLogicAiDna;



  // ==========Registry / intake payload types (client -> backend) ===

export type PackageType = "BASIC" | "PRO" | "testBasic" | "testPro";

export interface RegistryIntakePayload {
    user_id: string; // UUID
    file_type: FileCategory;
    category: FileExtension;
    full_hash_file: string; // 64-char SHA-256 hex
    short_hash_file: string; // first 8 chars of full hash
    
    file_size_bytes: number;
    pdfBase64 : string | null;

    ai_dna: AiDna;
    timestamp_utc: string; // ISO 8601
    package_type: PackageType;
}


// ============== Validation result types =============

export type FileValidationErrorCode = 
  | "UNSUPPORTED_EXTENSION"
  | "UNSUPPORTED_MIME_TYPE"
  | "FILE_TOO_LARGE"
  | "EMPTY_FILE";

export interface FileValidationError {
    code : FileValidationErrorCode;
    message: string;
    // Useful context for UI / logging (always non-sensitive)
    extension?: string;
    mimeType?: string;
    category?: FileCategory;
    maxSizeBytes?: number;
    actualSizeBytes?: number;
}

export interface ValidatedFileInfo {
    file: File;
    fileType: FileCategory;
    extension: FileExtension;
    mimeType: string | null;
    fileSizeBytes: number;
}

export type FileValidationResult =
  | { ok: true; value: ValidatedFileInfo }
  | { ok: false; error: FileValidationError };

// Optional override for unit tests / future tuning
export interface FileValidationOptions {
  maxFileSizeBytesOverride?: Partial<Record<FileCategory, number>>;
}