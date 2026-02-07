"use client";

import { useState } from "react";
import { computeFileHash } from "@/lib/crypto/computeFileHash"; // adjust if your path is different

type BasicResult =
  | { status: "idle" }
  | { status: "loading" }
  | {
      status: "REGISTERED";
      short_hash_file: string;
      ai_dna: any;
      timestamp_utc: string;
      masked_origincrest_id: string;
      package_type: "BASIC" | "PRO";
    }
  | { status: "NOT_REGISTERED" }
  | { status: "error"; message: string };

type UltimateResult =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "MATCH" }
  | { status: "INVALID_CERTIFICATE" }
  | { status: "NOT_REGISTERED" }
  | { status: "error"; message: string };

export default function HashCheckPage() {
  const [fileHash, setFileHash] = useState<string | null>(null);
  const [basicResult, setBasicResult] = useState<BasicResult>({ status: "idle" });
  const [ultimateResult, setUltimateResult] = useState<UltimateResult>({ status: "idle" });
  const [manualHash, setManualHash] = useState("");
  const [useManualHash, setUseManualHash] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUltimateResult({ status: "idle" });
    setBasicResult({ status: "loading" });

    try {
      const fullHash = (await computeFileHash(file)).fullHashHex;


      console.log("fullHash : ", fullHash);
      setFileHash(fullHash);

      const res = await fetch("/api/hashcheck", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_hash_file: fullHash }),
      });

      const data = await res.json();

      if (!res.ok) {
        setBasicResult({ status: "error", message: data.error ?? "Unknown error" });
        return;
      }

      if (data.status === "NOT_REGISTERED") {
        setBasicResult({ status: "NOT_REGISTERED" });
      } else {
        setBasicResult({
          status: "REGISTERED",
          short_hash_file: data.short_hash_file,
          ai_dna: data.ai_dna,
          timestamp_utc: data.timestamp_utc,
          masked_origincrest_id: data.masked_origincrest_id,
          package_type: data.package_type,
        });
      }
    } catch {
      setBasicResult({ status: "error", message: "Failed to compute hash." });
    }
  }

  async function handleManualHashCheck() {
    const value = manualHash.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(value)) {
      setBasicResult({ status: "error", message: "Hash must be 64 hex characters." });
      return;
    }

    setFileHash(value);
    setUltimateResult({ status: "idle" });
    setBasicResult({ status: "loading" });

    try {
      const res = await fetch("/api/hashcheck", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_hash_file: value }),
      });
      const data = await res.json();

      if (!res.ok) {
        setBasicResult({ status: "error", message: data.error ?? "Unknown error" });
        return;
      }

      if (data.status === "NOT_REGISTERED") {
        setBasicResult({ status: "NOT_REGISTERED" });
      } else {
        setBasicResult({
          status: "REGISTERED",
          short_hash_file: data.short_hash_file,
          ai_dna: data.ai_dna,
          timestamp_utc: data.timestamp_utc,
          masked_origincrest_id: data.masked_origincrest_id,
          package_type: data.package_type,
        });
      }
    } catch {
      setBasicResult({ status: "error", message: "Network error." });
    }
  }

  async function handleCertificateChange(e: React.ChangeEvent<HTMLInputElement>) {
    const certFile = e.target.files?.[0];
    if (!certFile || !fileHash) return;

    setUltimateResult({ status: "loading" });

    try {
      const certHash = (await computeFileHash(certFile)).fullHashHex;

      const res = await fetch("/api/hashcheck/ultimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_hash_file: fileHash,
          full_hash_certificate: certHash,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setUltimateResult({ status: "error", message: data.error ?? "Unknown error" });
        return;
      }

      if (data.status === "MATCH") {
        setUltimateResult({ status: "MATCH" });
      } else if (data.status === "INVALID_CERTIFICATE") {
        setUltimateResult({ status: "INVALID_CERTIFICATE" });
      } else {
        setUltimateResult({ status: "NOT_REGISTERED" });
      }
    } catch {
      setUltimateResult({ status: "error", message: "Failed to verify certificate." });
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex-1">
        <section className="container mx-auto px-4 py-16">
          <div className="mx-auto max-w-4xl">
            {/* Header */}
            <div className="mb-10 text-center">
              <h1 className="mb-4 text-4xl font-heading tracking-tight">
                HashCheck & Ultimate Proof
              </h1>
              <p className="text-sm text-muted-foreground font-heading opacity-70">
                Your file and certificate never leave your device. Only SHA-256 hashes and
                non-personal metadata are sent to the CAEXV registry.
              </p>
            </div>

            {/* Mode toggle */}
            {/* <div className="mb-8 flex justify-center gap-3 text-xs">
              <button
                className={`rounded-full border px-4 py-1 transition-colors ${
                  !useManualHash
                    ? "bg-foreground text-background border-foreground"
                    : "border-foreground/20"
                }`}
                onClick={() => setUseManualHash(false)}
              >
                Check by file
              </button>
              <button
                className={`rounded-full border px-4 py-1 transition-colors ${
                  useManualHash
                    ? "bg-foreground text-background border-foreground"
                    : "border-foreground/20"
                }`}
                onClick={() => setUseManualHash(true)}
              >
                Check by hash
              </button>
            </div> */}

            {/* Basic HashCheck */}
            {!useManualHash ? (
              <div className="mb-8 rounded-2xl border border-foreground/10 bg-foreground/5 p-10 space-y-4">
                <h2 className="text-sm font-heading tracking-wide">
                  1. Drop your file (stays in the browser)
                </h2>
                <label className="block cursor-pointer rounded-xl border border-dashed border-foreground/20 p-15 text-center transition-colors hover:border-foreground/40">
                  <input
                    type="file"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <div className="space-y-3">
                    <p className="text-sm font-heading">Click to select a file</p>
                    <p className="text-xs text-muted-foreground">
                      We compute the SHA-256 hash locally. The file is never uploaded to CAEXV.
                    </p>
                  </div>
                </label>

                {basicResult.status === "loading" && (
                  <p className="text-xs text-muted-foreground">
                    Computing hash and checking the registry…
                  </p>
                )}
                {basicResult.status === "NOT_REGISTERED" && (
                  <p className="text-sm text-amber-600">
                    This file is <span className="font-semibold">not registered</span> in the CAEXV registry.
                  </p>
                )}
                {basicResult.status === "REGISTERED" && (
                  <div className="mt-2 space-y-3 rounded-xl border border-foreground/10 bg-background/60 p-4">
                    <p className="text-sm font-semibold text-emerald-600">REGISTERED</p>
                    <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                          Short hash
                        </p>
                        <p className="font-mono text-sm">{basicResult.short_hash_file}</p>
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                          Masked OriginCrest ID
                        </p>
                        <p className="font-mono text-sm">
                          {basicResult.masked_origincrest_id}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                          Package
                        </p>
                        <p>{basicResult.package_type}</p>
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                          Registered at (UTC)
                        </p>
                        <p>{basicResult.timestamp_utc}</p>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      <p className="mb-1 text-[11px] uppercase tracking-wide">
                        AI-DNA (technical metadata only)
                      </p>
                      <pre className="max-h-40 overflow-auto rounded-lg bg-foreground/5 p-2 text-[11px]">
                        {JSON.stringify(basicResult.ai_dna, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
                {basicResult.status === "error" && (
                  <p className="text-xs text-red-500">{basicResult.message}</p>
                )}
              </div>
            ) : (
              <div className="mb-8 rounded-2xl border border-foreground/10 bg-foreground/5 p-6 space-y-4">
                <h2 className="text-sm font-heading tracking-wide">
                  1. Paste full SHA-256 hash
                </h2>
                <input
                  type="text"
                  value={manualHash}
                  onChange={(e) => setManualHash(e.target.value)}
                  placeholder="64-char hex SHA-256"
                  className="w-full rounded-lg border border-foreground/20 bg-background px-3 py-2 text-sm font-mono outline-none focus:border-foreground/60"
                />
                <button
                  onClick={handleManualHashCheck}
                  className="inline-flex items-center justify-center rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background transition-colors hover:bg-foreground/90"
                >
                  Check hash
                </button>

                {basicResult.status === "loading" && (
                  <p className="text-xs text-muted-foreground">Checking registry…</p>
                )}
                {basicResult.status === "NOT_REGISTERED" && (
                  <p className="text-sm text-amber-600">
                    This hash is <span className="font-semibold">not registered</span>.
                  </p>
                )}
                {basicResult.status === "REGISTERED" && (
                  <div className="mt-2 space-y-3 rounded-xl border border-foreground/10 bg-background/60 p-4">
                    <p className="text-sm font-semibold text-emerald-600">REGISTERED</p>
                    {/* You can reuse the same UI block as above */}
                  </div>
                )}
                {basicResult.status === "error" && (
                  <p className="text-xs text-red-500">{basicResult.message}</p>
                )}
              </div>
            )}

            {/* Ultimate Proof Zone */}
            {basicResult.status === "REGISTERED" && (
              <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-6 space-y-4">
                <h2 className="text-sm font-heading tracking-wide">
                  2. Ultimate Proof Zone (optional)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Upload your GoldCard PDF. We hash it locally and compare file hash + certificate hash
                  against the registry. The PDF itself is never uploaded.
                </p>
                <label className="block cursor-pointer rounded-xl border border-dashed border-foreground/20 p-5 text-center transition-colors hover:border-foreground/40">
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={handleCertificateChange}
                  />
                  <div className="space-y-1">
                    <p className="text-sm font-heading">Click to select your GoldCard PDF</p>
                    <p className="text-xs text-muted-foreground">
                      Only the SHA-256 hash is sent to CAEXV.
                    </p>
                  </div>
                </label>

                {ultimateResult.status === "loading" && (
                  <p className="text-xs text-muted-foreground">Verifying certificate…</p>
                )}
                {ultimateResult.status === "MATCH" && (
                  <p className="text-sm font-semibold text-emerald-600">
                    MATCH – File and certificate both match the same registry entry.
                  </p>
                )}
                {ultimateResult.status === "INVALID_CERTIFICATE" && (
                  <p className="text-sm font-semibold text-red-500">
                    INVALID CERTIFICATE – The certificate does not match this file.
                  </p>
                )}
                {ultimateResult.status === "NOT_REGISTERED" && (
                  <p className="text-sm text-amber-600">
                    This file hash is not registered. Ultimate proof is not available.
                  </p>
                )}
                {ultimateResult.status === "error" && (
                  <p className="text-xs text-red-500">{ultimateResult.message}</p>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
