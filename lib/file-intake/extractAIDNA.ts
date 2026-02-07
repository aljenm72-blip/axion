// lib/file-intake/extractAiDna.ts

import {
    AiDna,
    AiLogicAiDna,
    FileCategory,
    PdfAiDna,
    AudioAiDna,
    VideoAiDna,
    ImageAiDna,
    ValidatedFileInfo,
} from "./types";
  
function createObjectUrl(file: File): string {
return URL.createObjectURL(file);
}

function revokeObjectUrl(url: string) {
try {
    URL.revokeObjectURL(url);
} catch {
    // ignore
}
}

// ---- Image metadata ----

function extractImageAiDna(
fileInfo: ValidatedFileInfo
): Promise<ImageAiDna> {
return new Promise((resolve) => {
    const { file, mimeType, fileSizeBytes } = fileInfo;
    const url = createObjectUrl(file);

    const img = new Image();
    img.onload = () => {
    const width = img.naturalWidth || img.width || null;
    const height = img.naturalHeight || img.height || null;
    const aspectRatio =
        width && height && height !== 0 ? width / height : null;

    revokeObjectUrl(url);

    resolve({
        category: "image",
        mimeType,
        fileSizeBytes,
        width,
        height,
        aspectRatio,
        colorSpace: null, // could be refined later if needed
    });
    };
    img.onerror = () => {
    revokeObjectUrl(url);
    resolve({
        category: "image",
        mimeType,
        fileSizeBytes,
        width: null,
        height: null,
        aspectRatio: null,
        colorSpace: null,
    });
    };

    img.src = url;
});
}

// ---- Video metadata ----

function extractVideoAiDna(
fileInfo: ValidatedFileInfo
): Promise<VideoAiDna> {
return new Promise((resolve) => {
    const { file, mimeType, fileSizeBytes } = fileInfo;
    const url = createObjectUrl(file);

    const video = document.createElement("video");
    video.preload = "metadata";

    video.onloadedmetadata = () => {
    const width = video.videoWidth || null;
    const height = video.videoHeight || null;
    const durationSeconds =
        isFinite(video.duration) && video.duration > 0
        ? video.duration
        : null;

    // frameRate is not reliably available; leave null for V1.
    const frameRate: number | null = null;

    revokeObjectUrl(url);

    resolve({
        category: "video",
        mimeType,
        fileSizeBytes,
        width,
        height,
        durationSeconds,
        frameRate,
    });
    };

    video.onerror = () => {
    revokeObjectUrl(url);

    resolve({
        category: "video",
        mimeType,
        fileSizeBytes,
        width: null,
        height: null,
        durationSeconds: null,
        frameRate: null,
    });
    };

    video.src = url;
});
}

// ---- Audio metadata ----

function extractAudioAiDna(
fileInfo: ValidatedFileInfo
): Promise<AudioAiDna> {
return new Promise((resolve) => {
    const { file, mimeType, fileSizeBytes } = fileInfo;
    const url = createObjectUrl(file);

    const audio = document.createElement("audio");
    audio.preload = "metadata";

    audio.onloadedmetadata = () => {
    const durationSeconds =
        isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : null;

    // Bitrate / sampleRate require deeper decoding; for V1 we keep them null.
    const bitrateKbps: number | null = null;
    const sampleRateHz: number | null = null;

    revokeObjectUrl(url);

    resolve({
        category: "audio",
        mimeType,
        fileSizeBytes,
        durationSeconds,
        bitrateKbps,
        sampleRateHz,
    });
    };

    audio.onerror = () => {
    revokeObjectUrl(url);
    resolve({
        category: "audio",
        mimeType,
        fileSizeBytes,
        durationSeconds: null,
        bitrateKbps: null,
        sampleRateHz: null,
    });
    };

    audio.src = url;
});
}

// ---- PDF (document) metadata ----

async function extractPdfAiDna(
fileInfo: ValidatedFileInfo
): Promise<PdfAiDna> {
    const { file, mimeType, fileSizeBytes } = fileInfo;

    let pageCount: number | null = null;

    try {
        const { PDFDocument } = await import("pdf-lib");
        const pdfDoc = await PDFDocument.load(await file.arrayBuffer(), {
            ignoreEncryption: true,
        });

        pageCount = pdfDoc.getPageCount() ?? null;

    } catch (err) {
        console.log("extractPdfAiDna: failed to read page count", err);
    }

    return {
        category: "document",
        mimeType,
        fileSizeBytes,
        pageCount,
        colorSpace: null,
    };
}

// ---- AI Logic file metadata ----

function extractAiLogicAiDna(
    fileInfo: ValidatedFileInfo
): Promise<AiLogicAiDna> {
const { mimeType, fileSizeBytes, extension } = fileInfo;

// Spec: for txt specifically, “size + encoding only, NO reading content”.
// We keep it simple: assume UTF-8, do NOT read file content.
const encoding = "utf-8";

const base: AiLogicAiDna = {
    category: "AI Logic",
    mimeType,
    fileSizeBytes,
    encoding,
    lineCount: null, // optional; can be added later for non-txt if desired
};

return Promise.resolve(base);
}

// ---- Public API ----

export async function extractAiDna(
    validatedFile: ValidatedFileInfo
): Promise<AiDna> {
    const { fileType } = validatedFile;

    switch (fileType as FileCategory) {
        case "image":
        return extractImageAiDna(validatedFile);
        case "video":
        return extractVideoAiDna(validatedFile);
        case "audio":
        return extractAudioAiDna(validatedFile);
        case "document":
        return extractPdfAiDna(validatedFile);
        case "AI Logic":
        default:
        return extractAiLogicAiDna(validatedFile);
    }
}
  