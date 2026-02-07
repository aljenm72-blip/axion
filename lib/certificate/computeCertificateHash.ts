// lib/certificate/computeCertificateHash.ts

/**
 * Returns the browser's SubtleCrypto instance (WebCrypto API).
 *
 * This function:
 * - Ensures we are in a browser environment (`window` exists)
 * - Ensures `window.crypto.subtle` is available
 *
 * Throws:
 * - Error if called on the server, or if WebCrypto is not supported
 */
export function getSubtleCrypto(): SubtleCrypto {
  if (typeof window === "undefined" || !window.crypto || !window.crypto.subtle) {
    throw new Error("WebCrypto is not available in this environment.");
  }
  return window.crypto.subtle;
}

/**
 * Converts an ArrayBuffer (raw bytes) into a lowercase hex string.
 *
 * Example:
 * - Input bytes: [0x12, 0xAF]
 * - Output string: "12af"
 *
 * This is used to convert the SHA-256 digest into a 64-char hex string.
 */
export function bufferToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const hex: string[] = [];

  for (let i = 0; i < bytes.length; i++) {
    // Convert each byte to 2-digit hex, e.g. 5 -> "05", 255 -> "ff"
    hex.push(bytes[i].toString(16).padStart(2, "0"));
  }

  return hex.join("");
}

/**
 * Normalizes different binary input types into a plain ArrayBuffer.
 *
 * Supports:
 * - Blob (including File): uses blob.arrayBuffer()
 * - Uint8Array: slices the underlying buffer to the correct range
 * - ArrayBuffer: returned as-is
 *
 * This allows the hashing function to always work with a simple ArrayBuffer.
 */
export async function normalizeToArrayBuffer(
  input: Uint8Array | ArrayBuffer | Blob
): Promise<ArrayBuffer> {
  // Case 1: Blob or File (File extends Blob)
  if (input instanceof Blob) {
    return await input.arrayBuffer();
  }

  // Case 2: Uint8Array
  if (input instanceof Uint8Array) {
    // Use only the relevant slice of the underlying buffer
    return input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength);
  }

  // Case 3: Already an ArrayBuffer
  return input;
}

/**
 * Computes the SHA-256 hash of a GoldCard PDF (or any PDF-like binary data).
 *
 * Input:
 * - pdfData: can be a Uint8Array, ArrayBuffer, or Blob (e.g. File)
 *
 * Output:
 * - fullHashHex: 64-character hex string (full SHA-256)
 * - shortHashHex: first 8 hex characters (public-safe preview)
 *
 * Notes:
 * - All hashing is done with the browser's WebCrypto API.
 * - No data leaves the browser; only the hex hash is meant to be sent to the backend.
 */
export async function computeCertificateHash(
  pdfData: Uint8Array | ArrayBuffer | Blob
): Promise<{ fullHashHex: string; shortHashHex: string }> {
  // Get a safe SubtleCrypto instance (browser-only)
  const subtle = getSubtleCrypto();

  // Ensure we have a plain ArrayBuffer, regardless of input type
  const buffer = await normalizeToArrayBuffer(pdfData);

  // Compute SHA-256 digest over the entire buffer
  const digest = await subtle.digest("SHA-256", buffer);

  // Convert digest bytes to a 64-char hex string
  const fullHashHex = bufferToHex(digest);

  // Derive the short public-safe hash (first 8 chars)
  const shortHashHex = fullHashHex.slice(0, 8);

  return { fullHashHex, shortHashHex };
}
