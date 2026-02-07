"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { createClient } from "@/lib/supabase/client";
import type { PackageType } from "@/lib/file-intake/types";

declare global {
  interface Window {
    Paddle?: any;
  }
}

type Props = {
  open: boolean;
  onClose: () => void;
  onPaymentComplete: (args: {
    packageType: PackageType;
    transactionId: string;
  }) => void;
};

export function PaddlePlanModal({
  open,
  onClose,
  onPaymentComplete,
}: Props) {
  const [selected, setSelected] = useState<PackageType>("BASIC");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasInitializedPaddle = useRef(false);
  const selectedRef = useRef<PackageType>("BASIC");

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  const handlePaddleLoaded = () => {
    if (typeof window === "undefined") return;
    const Paddle = window.Paddle;
    if (!Paddle) return;
    if (hasInitializedPaddle.current) return;

    Paddle.Initialize({
      token: process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN,
      environment:
        process.env.NEXT_PUBLIC_PADDLE_ENV === "production"
          ? "production"
          : "sandbox",
      checkout: {
        settings: {
          displayMode: "overlay",
          theme: "dark",
          locale: "en",
        },
      },
      eventCallback: (event: any) => {
        if (event?.name === "checkout.completed") {
          const txnId = event.data?.transaction_id;
          if (txnId) {
            onPaymentComplete({
              packageType: selectedRef.current,
              transactionId: txnId,
            });
          }
          onClose();
        }
      },
    });

    hasInitializedPaddle.current = true;
  };

  const handleTestBasic = () => {
    setSelected("testBasic");
    setError(null);
    setLoading(false);
    onPaymentComplete({
      packageType: "testBasic",
      transactionId: "testBasic",
    });
    onClose();
  };
  const handleTestPro = () => {
    setSelected("testPro");
    setError(null);
    setLoading(false)
    onPaymentComplete({
      packageType : "testPro",
      transactionId : "testPro"
    })
    onClose();
  }
  const handleCheckout = async () => {
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();

      const { data, error } =
        await supabase.functions.invoke<{
          transaction_id: string;
          checkout_url: string | null;
        }>("paddle-create-checkout", {
          body: { package_type: selected },
        });

      if (error) {
        throw new Error(error.message ?? "Failed to start checkout");
      }

      if (!data?.transaction_id) {
        throw new Error("Missing Paddle transaction ID");
      }

      if (typeof window === "undefined" || !window.Paddle) {
        throw new Error("Payment system not ready. Please reload the page.");
      }

      window.Paddle.Checkout.open({
        transactionId: data.transaction_id,
      });
    } catch (err) {
      console.error("Checkout error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Failed to start Paddle checkout."
      );
      setLoading(false);
      return;
    }

    setLoading(false);
  };

  if (!open) return null;

  return (
    <>
      <Script
        src="https://cdn.paddle.com/paddle/v2/paddle.js"
        strategy="lazyOnload"
        onLoad={handlePaddleLoaded}
      />

      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-2xl">
        <div className="relative w-full max-w-5xl rounded-[32px] bg-black/50 shadow-2xl p-10 sm:p-10">
          {/* Close */}
          <button
            onClick={onClose}
            className="absolute right-5 top-7 rounded-full bg-white/10 px-3 py-1 text-xs sm:text-sm text-white/70 dark:bg-white/10 dark:text-white/70"
          >
            Esc
          </button>

          {/* Header */}
          <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight mb-8">
            Choose your package
          </h2>
          <p className="text-md sm:text-base text-white/70 mb-20 max-w-2xl">
            Select{" "}
            <span className="font-semibold text-[color:var(--accent-blue)]">
              BASIC
            </span>{" "}
            for a one-time GoldCard download, or{" "}
            <span className="font-semibold text-[color:var(--accent-gold)]">
              PRO
            </span>{" "}
            for long-term encrypted vault storage with a one-time re-download.
          </p>

          {/* Cards */}
          <div className="grid gap-6 sm:grid-cols-2 mb-8">
            {/* BASIC */}
            <button
              type="button"
              onClick={() => setSelected("BASIC")}
              className={`relative h-full rounded-[28px] border p-7 sm:p-8 text-left transition-all
               ${
                 selected === "BASIC"
                   ? "border-[color:var(--accent-blue)] shadow-2xl scale-[1.05] bg-white"
                   : "border-white/10 bg-white hover:border-[color:var(--accent-blue)]/80"
               }
               rotate-[-3deg] origin-bottom-left`}
            >
              <div className="absolute -top-4 left-6 rounded-full bg-[color:var(--accent-blue)] px-4 py-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] text-white shadow-md">
                BASIC
              </div>

              <div className="mt-3">
                <div className="text-xl sm:text-3xl font-semibold text-black/80">
                  BASIC Registration
                </div>
                <div className="mt-3 space-y-1.5 text-sm sm:text-base text-black/80">
                  <p>• One-time GoldCard PDF generation</p>
                  <p>• 60-second secure download URL</p>
                  <p>• No vault storage, minimal footprint</p>
                </div>
              </div>

              <div className="mt-6 flex items-baseline gap-1">
                <span className="text-3xl sm:text-4xl font-bold text-green-600">
                  €2.99
                </span>
                <span className="text-xs sm:text-sm font-semibold text-black/60">
                  / upload
                </span>
              </div>
            </button>

            {/* PRO */}
            <button
              type="button"
              onClick={() => setSelected("PRO")}
              className={`relative h-full rounded-[28px] p-7 sm:p-8 text-left transition-all group
               ${
                 selected === "PRO"
                   ? "border-[color:var(--accent-gold)] shadow-2xl scale-[1.05] bg-gradient-to-br from-green-600 to-pink-600" 
                   : "border-white/20 bg-gradient-to-br border p-7 from-black/90 via-black/70 to-black/50 hover:border-[color:var(--accent-green)]/80"
               }
               rotate-[3deg] origin-bottom-right`}
            >
              <div className="absolute -top-4 left-6 rounded-full bg-[color:var(--accent-gold)] px-4 py-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] text-black shadow-md">
                PRO
              </div>

              <div className="mt-3">
                <div className="text-xl sm:text-3xl font-semibold flex items-center gap-2 text-white/80 dark:text-white">
                  PRO Registration
                  <span className="rounded-full bg-violet-500/60 dark:bg-violet-400/30 px-3.5 py-[4.5px] text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] text-white/70 dark:text-violet-300">
                    Recommended
                  </span>
                </div>
                <div className="mt-3 space-y-1.5 text-sm sm:text-base text-white/70 dark:text-white/80">
                  <p>• Encrypted Zero-Access Vault storage</p>
                  <p>• One-time certificate re-download</p>
                  <p>• Long-term retention & auditability</p>
                </div>
              </div>

              <div className="mt-6 flex items-baseline gap-1">
                <span className="text-3xl sm:text-4xl font-bold text-yellow-700">
                  €14.99
                </span>
                <span className="text-xs sm:text-sm font-semibold text-white/60 dark:text-white/60">
                  / upload
                </span>
              </div>
            </button>
          </div>

          {/* Error + Footer */}
          {error && (
            <p className="mb-4 text-xs sm:text-sm font-semibold text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-[11px] sm:text-xs text-black/60 dark:text-white/60 max-w-sm">
              Payments are handled by Paddle as Merchant of Record. CAEXV never
              sees your card number or billing details - fully Zero-Access.
            </div>
            <button type = "button"
              onClick = {handleTestBasic}
              className="inline-flex items-center justify-center rounded-full px-7 sm:px-9 py-3 sm:py-3.5 text-sm sm:text-base font-semibold tracking-wide text-white shadow-xl bg-[linear-gradient(135deg,var(--accent-blue),var(--accent-gold))] hover:brightness-110 hover:shadow-2xl hover:scale-105 active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Basic test
            </button>
            <button type="button"
              onClick={handleTestPro}
              className="inline-flex items-center justify-center rounded-full px-7 sm:px-9 py-3 sm:py-3.5 text-sm sm:text-base font-semibold tracking-wide text-white shadow-xl bg-[linear-gradient(135deg,var(--accent-blue),var(--accent-gold))] hover:brightness-110 hover:shadow-2xl hover:scale-105 active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Pro test
            </button>
            
            <button
              type="button"
              disabled={loading}
              onClick={handleCheckout}
              className="inline-flex items-center justify-center rounded-full px-7 sm:px-9 py-3 sm:py-3.5 text-sm sm:text-base font-semibold tracking-wide text-white shadow-xl bg-[linear-gradient(135deg,var(--accent-blue),var(--accent-gold))] hover:brightness-110 hover:shadow-2xl hover:scale-105 active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Opening checkout…" : `Pay with Paddle (${selected})`}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
