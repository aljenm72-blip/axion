// app/api/hashcheck/ultimate/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Narrow type guard: checks that a value is a 64-char hex string.
 */
function isHex64(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/i.test(value);
}

/**
 * POST /api/hashcheck/ultimate
 *
 * Input JSON:
 *  {
 *    "full_hash_file": "<64-char hex>",
 *    "full_hash_certificate": "<64-char hex>"
 *  }
 *
 * Behavior:
 *  - Validates hash format
 *  - Finds registry entry by full_hash_file
 *  - Compares stored full_hash_certificate with provided one
 *  - Returns:
 *      { status: "MATCH" }
 *      { status: "INVALID_CERTIFICATE" }
 *      { status: "NOT_REGISTERED" }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { full_hash_file, full_hash_certificate } = body ?? {};

    if (!isHex64(full_hash_file) || !isHex64(full_hash_certificate)) {
      return NextResponse.json(
        { error: "Invalid hash format." },
        { status: 400 }
      );
    }

    // ✅ Create Supabase client *inside* the handler, where cookies() is allowed
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("registry_entries")
      .select("full_hash_certificate")
      .eq("full_hash_file", full_hash_file)
      .maybeSingle();

    if (error) {
      console.error("hashcheck/ultimate query error:", error);
      return NextResponse.json(
        { error: "Internal error." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ status: "NOT_REGISTERED" });
    }

    if (!data.full_hash_certificate) {
      // BASIC entries might not store certificate hash – decide how you want to handle this
      return NextResponse.json({ status: "INVALID_CERTIFICATE" });
    }

    if (data.full_hash_certificate === full_hash_certificate) {
      return NextResponse.json({ status: "MATCH" });
    }

    return NextResponse.json({ status: "INVALID_CERTIFICATE" });
  } catch (err) {
    console.error("hashcheck/ultimate request error:", err);
    return NextResponse.json(
      { error: "Invalid Request" },
      { status: 400 }
    );
  }
}
