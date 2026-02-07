// supabase/functions/registry-request-origincrest/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const PADDLE_API_KEY = Deno.env.get("PADDLE_API_KEY");
const PADDLE_ENV = Deno.env.get("PADDLE_ENV") ?? "sandbox";
const PADDLE_API_BASE = PADDLE_ENV === "live" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
const ORIGINCREST_SECRET = Deno.env.get("ORIGINCREST_SECRET") ?? "dev-secret-change-me";
serve(async (req)=>{
  if (req.method === "OPTIONS") return jsonResponse("ok");
  if (req.method !== "POST") return jsonResponse({
    error: "Method not allowed"
  }, 405);
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    global: {
      headers: {
        Authorization: req.headers.get("Authorization") ?? ""
      }
    }
  });
  // 1) Auth
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    console.error("Unauthorized", authError);
    return jsonResponse({
      error: "Unauthorized"
    }, 401);
  }
  // 2) Parse & validate basic fields
  let body;
  try {
    body = await req.json();
  } catch  {
    return jsonResponse({
      error: "Invalid JSON body"
    }, 400);
  }
  const { file_type, category, full_hash_file, short_hash_file, file_size_bytes, ai_dna, package_type, timestamp_utc, transaction_id } = body;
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
  if (full_hash_file.length !== 64 || short_hash_file.length !== 8) {
    return jsonResponse({
      error: "Invalid file hash format"
    }, 400);
  }
  if (package_type !== "BASIC" && package_type !== "PRO") {
    return jsonResponse({
      error: "Invalid package_type"
    }, 400);
  }
  // 3) Verify Paddle transaction
  const paddleRes = await fetch(`${PADDLE_API_BASE}/transactions/${transaction_id}`, {
    headers: {
      Authorization: `Bearer ${PADDLE_API_KEY}`,
      "Content-Type": "application/json"
    }
  });
  if (!paddleRes.ok) {
    const text = await paddleRes.text();
    console.error("Paddle transaction fetch error:", paddleRes.status, text);
    return jsonResponse({
      error: "Payment verification failed. Upload aborted."
    }, 400);
  }
  const paddleJson = await paddleRes.json();
  const status = paddleJson?.data?.status;
  const custom = paddleJson?.data?.custom_data ?? {};
  if (status !== "completed") {
    return jsonResponse({
      error: "Payment unsuccessful. Upload aborted."
    }, 400);
  }
  if (custom.supabase_user_id !== user.id) {
    console.error("User mismatch:", custom.supabase_user_id, user.id);
    return jsonResponse({
      error: "Payment/user mismatch"
    }, 400);
  }
  if (custom.package_type !== package_type) {
    console.error("Package mismatch:", custom.package_type, package_type);
    return jsonResponse({
      error: "Payment/package mismatch"
    }, 400);
  }
  // 4) Generate OriginCrestID (deterministic)
  const origincrest_id = await generateOriginCrestId({
    fullHashFile: full_hash_file,
    userId: user.id
  });
  // NOTE: no DB insert here — this function only generates the ID.
  // The final registry write will happen later with certificate hashes.
  return jsonResponse({
    origincrest_id,
    user_id: user.id,
    package_type,
    file_type,
    category,
    timestamp_utc
  }, 200);
});
// Helper: HMAC(full_hash_file + ":" + user_id) -> "OC-XXXX-XXXX-XXXX"
async function generateOriginCrestId(opts) {
  const { fullHashFile, userId } = opts;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(ORIGINCREST_SECRET), {
    name: "HMAC",
    hash: "SHA-256"
  }, false, [
    "sign"
  ]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${fullHashFile}:${userId}`));
  const hex = bufferToHex(new Uint8Array(sig)).toUpperCase();
  const s1 = hex.slice(0, 4);
  const s2 = hex.slice(4, 8);
  const s3 = hex.slice(8, 12);
  return `OC-${s1}-${s2}-${s3}`;
}
function bufferToHex(buf) {
  return Array.from(buf).map((b : number)=>b.toString(16).padStart(2, "0")).join("");
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      // Allow your dev origin or "*" (for now)
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      // 👇 VERY IMPORTANT: include authorization here
      "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",
    },
  });
}
