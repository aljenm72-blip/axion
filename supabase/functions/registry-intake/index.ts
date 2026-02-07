// supabase/functions/registry-intake/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

import {
  FileCategory,
  FileExtension,
  PackageType,
  JSON_HEADERS,
  isValidCategory,
  isExtensionAllowedForCategory,
  isValidPackageType,
  isValidSha256Hex64,
  isValidShortHash,
} from "../_shared/registryConfig.js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface IntakeRequestBody {
  origincrest_id: string;
  file_type: FileCategory;
  category: FileExtension;
  full_hash_file: string;
  short_hash_file: string;
  full_hash_certificate: string;
  short_hash_certificate: string;
  file_size_bytes: number;
  ai_dna: unknown;
  timestamp_utc: string;
  package_type: PackageType;
  vault_certificate_path?: string | null; // PRO only, optional
}

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405, headers: JSON_HEADERS },
    );
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: JSON_HEADERS },
      );
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData?.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: JSON_HEADERS },
      );
    }
    const userId = userData.user.id;

    const body = (await req.json()) as Partial<IntakeRequestBody>;

    const {
      origincrest_id,
      file_type,
      category,
      full_hash_file,
      short_hash_file,
      full_hash_certificate,
      short_hash_certificate,
      file_size_bytes,
      ai_dna,
      timestamp_utc,
      package_type,
      vault_certificate_path,
    } = body;

    // Validate payload according to spec (never trust client)
    if (
      typeof origincrest_id !== "string" ||
      !origincrest_id.startsWith("OC-")
    ) {
      return new Response(
        JSON.stringify({ error: "Invalid origincrest_id" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (!isValidCategory(file_type)) {
      return new Response(
        JSON.stringify({ error: "Invalid file_type" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (
      typeof category !== "string" ||
      !isExtensionAllowedForCategory(file_type, category)
    ) {
      return new Response(
        JSON.stringify({ error: "Invalid or unsupported category" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (!isValidSha256Hex64(full_hash_file)) {
      return new Response(
        JSON.stringify({ error: "Invalid full_hash_file" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (!isValidShortHash(short_hash_file)) {
      return new Response(
        JSON.stringify({ error: "Invalid short_hash_file" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (!isValidSha256Hex64(full_hash_certificate)) {
      return new Response(
        JSON.stringify({ error: "Invalid full_hash_certificate" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (!isValidShortHash(short_hash_certificate)) {
      return new Response(
        JSON.stringify({ error: "Invalid short_hash_certificate" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (
      typeof file_size_bytes !== "number" ||
      !Number.isFinite(file_size_bytes) ||
      file_size_bytes <= 0
    ) {
      return new Response(
        JSON.stringify({ error: "Invalid file_size_bytes" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (typeof timestamp_utc !== "string") {
      return new Response(
        JSON.stringify({ error: "Invalid timestamp_utc" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (!isValidPackageType(package_type)) {
      return new Response(
        JSON.stringify({ error: "Invalid package_type" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (typeof ai_dna !== "object" || ai_dna === null) {
      return new Response(
        JSON.stringify({ error: "Invalid ai_dna" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    // Duplicate check: ONE full_hash_file = ONE unique file
    const { data: existing, error: dupError } = await supabase
      .from("registry_entries")
      .select("registry_id")
      .eq("full_hash_file", full_hash_file)
      .maybeSingle();

    if (dupError && dupError.details !== "0 rows") {
      return new Response(
        JSON.stringify({ error: "Registry lookup failed" }),
        { status: 500, headers: JSON_HEADERS },
      );
    }

    if (existing) {
      return new Response(
        JSON.stringify({ error: "File already registered." }),
        { status: 409, headers: JSON_HEADERS },
      );
    }

    // Insert registry row (no personal data except user_id)
    const now = new Date().toISOString();

    const { data: inserted, error: insertError } = await supabase
      .from("registry_entries")
      .insert({
        user_id: userId,
        origincrest_id,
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
        package_type,
        vault_certificate_path:
          package_type === "PRO" ? vault_certificate_path ?? null : null,
        status: "active",
      })
      .select("registry_id, origincrest_id, short_hash_file, short_hash_certificate")
      .single();

    if (insertError) {
      return new Response(
        JSON.stringify({ error: "Failed to insert registry entry" }),
        { status: 500, headers: JSON_HEADERS },
      );
    }

    // BASIC: you won't store the PDF; the 60s download is purely client-side.
    // PRO: vault_certificate_path should already be an encrypted location only.

    return new Response(
      JSON.stringify({
        registry_id: inserted.registry_id,
        origincrest_id: inserted.origincrest_id,
        short_hash_file: inserted.short_hash_file,
        short_hash_certificate: inserted.short_hash_certificate,
      }),
      { status: 201, headers: JSON_HEADERS },
    );
  } catch (_err) {
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: JSON_HEADERS },
    );
  }
});
