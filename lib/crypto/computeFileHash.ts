// lib/crypto/computeFileHash.ts

import { getSubtleCrypto, normalizeToArrayBuffer, bufferToHex   } from "../certificate/computeCertificateHash";

/**
 * Computes the SHA-256 hash for any file/binary data.
 *
 * Input:
 * - input: File, Blob, Uint8Array, or ArrayBuffer
 *
 * Output:
 * - fullHashHex: 64-character hex string (full SHA-256)
 * - shortHashHex: first 8 hex characters (public-safe preview)
 *
 * Use this for:
 * - Original user file (image/video/audio/document/developer)
 * - Any arbitrary blob you need a stable hash for
 */
export async function computeFileHash(
    input: Uint8Array | ArrayBuffer | Blob
  ): Promise<{ fullHashHex: string; shortHashHex: string }> {
    const subtle = getSubtleCrypto();
    const buffer = await normalizeToArrayBuffer(input);
    const digest = await subtle.digest("SHA-256", buffer);
    const fullHashHex = bufferToHex(digest);
    const shortHashHex = fullHashHex.slice(0, 8);
    return { fullHashHex, shortHashHex };
  }
  