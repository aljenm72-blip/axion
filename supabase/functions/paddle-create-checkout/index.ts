// supabase/functions/paddle-create-checkout/index.ts

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type PackageType = "BASIC" | "PRO";

interface CreateCheckoutRequestBody {
  package_type: PackageType;
  // optional: you can pass a client-side upload reference for extra binding
  upload_reference?: string;
}

interface PaddleTransactionResponse {
  data: {
    id: string; // txn_...
    checkout?: {
      url?: string | null;
    } | null;
  };
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PADDLE_API_KEY = Deno.env.get("PADDLE_API_KEY")!;
const PADDLE_ENV = Deno.env.get("PADDLE_ENV") ?? "sandbox";

const PADDLE_BASIC_PRICE_ID = Deno.env.get("PADDLE_BASIC_PRICE_ID");
const PADDLE_PRO_PRICE_ID = Deno.env.get("PADDLE_PRO_PRICE_ID");

const PADDLE_API_BASE =
  PADDLE_ENV === "live"
    ? "https://api.paddle.com"
    : "https://sandbox-api.paddle.com";

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  // Attach auth header from incoming request so we can identify the user
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    global: {
      headers: { Authorization: req.headers.get("Authorization") || "" },
    },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    console.error("Unauthorized:", authError);
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { "Content-Type": "application/json" } },
    );
  }

  let body: CreateCheckoutRequestBody;
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON body" }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const { package_type, upload_reference } = body;

  if (package_type !== "BASIC" && package_type !== "PRO") {
    return new Response(
      JSON.stringify({ error: "Invalid package_type" }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const priceId =
    package_type === "BASIC" ? PADDLE_BASIC_PRICE_ID : PADDLE_PRO_PRICE_ID;

  if (!priceId) {
    console.error("Missing Paddle price ID for", package_type);
    return new Response(
      JSON.stringify({ error: "Server misconfigured (price id missing)" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  // Build Paddle transaction payload
  const paddlePayload = {
    items: [
      {
        price_id: priceId,
        quantity: 1,
      },
    ],
    collection_mode: "automatic", // use checkout to collect payment
    // Optional but recommended: stash Supabase user + package in custom_data
    custom_data: {
      supabase_user_id: user.id,
      package_type,
      upload_reference: upload_reference ?? null,
    },
  };

  let paddleRes: Response;
  try {
    paddleRes = await fetch(`${PADDLE_API_BASE}/transactions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PADDLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(paddlePayload),
    });
  } catch (err) {
    console.error("Error calling Paddle /transactions:", err);
    return new Response(
      JSON.stringify({ error: "Failed to contact Paddle" }),
      { status: 502, headers: { "Content-Type": "application/json" } },
    );
  }

  if (!paddleRes.ok) {
    const text = await paddleRes.text();
    console.error("Paddle error:", paddleRes.status, text);
    return new Response(
      JSON.stringify({ error: "Failed to create Paddle transaction" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  const paddleJson =
    (await paddleRes.json()) as PaddleTransactionResponse;

  const txnId = paddleJson.data?.id;
  const checkoutUrl = paddleJson.data?.checkout?.url ?? null;

  if (!txnId) {
    console.error("Missing transaction id in Paddle response", paddleJson);
    return new Response(
      JSON.stringify({ error: "Invalid Paddle response" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  return new Response(
    JSON.stringify({
      transaction_id: txnId,
      checkout_url: checkoutUrl,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
});
