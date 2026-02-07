// lib/certificate/generateGoldCardPdf.ts

import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFImage,
} from "pdf-lib";
import {
  AiDna,
  FileCategory,
  FileExtension,
  PackageType,
} from "../file-intake/types";

// Canonical mapping to the public image assets used across every card build.
const GOLD_CARD_ASSETS = {
  background: "BackgroundTemplate.png",
  header: "OCID.png",
  timestamp: "Timestemp.png",
  category: "Category.png",
  aidna: "AIDNA.png",
  brand: "BrandLogo.png",
} as const;

export interface GoldCardPdfInput {
  originCrestId: string;
  shortHashFile: string;
  fileType: FileCategory;
  category: FileExtension;
  aiDna: AiDna;
  timestampUtc: string;
  packageType: PackageType;
}

/** Normalizes user-supplied asset paths so both server and browser agree. */
function normalizeAssetPath(rawPath: string): string {
  const withoutAt = rawPath.replace(/^@/, "");
  const withoutPublicPrefix = withoutAt.replace(/^public[\\/]/i, "");
  return withoutPublicPrefix.replace(/^\//, "");
}

/**
 * Loads assets from the Next.js public folder in both browser and server runtimes.
 */
async function loadPublicAsset(assetPath: string): Promise<Uint8Array> {
  const normalized = normalizeAssetPath(assetPath);

  if (typeof window !== "undefined" && typeof fetch === "function") {
    const response = await fetch(`/${normalized}`);
    if (!response.ok) {
      throw new Error(
        `Failed to fetch asset "${normalized}" (${response.status}).`
      );
    }
    const buffer = await response.arrayBuffer();
    return new Uint8Array(buffer);
  }

  const [{ readFile }, path] = await Promise.all([
    import("node:fs/promises"),
    import("node:path"),
  ]);
  const absolutePath = path.resolve(process.cwd(), "public", normalized);
  const fileBuffer = await readFile(absolutePath);
  return fileBuffer instanceof Uint8Array
    ? fileBuffer
    : new Uint8Array(fileBuffer);
}

/**
 * Rounds the corners of a PNG image by a given radius (like CSS border-radius: 20px).
 * Uses HTML canvas in the browser; on the server it returns the original bytes.
 */
async function roundImageCorners(
  pngBytes: Uint8Array,
  radius: number
): Promise<Uint8Array> {
  // Only do the rounding in browser context
  if (typeof window === "undefined" || typeof document === "undefined") {
    return pngBytes;
  }

  const blob = new Blob([pngBytes], { type: "image/png" });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    image.src = url;
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Failed to get 2D canvas context");
  }

  const r = Math.min(radius, canvas.width / 2, canvas.height / 2);

  // Rounded rectangle clipping path
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(canvas.width - r, 0);
  ctx.quadraticCurveTo(canvas.width, 0, canvas.width, r);
  ctx.lineTo(canvas.width, canvas.height - r);
  ctx.quadraticCurveTo(
    canvas.width,
    canvas.height,
    canvas.width - r,
    canvas.height
  );
  ctx.lineTo(r, canvas.height);
  ctx.quadraticCurveTo(0, canvas.height, 0, canvas.height - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.clip();

  // Draw original image into the clipped path
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Convert back to Uint8Array PNG bytes
  const roundedBytes = await new Promise<Uint8Array>((resolve, reject) => {
    canvas.toBlob((outBlob) => {
      if (!outBlob) {
        // Fallback: no transformation
        resolve(pngBytes);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        resolve(new Uint8Array(reader.result as ArrayBuffer));
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(outBlob);
    }, "image/png");
  });

  return roundedBytes;
}

/** Formats the UTC timestamp into a user-friendly, stable string. */
function formatTimestamp(timestampUtc: string): string {
  const parsed = new Date(timestampUtc);
  if (Number.isNaN(parsed.getTime())) {
    return timestampUtc;
  }

  const formatter = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });

  return `${formatter.format(parsed)} UTC`;
}

/** Presents raw byte counts using the nearest human readable unit. */
function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "n/a";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const units = ["KB", "MB", "GB", "TB"] as const;
  let value = bytes;
  let unitIndex = -1;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  const precision = value >= 10 ? 0 : 1;
  return `${value.toFixed(precision)} ${units[unitIndex]}`;
}

/** Converts the aiDna telemetry into printable lines for the PDF. */
function describeAiDna(aiDna: AiDna): string[] {
  const lines: string[] = [
    `Category: ${aiDna.category.toUpperCase()}`,
    " ",
    `Size: ${formatBytes(aiDna.fileSizeBytes)}`,
  ];

  if (aiDna.mimeType) {
    lines.push(" ", `MIME: ${aiDna.mimeType}`);
    lines.push(" ");
  }

  switch (aiDna.category) {
    case "image": {
      const { width, height, colorSpace } = aiDna;
      if (width && height) {
        lines.push(" ", `Resolution: ${width} × ${height}`);
      }
      if (colorSpace) {
        lines.push(" ", `Color: ${colorSpace}`);
      }
      break;
    }
    case "video": {
      const { width, height, durationSeconds, frameRate } = aiDna;
      if (width && height) {
        lines.push("", `Frame: ${width} × ${height}`);
      }
      if (durationSeconds != null) {
        lines.push(
          "",
          `Duration: ${durationSeconds / 60}:${durationSeconds % 60}`
        );
      }
      if (frameRate != null) {
        lines.push("", `FPS: ${frameRate}`);
      }
      break;
    }
    case "audio": {
      const { durationSeconds, bitrateKbps, sampleRateHz } = aiDna;
      if (durationSeconds != null) {
        lines.push(
          "",
          `Duration: ${durationSeconds / 60}:${durationSeconds % 60}`
        );
      }
      if (bitrateKbps != null) {
        lines.push("", `Bitrate: ${bitrateKbps} kbps`);
      }
      if (sampleRateHz != null) {
        lines.push("", `Sample rate: ${sampleRateHz} Hz`);
      }
      break;
    }
    case "document": {
      if (aiDna.pageCount != null) {
        lines.push("", `Pages: ${aiDna.pageCount}`);
      }
      if (aiDna.colorSpace) {
        lines.push("", `Color: ${aiDna.colorSpace}`);
      }
      break;
    }
    case "AI Logic": {
      if (aiDna.lineCount != null) {
        lines.push("", `Lines: ${aiDna.lineCount}`);
      }
      if (aiDna.encoding) {
        lines.push("", `Encoding: ${aiDna.encoding}`);
      }
      break;
    }
  }

  return lines;
}

