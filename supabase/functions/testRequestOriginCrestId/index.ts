// supabase/functions/registry-request-origincrest/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
serve(async (req)=>{
  if (req.method === "OPTIONS") return jsonResponse("ok");
  if (req.method !== "POST") {
    return jsonResponse({
      error: "Method not allowed"
    }, 405);
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    global: {
      headers: {
        Authorization: req.headers.get("Authorization") ?? ""
      }
    }
  });
  // 1) Auth – still required
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    console.error("Unauthorized", authError);
    return jsonResponse({
      error: "Unauthorized"
    }, 401);
  }
  // 2) Parse & basic validation
  let body;
  try {
    body = await req.json();
  } catch  {
    return jsonResponse({
      error: "Invalid JSON body"
    }, 400);
  }
  const { file_type, category, full_hash_file, short_hash_file, file_size_bytes, ai_dna, package_type, timestamp_utc } = body;
  // Validate file_type
  if (![
    "image",
    "video",
    "audio",
    "document",
    "AI Logic"
  ].includes(file_type)) {
    return jsonResponse({
      error: "Invalid file_type"
    }, 400);
  }
  // Simple category check (you can plug your isExtensionAllowedForCategory here)
  if (typeof category !== "string" || category.length === 0) {
    return jsonResponse({
      error: "Invalid category"
    }, 400);
  }
  // full_hash_file: 64 hex
  if (typeof full_hash_file !== "string" || full_hash_file.length !== 64 || !/^[0-9a-fA-F]+$/.test(full_hash_file)) {
    return jsonResponse({
      error: "Invalid full_hash_file"
    }, 400);
  }
  // short_hash_file: 8 hex
  if (typeof short_hash_file !== "string" || short_hash_file.length !== 8 || !/^[0-9a-fA-F]+$/.test(short_hash_file)) {
    return jsonResponse({
      error: "Invalid short_hash_file"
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
  // 3) TEST MODE: no Paddle verification — just generate OriginCrestID
  const origincrest_id = generateOriginCrestIdFromFileHash(full_hash_file);
  return jsonResponse({
    origincrest_id,
    user_id: user.id,
    package_type,
    file_type,
    category,
    timestamp_utc,
    short_hash_file
  }, 200);
});
// OriginCrestID = "OC-" + first 12 chars of full_hash_file, grouped 4-4-4
function generateOriginCrestIdFromFileHash(fullHashFile) {
  const prefix = fullHashFile.slice(0, 12).toUpperCase(); // 12 hex chars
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
      // Allow your dev origin or "*" (for now)
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      // 👇 VERY IMPORTANT: include authorization here
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
    }
  });
}
