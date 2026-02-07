// supabase/functions/registry-intake-mockup/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
// ---------- ENV ----------
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
// strict category check
function isValidCategory(value) {
  return value === "image" || value === "video" || value === "audio" || value === "document" || value === "AI Logic";
}
// whitelist extensions per category
const CATEGORY_EXTENSION_MAP = {
  image: [
    "jpg",
    "jpeg",
    "png",
    "webp"
  ],
  video: [
    "mp4",
    "mov"
  ],
  audio: [
    "wav",
    "mp3",
    "m4a"
  ],
  document: [
    "pdf"
  ],
  ["AI Logic"]: [
    "txt",
    "md",
    "yaml",
    "yml",
    "jsonl"
  ]
};
function isExtensionAllowedForCategory(category, extRaw) {
  const ext = extRaw.toLowerCase();
  const allowed = CATEGORY_EXTENSION_MAP[category] ?? [];
  return allowed.includes(ext);
}
function isValidSha256Hex64(value) {
  return typeof value === "string" && value.length === 64 && /^[0-9a-fA-F]+$/.test(value);
}
function isValidShortHash(value) {
  return typeof value === "string" && value.length === 8 && /^[0-9a-fA-F]+$/.test(value);
}
// OriginCrestID = "OC-" + first 12 chars of full_hash_file, grouped 4-4-4
function generateOriginCrestIdFromFileHash(fullHashFile) {
  const prefix = fullHashFile.slice(0, 12).toUpperCase();
  const s1 = prefix.slice(0, 4);
  const s2 = prefix.slice(4, 8);
  const s3 = prefix.slice(8, 12);
  return `OC-${s1}-${s2}-${s3}`;
}
function jsonResponse(body, status = 200) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
    }
  });
}
// ---------- MAIN HANDLER ----------
serve(async (req)=>{
  if (req.method === "OPTIONS") {
    return jsonResponse("ok", 200);
  }
  if (req.method !== "POST") {
    return jsonResponse({
      error: "Method not allowed"
    }, 405);
  }
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    global: {
      headers: {
        Authorization: req.headers.get("Authorization") ?? ""
      }
    }
  });
  // 1) Auth
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user) {
    return jsonResponse({
      error: "Unauthorized"
    }, 401);
  }
  const userId = userData.user.id;
  // 2) Parse body
  let body;
  try {
    body = await req.json();
  } catch  {
    return jsonResponse({
      error: "Invalid JSON body"
    }, 400);
  }
  const { origincrest_id: clientOriginCrestId, file_type, category, full_hash_file, short_hash_file, full_hash_certificate, short_hash_certificate, file_size_bytes, pdfBase64, ai_dna, timestamp_utc, package_type } = body;
  // 3) Validate payload
  if (!isValidCategory(file_type)) {
    return jsonResponse({
      error: "Invalid file_type"
    }, 400);
  }
  if (typeof category !== "string" || !isExtensionAllowedForCategory(file_type, category)) {
    return jsonResponse({
      error: "Invalid or unsupported category"
    }, 400);
  }
  if (!isValidSha256Hex64(full_hash_file)) {
    return jsonResponse({
      error: "Invalid full_hash_file"
    }, 400);
  }
  if (!isValidShortHash(short_hash_file)) {
    return jsonResponse({
      error: "Invalid short_hash_file"
    }, 400);
  }
  if (!isValidSha256Hex64(full_hash_certificate)) {
    return jsonResponse({
      error: "Invalid full_hash_certificate"
    }, 400);
  }
  if (!isValidShortHash(short_hash_certificate)) {
    return jsonResponse({
      error: "Invalid short_hash_certificate"
    }, 400);
  }
  if (typeof file_size_bytes !== "number" || !Number.isFinite(file_size_bytes) || file_size_bytes <= 0) {
    return jsonResponse({
      error: "Invalid file_size_bytes"
    }, 400);
  }
  if (typeof timestamp_utc !== "string") {
    return jsonResponse({
      error: "Invalid timestamp_utc"
    }, 400);
  }
  if (typeof ai_dna !== "object" || ai_dna === null) {
    return jsonResponse({
      error: "Invalid ai_dna"
    }, 400);
  }
  if (package_type !== "BASIC" && package_type !== "PRO" && package_type !== "testBasic" && package_type !== "testPro") {
    return jsonResponse({
      error: "Invalid package_type"
    }, 400);
  }
  // Map testBasic/testPro -> BASIC/PRO for DB enum
  const normalizedPackage = package_type === "testBasic" ? "BASIC" : package_type === "testPro" ? "PRO" : package_type;
  // 4) Generate OriginCrestID from full_hash_file (ignore client value)
  const serverOriginCrestId = generateOriginCrestIdFromFileHash(full_hash_file);
  if (typeof clientOriginCrestId === "string" && clientOriginCrestId !== serverOriginCrestId) {
    console.warn("OriginCrestID mismatch (mock):", clientOriginCrestId, serverOriginCrestId);
  }
  // 5) Duplicate check: ONE full_hash_file = ONE unique file
  const { data: existing, error: dupError } = await supabase.from("registry_entries").select("registry_id").eq("full_hash_file", full_hash_file).maybeSingle();
  if (dupError) {
    console.error("Mock registry duplicate lookup error:", dupError);
    return jsonResponse({
      error: "Registry lookup failed"
    }, 500);
  }
  if (existing) {
    return jsonResponse({
      error: "File already registered."
    }, 409);
  }
  // 6) Insert registry row FIRST to get registry_id
  const now = new Date().toISOString();
  
  // Insert registry entry first (without vault_certificate_path for now)
  const { data: inserted, error: insertError } = await supabase.from("registry_entries").insert({
    user_id: userId,
    origincrest_id: serverOriginCrestId,
    file_type,
    category,
    full_hash_file,
    short_hash_file,
    full_hash_certificate,
    short_hash_certificate,
    ai_dna_json: ai_dna,
    file_size_bytes,
    timestamp_utc,
    uploaded_at: now,
    package_type: normalizedPackage,
    vault_certificate_path: null, // Will be updated after vault upload
    status: "active"
  }).select("registry_id, origincrest_id, short_hash_file, short_hash_certificate, package_type").single();

  if (insertError || !inserted) {
    console.error("Mock registry insert error:", insertError);
    return jsonResponse({
      error: "Failed to insert registry entry"
    }, 500);
  }

  const registryId = inserted.registry_id;

  // 7) Upload to vault if PRO package (now we have registry_id)
  let vaultPath: string | null = null;
  
  if (package_type === "testPro") {
    if (!pdfBase64) {
      // Rollback: delete the registry entry we just created
      await supabase.from("registry_entries").delete().eq("registry_id", registryId);
      return jsonResponse({
        error: "Missing pdfBase64 for testPro package"
      }, 400);
    }

    console.log("Uploading certificate to vault for registry_id:", registryId);
    
    // Pass the Authorization header when invoking the vault function
    const authHeader = req.headers.get("Authorization") ?? "";
    
    const { data: certificateData, error: certificateError } = await supabase.functions.invoke("vault-upload-certificate", {
      body: {
        certificate_pdf_base64: pdfBase64,
        full_hash_certificate,
        short_hash_certificate,
        registry_id: registryId  // Now we can pass registry_id!
      },
      headers: {
        Authorization: authHeader
      }
    });
    
    if (certificateError || !certificateData?.vault_certificate_path) {
      console.error("Vault upload error:", certificateError);
      // Rollback: delete the registry entry we just created
      await supabase.from("registry_entries").delete().eq("registry_id", registryId);
      return jsonResponse({
        error: "Failed to upload certificate"
      }, 500);
    }
    
    vaultPath = certificateData.vault_certificate_path;
    console.log("vault-path : ", vaultPath);

    // Update registry entry with vault_certificate_path
    // Use service role client to bypass RLS for this update
    const serviceRoleSupabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
    
    const { error: updateError } = await serviceRoleSupabase
      .from("registry_entries")
      .update({ vault_certificate_path: vaultPath })
      .eq("registry_id", registryId);

    if (updateError) {
      console.error("Failed to update registry entry with vault path:", updateError);
      // Log the full error to see what's happening
      console.error("Update error details:", JSON.stringify(updateError, null, 2));
    } else {
      console.log("Successfully updated registry entry with vault path");
    }
  }

  return jsonResponse({
    registry_id: inserted.registry_id,
    origincrest_id: inserted.origincrest_id,
    short_hash_file: inserted.short_hash_file,
    short_hash_certificate: inserted.short_hash_certificate,
    package_type: inserted.package_type
  }, 201);
});
