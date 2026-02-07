// app/api/hashcheck/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Narrow type guard: checks that a value is a 64-char hex string.
 */
function isHex64(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/i.test(value);
}

/**
 * Masks an OriginCrest ID so only a safe suffix is shown publicly.
 * Example:
 *  - Input:  "OC-AB12-CD34"
 *  - Output: "OC-••••-CD34"
 */
function maskOriginCrestId(origincrestId: string): string {
  const parts = origincrestId.split("-");
  if (parts.length < 3) return "OC-••••-••••";
  const last = parts[parts.length - 1];
  return `OC-••••-${last}`;
}

/**
 * POST /api/hashcheck
 *
 * Input JSON:
 *  { "full_hash_file": "<64-char hex SHA256>" }
 *
 * Behavior:
 *  - Validates hash format
 *  - Looks up registry_entries by full_hash_file (private hash)
 *  - Returns:
 *      { status: "NOT_REGISTERED" }
 *    or
 *      {
 *        status: "REGISTERED",
 *        short_hash_file,
 *        ai_dna,
 *        timestamp_utc,
 *        masked_origincrest_id,
 *        package_type
 *      }
 *
 * Never returns the full hash or any personal data.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { full_hash_file } = body ?? {};

    // 1) Validate input format early
    if (!isHex64(full_hash_file)) {
      return NextResponse.json(
        { error: "Invalid hash format." },
        { status: 400 }
      );
    }

    // 2) Create Supabase client in the request context ✅
    const supabase = await createClient();

    // 3) Look up the registry entry by full private hash
    const { data, error } = await supabase
      .from("registry_entries")
      .select(
        "short_hash_file, ai_dna_json, timestamp_utc, origincrest_id, package_type"
      )
      .eq("full_hash_file", full_hash_file)
      .maybeSingle();

    if (error) {
      // Helpful for you during dev; doesn’t leak info to the client.
      console.error("Hashcheck query error:", error);

      return NextResponse.json(
        { error: "Internal error." },
        { status: 500 }
      );
    }

    // 4) No entry → NOT_REGISTERED
    if (!data) {
      return NextResponse.json({ status: "NOT_REGISTERED" });
    }

    // 5) Mask OriginCrest ID before returning to client
    const masked_origincrest_id = maskOriginCrestId(data.origincrest_id);

    // 6) Return public-safe payload
    return NextResponse.json({
      status: "REGISTERED",
      short_hash_file: data.short_hash_file,
      ai_dna: data.ai_dna_json,
      timestamp_utc: data.timestamp_utc,
      masked_origincrest_id,
      package_type: data.package_type,
    });
  } catch (err) {
    console.error("Hashcheck request error:", err);
    return NextResponse.json(
      { error: "Invalid Request" },
      { status: 400 }
    );
  }
}