/**
 * Generates a single-page Gold Card PDF that matches the provided visual brief.
 * Assembles the Gold Card PDF end-to-end, embedding the art, copy, and metrics.
 */
export async function generateGoldCardPdf(
  input: GoldCardPdfInput
): Promise<Uint8Array> {
  const {
    originCrestId,
    shortHashFile,
    fileType,
    category,
    aiDna,
    timestampUtc,
    packageType,
  } = input;

  // Single-page, portrait-oriented canvas sized to the Illustrator handoff.
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 842]);
  const { width, height } = page.getSize();

  // Fetch all required raster assets in parallel for performance.
  const assetBytes = await Promise.all([
    loadPublicAsset(GOLD_CARD_ASSETS.background),
    loadPublicAsset(GOLD_CARD_ASSETS.header),
    loadPublicAsset(GOLD_CARD_ASSETS.timestamp),
    loadPublicAsset(GOLD_CARD_ASSETS.category),
    loadPublicAsset(GOLD_CARD_ASSETS.aidna),
    loadPublicAsset(GOLD_CARD_ASSETS.brand),
  ]);

  // Apply 20px rounded corners to the background image.
  const roundedBackgroundBytes = await roundImageCorners(assetBytes[0], 20);

  const [
    backgroundImage,
    headerImage,
    timestampImage,
    categoryImage,
    aidnaImage,
    brandImage,
  ] = await Promise.all([
    pdfDoc.embedPng(roundedBackgroundBytes),
    ...assetBytes.slice(1).map((bytes) => pdfDoc.embedPng(bytes)),
  ]);

  const titleFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const bodyFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const bodyColor = rgb(0.985, 0.985, 0.985);

  // 1) Paint the entire page with a dark color so transparent corners are NOT white.
  //    Tweak this rgb() to match your gold/black background edge if needed.
  const pageBackgroundColor = rgb(0, 0, 0);
  page.drawRectangle({
    x: 0,
    y: 0,
    width,
    height,
    color: pageBackgroundColor,
  });

  // 2) Draw the rounded background image on top.
  page.drawImage(backgroundImage, {
    x: 0,
    y: 0,
    width,
    height,
  });

  // Helper keeps headline/value text perfectly centered on the page width.
  const drawCenteredText = (
    text: string,
    y: number,
    font: PDFFont,
    size: number,
    color = bodyColor
  ) => {
    const textWidth = font.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: (width - textWidth) / 2,
      y,
      font,
      size,
      color,
    });
  };

  const headerDims = headerImage.scaleToFit(width * 0.75, 120);
  const headerX = (width - headerDims.width) / 2;
  const headerY = height - headerDims.height - 74;

  page.drawImage(headerImage, {
    x: headerX,
    y: headerY,
    width: headerDims.width,
    height: headerDims.height,
  });

  const originIdY = headerY - 32;
  drawCenteredText(originCrestId, originIdY, titleFont, 18);

  const lineHeight = 14;
  const leftColumnX = 80;
  let sectionCursor = originIdY - 32;

  // Reusable block to render icon + multiline label content.
  const drawIconSection = (icon: PDFImage, text: string) => {
    const iconWidth = icon.width / 2;
    const iconHeight = icon.height / 2;
    const iconY = sectionCursor - iconHeight;

    page.drawImage(icon, {
      x: leftColumnX - 50,
      y: iconY,
      width: iconWidth,
      height: iconHeight,
    });

    const textY = iconY - 20;
    page.drawText(text, {
      x: leftColumnX - 40,
      y: textY,
      font: bodyFont,
      size: 15,
      color: bodyColor,
      maxWidth: width - leftColumnX * 2,
      lineHeight,
    });

    const lines = Math.max(text.split("\n").length, 1);
    sectionCursor = textY - lines * lineHeight - 30;
  };

  drawIconSection(timestampImage, formatTimestamp(timestampUtc));

  drawIconSection(
    categoryImage,
    `${fileType.toUpperCase()} · .${category.toUpperCase()}`
  );

  drawIconSection(aidnaImage, describeAiDna(aiDna).join("\n"));

  const brandDims = brandImage.scaleToFit(width * 0.4, 64);
  page.drawImage(brandImage, {
    x: (width - brandDims.width) / 2,
    y: 78,
    width: brandDims.width * 1.2,
    height: brandDims.height * 1.2,
  });

  const pdfBytes = await pdfDoc.save();
  return pdfBytes;
}
