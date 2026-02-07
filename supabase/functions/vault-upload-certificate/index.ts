// supabase/functions/vault-upload-certificate/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const AES_KEY_BASE64 = Deno.env.get("VAULT_AES_KEY_BASE64") ?? "dev-secret-change-me"; // Fallback to dev key if not set

const STORAGE_BUCKET = "certificate-vault"; // create this bucket in Supabase Storage

interface VaultUploadBody {
  certificate_pdf_base64: string;
  full_hash_certificate?: string;
  short_hash_certificate?: string;
  registry_id?: string; // Add this - needed to create vault_entries record
}

serve(async (req) => {
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return json({ error: "Unauthorized" }, 401);
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user) {
    return json({ error: "Unauthorized" }, 401);
  }
  const userId = userData.user.id;

  let body: VaultUploadBody;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  if (!body.certificate_pdf_base64) {
    return json({ error: "Missing certificate_pdf_base64" }, 400);
  }

  // Clean and validate base64 string
  let cleanedBase64: string;
  try {
    cleanedBase64 = cleanBase64String(body.certificate_pdf_base64);
  } catch (error) {
    console.error("Base64 cleaning error:", error);
    return json({ 
      error: "Invalid base64 format",
      details: error instanceof Error ? error.message : "Unknown error"
    }, 400);
  }

  // 1) Decode base64 PDF
  let pdfBytes: Uint8Array;
  try {
    pdfBytes = decodeBase64(cleanedBase64);
  } catch (error) {
    console.error("Base64 decoding error:", error);
    return json({ 
      error: "Failed to decode base64 PDF",
      details: error instanceof Error ? error.message : "Invalid base64 string"
    }, 400);
  }

  if (pdfBytes.length === 0) {
    return json({ error: "Decoded PDF is empty" }, 400);
  }

  // Validate it's actually a PDF (check PDF magic bytes: %PDF)
  if (pdfBytes.length < 4 || 
      String.fromCharCode(pdfBytes[0], pdfBytes[1], pdfBytes[2], pdfBytes[3]) !== "%PDF") {
    console.warn("Warning: Decoded data does not appear to be a valid PDF");
  }

  // 2) Get AES key - use env var if set, otherwise generate from dev secret
  let aesKeyBytes: Uint8Array;
  try {
    const envKey = Deno.env.get("VAULT_AES_KEY_BASE64");
    
    if (envKey) {
      // Environment variable is set - clean and decode it
      console.log("Using AES key from VAULT_AES_KEY_BASE64 environment variable");
      const cleanedAesKey = cleanBase64String(envKey);
      aesKeyBytes = decodeBase64(cleanedAesKey);
      
      // Validate key length (AES-256 requires 32 bytes = 256 bits)
      if (aesKeyBytes.length !== 32) {
        throw new Error(`AES key must be 32 bytes (256 bits), got ${aesKeyBytes.length} bytes`);
      }
    } else {
      // No environment variable - generate key from dev secret using SHA-256
      console.warn("WARNING: VAULT_AES_KEY_BASE64 not set. Using development key derived from 'dev-secret-change-me'");
      const devSecret = "dev-secret-change-me";
      const encoder = new TextEncoder();
      const secretBytes = encoder.encode(devSecret);
      
      // Hash the secret to get exactly 32 bytes (SHA-256 produces 32 bytes)
      const hashBuffer = await crypto.subtle.digest("SHA-256", secretBytes);
      aesKeyBytes = new Uint8Array(hashBuffer);
      
      // SHA-256 always produces 32 bytes, so no need to validate length
    }
  } catch (error) {
    console.error("AES key processing error:", error);
    return json({ 
      error: "Failed to process AES key",
      details: error instanceof Error ? error.message : "Invalid AES key format. Ensure VAULT_AES_KEY_BASE64 is a valid base64-encoded 32-byte key."
    }, 500);
  }

  let encrypted: Uint8Array;
  let iv: Uint8Array;
  try {
    const result = await encryptAesGcm(pdfBytes, aesKeyBytes);
    encrypted = result.encrypted;
    iv = result.iv;
  } catch (error) {
    console.error("Encryption error:", error);
    return json({ error: "Failed to encrypt certificate" }, 500);
  }

  // Store IV + encrypted data together: [12 bytes IV][encrypted data]
  // This allows us to decrypt later without storing IV separately
  const ivAndEncrypted = new Uint8Array(iv.length + encrypted.length);
  ivAndEncrypted.set(iv, 0);
  ivAndEncrypted.set(encrypted, iv.length);

  // 3) Store in Supabase Storage as <userId>/<random>.bin
  const vaultId = crypto.randomUUID();
  const objectPath = `${userId}/${vaultId}.bin`;

  // Create a service role client for storage operations (bypasses RLS)
  // This is necessary because Storage RLS policies might block operations
  // when called from another edge function
  const storageSupabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  const storageClient = storageSupabase.storage.from(STORAGE_BUCKET);

  const uploadRes = await storageClient.upload(
    objectPath,
    new Blob([ivAndEncrypted]),  // Upload IV + encrypted data together
    {
      upsert: false,
      contentType: "application/octet-stream",
    },
  );

  if (uploadRes.error) {
    console.error("Vault upload error:", uploadRes.error);
    return json({ error: "Failed to store certificate" }, 500);
  }

  const vault_certificate_path = objectPath; // path inside bucket

  // 4) Create vault_entries record if registry_id is provided
  if (body.registry_id) {
    const { error: vaultError } = await supabase
      .from("vault_entries")
      .insert({
        registry_id: body.registry_id,
        user_id: userId,
        storage_path: vault_certificate_path,
        locked: false, // Not downloaded yet
      });

    if (vaultError) {
      console.error("Failed to create vault_entries record:", vaultError);
      // Don't fail the upload - storage is already successful
      // The download function can create it on first access if needed
    } else {
      console.log("Vault entry created for registry_id:", body.registry_id);
    }
  }

  return json(
    {
      vault_certificate_path,
    },
    200,
  );
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

/**
 * Cleans and validates a base64 string by:
 * 1. Removing data URL prefix if present (e.g., "data:application/pdf;base64,")
 * 2. Removing whitespace, newlines, and other invalid characters
 * 3. Validating base64 format
 */
function cleanBase64String(b64: string): string {
  if (typeof b64 !== "string" || b64.length === 0) {
    throw new Error("Base64 string must be a non-empty string");
  }

  // Remove data URL prefix if present
  let cleaned = b64.trim();
  if (cleaned.includes(",")) {
    cleaned = cleaned.split(",").pop() || cleaned;
  }

  // Remove all whitespace, newlines, and other invalid characters
  cleaned = cleaned.replace(/\s/g, "");

  // Validate base64 format (only contains A-Z, a-z, 0-9, +, /, and = for padding)
  const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
  if (!base64Regex.test(cleaned)) {
    throw new Error("Invalid base64 characters detected");
  }

  // Validate padding (base64 strings should have 0, 1, or 2 padding characters at the end)
  const paddingCount = (cleaned.match(/=/g) || []).length;
  if (paddingCount > 2) {
    throw new Error("Invalid base64 padding");
  }

  // Check if length is valid (base64 length should be multiple of 4 after padding)
  if (cleaned.length % 4 !== 0 && paddingCount === 0) {
    // Add padding if needed
    const paddingNeeded = 4 - (cleaned.length % 4);
    cleaned += "=".repeat(paddingNeeded);
  }

  return cleaned;
}

/**
 * Decodes a cleaned base64 string to Uint8Array
 */
function decodeBase64(b64: string): Uint8Array {
  try {
    const raw = atob(b64);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      out[i] = raw.charCodeAt(i);
    }
    return out;
  } catch (error) {
    throw new Error(`Base64 decoding failed: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

async function encryptAesGcm(
  plaintext: Uint8Array,
  keyBytes: Uint8Array,
): Promise<{ encrypted: Uint8Array; iv: Uint8Array }> {
  const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV

  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-GCM" },
    false,
    ["encrypt"],
  );

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plaintext,
  );

  return {
    encrypted: new Uint8Array(ciphertext),
    iv,
  };
}
