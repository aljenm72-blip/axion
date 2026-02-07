import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const AES_KEY_BASE64 = Deno.env.get("VAULT_AES_KEY_BASE64") ?? "dev-secret-change-me";

const STORAGE_BUCKET = "certificate-vault";

interface VaultDownloadBody {
  vault_certificate_path: string;
  registry_id?: string; // Optional: to track in vault_entries table
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return cors();
  }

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

  let body: VaultDownloadBody;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  if (!body.vault_certificate_path) {
    return json({ error: "Missing vault_certificate_path" }, 400);
  }

  // Validate the path belongs to the user (security check)
  if (!body.vault_certificate_path.startsWith(`${userId}/`)) {
    return json({ error: "Unauthorized: Certificate path does not belong to user" }, 403);
  }

  // Check if already downloaded (one-time download)
  if (body.registry_id) {
    const { data: vaultEntry, error: vaultError } = await supabase
      .from("vault_entries")
      .select("locked")
      .eq("registry_id", body.registry_id)
      .eq("user_id", userId)
      .maybeSingle();

    if (vaultError) {
      console.error("Vault entry lookup error:", vaultError);
    } else if (vaultEntry?.locked) {
      return json({ 
        error: "Certificate already downloaded",
        message: "This certificate can only be downloaded once and has already been accessed."
      }, 403);
    }
  }

  // Download encrypted blob from storage
  const storageSupabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  const storageClient = storageSupabase.storage.from(STORAGE_BUCKET);
  const { data: encryptedBlob, error: downloadError } = await storageClient.download(
    body.vault_certificate_path
  );

  if (downloadError || !encryptedBlob) {
    console.error("Storage download error:", downloadError);
    return json({ error: "Failed to download certificate from storage" }, 500);
  }

  // Convert blob to Uint8Array
  const encryptedArray = new Uint8Array(await encryptedBlob.arrayBuffer());

  // Extract IV (first 12 bytes) and encrypted data (rest)
  if (encryptedArray.length < 12) {
    return json({ error: "Invalid encrypted data format" }, 500);
  }

  const iv = encryptedArray.slice(0, 12);
  const encrypted = encryptedArray.slice(12);

  // Get AES key (same logic as upload)
  let aesKeyBytes: Uint8Array;
  try {
    const envKey = Deno.env.get("VAULT_AES_KEY_BASE64");
    
    if (envKey) {
      const cleanedAesKey = cleanBase64String(envKey);
      aesKeyBytes = decodeBase64(cleanedAesKey);
      if (aesKeyBytes.length !== 32) {
        throw new Error(`AES key must be 32 bytes, got ${aesKeyBytes.length} bytes`);
      }
    } else {
      const devSecret = "dev-secret-change-me";
      const encoder = new TextEncoder();
      const secretBytes = encoder.encode(devSecret);
      const hashBuffer = await crypto.subtle.digest("SHA-256", secretBytes);
      aesKeyBytes = new Uint8Array(hashBuffer);
    }
  } catch (error) {
    console.error("AES key processing error:", error);
    return json({ error: "Failed to process AES key" }, 500);
  }

  // Decrypt the PDF
  let pdfBytes: Uint8Array;
  try {
    pdfBytes = await decryptAesGcm(encrypted, aesKeyBytes, iv);
  } catch (error) {
    console.error("Decryption error:", error);
    return json({ error: "Failed to decrypt certificate" }, 500);
  }

  // Mark as downloaded (one-time download)
  if (body.registry_id) {
    // Try to update or insert vault_entries
    const { error: lockError } = await supabase
      .from("vault_entries")
      .upsert({
        registry_id: body.registry_id,
        user_id: userId,
        storage_path: body.vault_certificate_path,
        locked: true, // Mark as downloaded
      }, {
        onConflict: "registry_id"
      });

    if (lockError) {
      console.error("Failed to lock vault entry:", lockError);
      // Continue anyway - we've already decrypted
    }
  }

  // Convert PDF bytes to base64 for response
  const base64Pdf = encodeBase64(pdfBytes);

  return json({
    pdf_base64: base64Pdf,
    message: "Certificate downloaded successfully. This was a one-time download."
  }, 200);
});

function cors(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Max-Age": "86400",
    },
  });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    },
  });
}

function cleanBase64String(b64: string): string {
  if (typeof b64 !== "string" || b64.length === 0) {
    throw new Error("Base64 string must be a non-empty string");
  }
  let cleaned = b64.trim();
  if (cleaned.includes(",")) {
    cleaned = cleaned.split(",").pop() || cleaned;
  }
  cleaned = cleaned.replace(/\s/g, "");
  const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
  if (!base64Regex.test(cleaned)) {
    throw new Error("Invalid base64 characters detected");
  }
  const paddingCount = (cleaned.match(/=/g) || []).length;
  if (paddingCount > 2) {
    throw new Error("Invalid base64 padding");
  }
  if (cleaned.length % 4 !== 0 && paddingCount === 0) {
    const paddingNeeded = 4 - (cleaned.length % 4);
    cleaned += "=".repeat(paddingNeeded);
  }
  return cleaned;
}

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

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function decryptAesGcm(
  ciphertext: Uint8Array,
  keyBytes: Uint8Array,
  iv: Uint8Array,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-GCM" },
    false,
    ["decrypt"],
  );

  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext,
  );

  return new Uint8Array(plaintext);
}
