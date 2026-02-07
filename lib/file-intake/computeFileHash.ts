//It muse be called after validateFile(...) has succeeded.
// import { bufferToHex } from "../crypto/hex";
// import { getSubtleCrypto } from "../crypto/webcrypto";

function getSubtleCrypto(): SubtleCrypto {
    if (typeof window === "undefined" || !window.crypto || !window.crypto.subtle) {
      throw new Error("WebCrypto is not available in this environment.");
    }
    return window.crypto.subtle;
  }
  
function bufferToHex(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    const hex: string[] = [];
    for (let i = 0; i < bytes.length; i++) {
    const byteHex = bytes[i].toString(16).padStart(2, "0");
    hex.push(byteHex);
    }
    return hex.join("");
}
  
/**
 * Computes SHA-256 hash of the entire file using WebCrypto.
 *
 * - Reads the file into an ArrayBuffer
 * - Calls crypto.subtle.digest("SHA-256", buffer)
 * - Returns:
 *    fullHashHex: 64-char SHA-256 hex
 *    shortHashHex: first 8 chars (for public-safe preview)
 */
export async function computeFileHash(file: File): Promise<{
    fullHashHex: string;
    shortHashHex: string;
}> {
   const subtle = getSubtleCrypto();

   // Read entire file into memory; this is acceptable for max 200MB files.
   const arrayBuffer = await file.arrayBuffer();

   const digest = await subtle.digest("SHA-256", arrayBuffer);
   const fullHashHex = bufferToHex(digest);

   // Spec: short_hash_file = first 8 hex chars of the full hash
   const shortHashHex = fullHashHex.slice(0, 8);

   return { fullHashHex, shortHashHex };
}
