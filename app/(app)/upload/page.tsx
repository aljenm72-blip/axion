// app/upload/page.tsx
"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FileValidationResult,
  FileValidationError,
  ValidatedFileInfo,
  PackageType,
  AiDna,
  RegistryIntakePayload,
  FileExtension,
} from "@/lib/file-intake/types";
import { Spinner } from "@/components/Spinner";
import { validateFile } from "@/lib/file-intake/validateFile";
import { computeFileHash } from "@/lib/file-intake/computeFileHash";
import { extractAiDna } from "@/lib/file-intake/extractAIDNA";
import { createClient } from "@/lib/supabase/client";
import { PaddlePlanModal } from "@/components/paddlePlanModal";
import { generateGoldCardPdf } from "@/lib/certificate/generateGoldCardPdf";
import { computeCertificateHash } from "@/lib/certificate/computeCertificateHash";
import { FileCategory } from "@/lib/file-intake/types";

type RegistryIntakeMockupRequest = {
  origincrest_id: string;
  file_type: FileCategory;
  category: string;
  full_hash_file: string;
  short_hash_file: string;
  full_hash_certificate: string;
  short_hash_certificate: string;
  pdfBase64: string | null;
  file_size_bytes: number;
  ai_dna: AiDna;
  timestamp_utc: string;
  package_type: PackageType; // includes "testBasic" | "testPro"
};


type HashState =
  | { status: "idle" }
  | { status: "hashing" }
  | { status: "done"; fullHash: string; shortHash: string }
  | { status: "error"; message: string };

type AiDnaState =
  | { status: "idle" }
  | { status: "extracting" }
  | { status: "done"; aiDna: AiDna }
  | { status: "error"; message: string };

type RegistryOriginCrestResponse = {
  origincrest_id: string;
  user_id: string;
};

export default function UploadPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validatedFile, setValidatedFile] = useState<ValidatedFileInfo | null>(
    null
  );
  const [validationError, setValidationError] =
    useState<FileValidationError | null>(null);

  const [hashState, setHashState] = useState<HashState>({ status: "idle" });
  const [aiDnaState, setAiDnaState] = useState<AiDnaState>({ status: "idle" });
  const [packageType, setPackageType] = useState<PackageType | null>(null);
  const [zeroAccessConfirmed, setZeroAccessConfirmed] = useState(false);
  const [lastTransactionId, setLastTransactionId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSpinnerVisible, setIsSpinnerVisible] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [originCrestId, setOriginCrestId] = useState<string | null>(null);
  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [goldCardUrl, setGoldCardUrl] = useState<string | null>(null);
  const [goldCardExpiresAt, setGoldCardExpiresAt] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const spinnerStartTimestampRef = useRef<number>(0);
  const spinnerHideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const goldCardTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const goldCardUrlRef = useRef<string | null>(null);

  const showProcessingSpinner = useCallback(() => {
    if (spinnerHideTimeoutRef.current) {
      clearTimeout(spinnerHideTimeoutRef.current);
      spinnerHideTimeoutRef.current = null;
    }
    spinnerStartTimestampRef.current = Date.now();
    setIsSpinnerVisible(true);
  }, []);

  const hideProcessingSpinner = useCallback(() => {
    const elapsed = Date.now() - spinnerStartTimestampRef.current;
    const remaining = Math.max(1500 - elapsed, 0);

    spinnerHideTimeoutRef.current = setTimeout(() => {
      setIsSpinnerVisible(false);
      spinnerHideTimeoutRef.current = null;
    }, remaining);
  }, []);

  const clearGoldCardUrl = useCallback(() => {
    if (goldCardTimeoutRef.current) {
      clearTimeout(goldCardTimeoutRef.current);
      goldCardTimeoutRef.current = null;
    }
    if (goldCardUrlRef.current) {
      URL.revokeObjectURL(goldCardUrlRef.current);
      goldCardUrlRef.current = null;
    }
    setGoldCardUrl(null);
    setGoldCardExpiresAt(null);
  }, []);

  useEffect(() => {
    return () => {
      if (spinnerHideTimeoutRef.current) {
        clearTimeout(spinnerHideTimeoutRef.current);
      }
      clearGoldCardUrl();
    };
  }, [clearGoldCardUrl]);

  const resetAll = useCallback(() => {
    setSelectedFile(null);
    setValidatedFile(null);
    setValidationError(null);
    setHashState({ status: "idle" });
    setAiDnaState({ status: "idle" });
    setPackageType(null);
    setZeroAccessConfirmed(false);
    setSubmissionError(null);
    setOriginCrestId(null);
    clearGoldCardUrl();
  }, [clearGoldCardUrl]);

  const prepareGoldCardDownloadAndSaveToSupabase = useCallback(
    async ({
      originCrestId: latestOriginCrestId,
      packageType,
      timestampUtc,
      payload,
    }: {
      originCrestId: string;
      packageType: PackageType;
      timestampUtc: string;
      payload: {
        file_type: FileCategory;
        category: FileExtension;
        full_hash_file: string;
        short_hash_file: string;
        file_size_bytes: number;
        pdfBase64: string | null;
        ai_dna: AiDna;
        timestamp_utc: string;
        package_type: PackageType;
      };
    }) => {
      if (
        hashState.status !== "done" ||
        aiDnaState.status !== "done" ||
        !validatedFile
      ) {
        throw new Error("Missing prerequisites for GoldCard PDF generation.");
      }

      // 1) Generate PDF
      const pdfBytes = await generateGoldCardPdf({
        originCrestId: latestOriginCrestId,
        shortHashFile: hashState.shortHash,
        fileType: validatedFile.fileType,
        category: validatedFile.extension,
        aiDna: aiDnaState.aiDna,
        timestampUtc,
        packageType
      });

      const pdfBlob = new Blob([pdfBytes], { type: "application/pdf" });

      const certificateHashes = await computeCertificateHash(pdfBlob);

      // 2) Compute certificate hashes
      const { fullHashHex, shortHashHex } = certificateHashes;
      

      // 3) Create object URL
      const objectUrl = URL.createObjectURL(pdfBlob);

      clearGoldCardUrl();
      goldCardUrlRef.current = objectUrl;
      setGoldCardUrl(objectUrl);

      const expiresAt = Date.now() + 60_000;
      setGoldCardExpiresAt(expiresAt);

      goldCardTimeoutRef.current = setTimeout(() => {
        clearGoldCardUrl();
      }, 60_000);


      if(packageType === "testBasic" || packageType === "testPro") {
        console.log("test")
        const supabase = createClient();
        
        // Convert Uint8Array to base64 using browser-native APIs
        // Method 1: Using FileReader (works but is async)
        // Method 2: Using btoa with chunking (synchronous, better for this use case)
        let binaryString = '';
        const chunkSize : number = 8192;
        for(let i = 0; i < pdfBytes.length; i += chunkSize) {
          const chunk = pdfBytes.slice(i, i + chunkSize);
          binaryString += String.fromCharCode.apply(null, Array.from(chunk));
        }
        const base64String = btoa(binaryString);

        const mockupPayload: RegistryIntakeMockupRequest = {
          ...payload,
          pdfBase64: base64String,
          origincrest_id: latestOriginCrestId,
          full_hash_certificate: fullHashHex,
          short_hash_certificate: shortHashHex,
        };
        
        console.log("mockup payload : ", mockupPayload);

        console.log("MockUp payload : ", mockupPayload);
        const { data, error } = await supabase.functions.invoke<RegistryIntakePayload>(
          "registry-intake-mockup",
          { body: mockupPayload }
        );

        if (error) {
          console.error("registry-intake-mockup error:", error);
          // handle error UI
        } else if (data) {
          console.log("Mock registry created:", data);
          // data.origincrest_id is what you'll print / show in UI
        }
      }
    },
    [aiDnaState, clearGoldCardUrl, hashState, validatedFile]
  );

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;

      setSubmissionError(null);
      setOriginCrestId(null);
      clearGoldCardUrl();

      // Spec: user cannot upload multiple files simultaneously
      if (files.length > 1) {
        setValidationError({
          code: "UNSUPPORTED_EXTENSION",
          message: "Only one file can be processed at a time.",
        });
        setSelectedFile(null);
        setValidatedFile(null);
        setHashState({ status: "idle" });
        setAiDnaState({ status: "idle" });
        return;
      }

      const file = files[0];

      // 1) Validate first – no hashing before validation
      const result: FileValidationResult = validateFile(file);

      if (!result.ok) {
        setValidationError(result.error);
        setSelectedFile(null);
        setValidatedFile(null);
        setHashState({ status: "idle" });
        setAiDnaState({ status: "idle" });
        return;
      }

      setValidationError(null);
      setSelectedFile(file);
      setValidatedFile(result.value);

      showProcessingSpinner();
      try {
        // 2) Compute hash (client-side, WebCrypto)
        setHashState({ status: "hashing" });
        try {
          const { fullHashHex, shortHashHex } = await computeFileHash(file);
          setHashState({
            status: "done",
            fullHash: fullHashHex,
            shortHash: shortHashHex,
          });
        } catch (err) {
          console.error(err);
          setHashState({
            status: "error",
            message: "Failed to compute file hash.",
          });
          return;
        }

        // 3) Extract AI-DNA (technical metadata only)
        setAiDnaState({ status: "extracting" });
        try {
          const aiDna = await extractAiDna(result.value);
          setAiDnaState({ status: "done", aiDna });
        } catch (err) {
          console.error(err);
          setAiDnaState({
            status: "error",
            message: "Failed to extract technical metadata.",
          });
        }
      } finally {
        hideProcessingSpinner();
      }
    },
    [clearGoldCardUrl, hideProcessingSpinner, showProcessingSpinner]
  );

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      const files = event.dataTransfer.files;
      handleFiles(files);
    },
    [handleFiles]
  );

  const onFileChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      handleFiles(files);
    },
    [handleFiles]
  );

  const readyToRegister =
    validatedFile &&
    hashState.status === "done" &&
    aiDnaState.status === "done" &&
    zeroAccessConfirmed;

  const handleRegister = async (packageType: PackageType, transactionId: string) => {
    if (!readyToRegister || !hashState.status || !aiDnaState.status) return;
    if (
      hashState.status !== "done" ||
      aiDnaState.status !== "done" ||
      !validatedFile
    )
      return;

    setSubmissionError(null);
    setOriginCrestId(null);
    clearGoldCardUrl();
    setIsSubmitting(true);

    try {
      const supabase = createClient();

      const payload = {
        file_type: validatedFile.fileType,
        category: validatedFile.extension,
        full_hash_file: hashState.fullHash,
        short_hash_file: hashState.shortHash,
        file_size_bytes: validatedFile.fileSizeBytes,
        pdfBase64: null,
        ai_dna: aiDnaState.aiDna,
        package_type: packageType,
        timestamp_utc: new Date().toISOString(),
        transaction_id: lastTransactionId
      };
      const timestampUtc = payload.timestamp_utc;
      if(packageType === "testBasic") {

        const {data, error} = await supabase.functions.invoke<RegistryOriginCrestResponse>("testRequestOriginCrestId",
          {
            body: payload,
          }
        )
        if(error) {
          console.error("testRequestOriginCrestId error:", error);
          throw new Error(error.message ?? "Test request failed. Please try again.");
        }
        if(!data?.origincrest_id) {
          throw new Error("Missing OriginCrest ID in response.");
        }
        setOriginCrestId(data.origincrest_id);

        const OriginId = data.origincrest_id;
        await prepareGoldCardDownloadAndSaveToSupabase({
          originCrestId: OriginId,
          packageType,
          timestampUtc,
          payload: payload,
        });


      } else if(packageType = "testPro") {
        console.log("-----Pro payload : ", payload);
        const {data, error} = await supabase.functions.invoke<RegistryOriginCrestResponse>("testRequestOriginCrestId",
          {
            body: payload,
          }
        )
        if(error) {
          console.error("testRequestOriginCrestId error:", error);
          throw new Error(error.message ?? "Test request failed. Please try again.");
        }
        if(!data?.origincrest_id) {
          throw new Error("Missing OriginCrest ID in response.");
        }
        setOriginCrestId(data.origincrest_id);
        const OriginId = data.origincrest_id;
        await prepareGoldCardDownloadAndSaveToSupabase({
          originCrestId: OriginId,
          packageType,
          timestampUtc,
          payload: payload,
        });

      }
      else {
        const { data, error } =
        await supabase.functions.invoke<RegistryOriginCrestResponse>(
          "registry-request-origincrest",
          {
            body: payload,
          }
        );

      if (error) {
        console.error("registry-request-origincrest error:", error);
        throw new Error(
          error.message ?? "Registry request failed. Please try again."
        );
      }
      if (!data?.origincrest_id) {
        throw new Error("Missing OriginCrest ID in response.");
      }

      setOriginCrestId(data.origincrest_id);
      await prepareGoldCardDownloadAndSaveToSupabase({
        originCrestId: data.origincrest_id,
        packageType,
        timestampUtc,
        payload: payload,
      });
      }



    } catch (err) {
      console.error("Registry intake request failed:", err);
      setSubmissionError(
        err instanceof Error ? err.message : "Failed to register file."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // const handlePaymentComplete = useCallback(
  //   ({ packageType, transactionId }: { packageType: PackageType; transactionId: string }) => {
  //     // 1) Store the chosen package
  //     setPackageType(packageType);
  //     setLastTransactionId(transactionId);

  //     //now actually call registry
  //     handleRegister();
  //   },
  //   [handleRegister]
  // );
  
  const handlePaymentComplete = async ({packageType, transactionId} : { packageType: PackageType; transactionId: string }) => {
    await setPackageType(packageType);
    await setLastTransactionId(transactionId);

    await handleRegister(packageType, transactionId);
  }

  return (
    
    <main className="min-h-screen flex items-center justify-center px-4 py-10 bg-background">
      <PaddlePlanModal
          open={isPricingOpen}
          onClose={() => setIsPricingOpen(false)}
          onPaymentComplete={handlePaymentComplete}
      />
      <div
        className={`relative w-full max-w-4xl rounded-3xl border border-border bg-card shadow-xl backdrop-blur-xl`}
        aria-busy={isSpinnerVisible}
      >
        {isSpinnerVisible && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-3xl bg-card/80 backdrop-blur-md">
            <Spinner size={140} label="Processing file…" />
            <p className="mt-4 text-sm font-semibold text-muted-foreground">
              Hang tight while we finalize your file details.
            </p>
          </div>
        )}
        <div className="px-6 sm:px-10 pt-8 pb-6 border-b border-border">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-card-foreground">
            Zero-Access File Intake
          </h1>
          <p className="mt-2 text-md text-muted-foreground max-w-2xl">
            Select a single file to generate{" "}
            <span className="font-medium text-[color:var(--accent-blue)]">
              SHA-256 hashes
            </span>{" "}
            and{" "}
            <span className="font-medium text-[color:var(--accent-gold)]">
              AI-DNA metadata
            </span>{" "}
            locally. Your file never leaves this device.
          </p>
        </div>

        {/* Body */}
        <div className="px-6 sm:px-10 py-6 space-y-8">
          {/* Drop zone / selector */}
          <section>
            <label className="block text-md font-semibold uppercase tracking-wide text-muted-foreground mb-2">
              Step 1 · Select File
            </label>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={onDrop}
              className="relative flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[color:var(--accent-blue)]/40 bg-muted/50 px-4 py-10 cursor-pointer transition hover:border-[color:var(--accent-blue)] hover:bg-muted"
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={onFileChange}
              />

              <div className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card shadow-sm">
                <span className="text-lg" aria-hidden>
                  ⬆️
                </span>
              </div>

              <div className="text-center">
                <p className="text-md font-medium text-card-foreground">
                  Drag &amp; drop a file here, or{" "}
                  <span className="text-[color:var(--accent-blue)]">
                    browse
                  </span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Allowed: JPG, JPEG, PNG, WEBP, MP4, MOV, MP3, WAV, M4A, PDF,
                  TXT, MD, YAML, YML, JSONL · Single file only
                </p>
              </div>

              {selectedFile && (
                <div className="mt-3 text-xs text-muted-foreground">
                  Selected:{" "}
                  <span className="font-medium text-card-foreground">{selectedFile.name}</span>
                </div>
              )}
            </div>

            {validationError && (
              <p className="mt-2 text-xs text-destructive">
                {validationError.message}
              </p>
            )}
          </section>

          {/* File / hash / AI-DNA summary */}
          <section className="grid gap-4 md:grid-cols-2">
            {/* File meta */}
            <div className="rounded-2xl border border-border bg-muted/50 p-4">
              <h2 className="text-md font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                File Summary
              </h2>
              {validatedFile ? (
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">
                      Category
                    </dt>
                    <dd className="font-medium capitalize text-card-foreground">
                      {validatedFile.fileType}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">
                      Extension
                    </dt>
                    <dd className="font-medium text-card-foreground">{validatedFile.extension}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Size</dt>
                    <dd className="font-medium text-card-foreground">
                      {(validatedFile.fileSizeBytes / (1024 * 1024)).toFixed(2)}{" "}
                      MB
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">
                      MIME type
                    </dt>
                    <dd className="font-medium text-card-foreground">
                      {validatedFile.mimeType || "—"}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No file selected yet.
                </p>
              )}
            </div>

            {/* Hashes */}
            <div className="rounded-2xl border border-border bg-muted/50 p-4">
              <h2 className="text-md font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                Hashes (Client-Side)
              </h2>
              {hashState.status === "idle" && (
                <p className="text-xs text-muted-foreground">
                  Hash will be computed after a valid file is selected.
                </p>
              )}
              {hashState.status === "hashing" && (
                <p className="text-xs text-muted-foreground">
                  Computing SHA-256 hash in your browser…
                </p>
              )}
              {hashState.status === "error" && (
                <p className="text-xs text-destructive">
                  {hashState.message}
                </p>
              )}
              {hashState.status === "done" && (
                <dl className="space-y-1.5 text-xs font-mono break-all">
                  <div>
                    <dt className="text-muted-foreground">
                      full_hash_file
                    </dt>
                    <dd className="mt-0.5">
                      <span className="inline-block rounded bg-muted px-2 py-1 text-card-foreground">
                        {hashState.fullHash.slice(0, 3) + '•'.repeat(hashState.fullHash.length - 3)}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="mt-2 text-muted-foreground">
                      short_hash_file
                    </dt>
                    <dd className="mt-0.5">
                      <span className="inline-block rounded bg-muted px-2 py-1 text-card-foreground">
                        {hashState.shortHash.slice(0, 3) + '•'.repeat(hashState.shortHash.length - 3)}
                      </span>
                    </dd>
                  </div>
                </dl>
              )}
            </div>
          </section>

          {/* AI-DNA + package */}
          <section className="grid gap-4 md:grid-cols-[2fr,1fr]">
            {/* AI-DNA */}
            <div className="rounded-2xl border border-border bg-muted/50 p-6">
              <h2 className="text-md font-semibold uppercase tracking-wide text-muted-foreground mb-3">
                AI-DNA (Technical Metadata)
              </h2>
              {aiDnaState.status === "idle" && (
                <p className="text-sm font-medium text-muted-foreground">
                  AI-DNA will be derived after hashing a valid file. No content
                  or EXIF is ever sent to the server.
                </p>
              )}
              {aiDnaState.status === "extracting" && (
                <p className="text-sm font-medium text-muted-foreground">
                  Extracting non-personal, technical metadata in-browser…
                </p>
              )}
              {aiDnaState.status === "error" && (
                <p className="text-sm font-medium text-destructive">
                  {aiDnaState.message}
                </p>
              )}
              {aiDnaState.status === "done" && (
                <dl className="space-y-2.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="font-medium text-muted-foreground">
                      Category
                    </dt>
                    <dd className="font-semibold text-card-foreground capitalize">
                      {aiDnaState.aiDna.category}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="font-medium text-muted-foreground">
                      File size (bytes)
                    </dt>
                    <dd className="font-semibold text-card-foreground">
                      {aiDnaState.aiDna.fileSizeBytes}
                    </dd>
                  </div>
                  {"mimeType" in aiDnaState.aiDna && (
                    <div className="flex justify-between gap-3">
                      <dt className="font-medium text-muted-foreground">
                        MIME type
                      </dt>
                      <dd className="font-semibold text-card-foreground">
                        {aiDnaState.aiDna.mimeType || "—"}
                      </dd>
                    </div>
                  )}

                  {/* Category-specific quick fields */}
                  {aiDnaState.aiDna.category === "image" && (
                    <>
                      <div className="flex justify-between gap-3">
                        <dt className="font-medium text-muted-foreground">
                          Resolution
                        </dt>
                        <dd className="font-semibold text-card-foreground">
                          {aiDnaState.aiDna.width && aiDnaState.aiDna.height
                            ? `${aiDnaState.aiDna.width}×${aiDnaState.aiDna.height}`
                            : "—"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="font-medium text-muted-foreground">
                          Aspect ratio
                        </dt>
                        <dd className="font-semibold text-card-foreground">
                          {aiDnaState.aiDna.aspectRatio
                            ? aiDnaState.aiDna.aspectRatio.toFixed(3)
                            : "—"}
                        </dd>
                      </div>
                    </>
                  )}

                  {aiDnaState.aiDna.category === "video" && (
                    <>
                      <div className="flex justify-between gap-3">
                        <dt className="font-medium text-muted-foreground">
                          Resolution
                        </dt>
                        <dd className="font-semibold text-card-foreground">
                          {aiDnaState.aiDna.width &&
                          aiDnaState.aiDna.height
                            ? `${aiDnaState.aiDna.width}×${aiDnaState.aiDna.height}`
                            : "—"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="font-medium text-muted-foreground">
                          Duration
                        </dt>
                        <dd className="font-semibold text-card-foreground">
                          {aiDnaState.aiDna.durationSeconds
                            ? `${aiDnaState.aiDna.durationSeconds.toFixed(
                                2
                              )} s`
                            : "—"}
                        </dd>
                      </div>
                    </>
                  )}

                  {aiDnaState.aiDna.category === "audio" && (
                    <div className="flex justify-between gap-3">
                      <dt className="font-medium text-muted-foreground">
                        Duration
                      </dt>
                      <dd className="font-semibold text-card-foreground">
                        {aiDnaState.aiDna.durationSeconds
                          ? `${aiDnaState.aiDna.durationSeconds.toFixed(2)} s`
                          : "—"}
                      </dd>
                    </div>
                  )}

                  {aiDnaState.aiDna.category === "document" && (
                    <>
                      <div className="flex justify-between gap-3">
                        <dt className="font-medium text-muted-foreground">
                          Page count
                        </dt>
                        <dd className="font-semibold text-card-foreground">
                          {aiDnaState.aiDna.pageCount ?? "—"}
                        </dd>
                      </div>
                    </>
                  )}

                  {aiDnaState.aiDna.category === "AI Logic" && (
                    <>
                      <div className="flex justify-between gap-3">
                        <dt className="font-medium text-muted-foreground">
                          Encoding
                        </dt>
                        <dd className="font-semibold text-card-foreground">
                          {aiDnaState.aiDna.encoding || "—"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="font-medium text-muted-foreground">
                          Line count
                        </dt>
                        <dd className="font-semibold text-card-foreground">
                          {aiDnaState.aiDna.lineCount ?? "—"}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>
              )}
            </div>

            {/* Package & consent */}
            <div className="space-y-4">

              <div className="rounded-2xl border border-border bg-muted/50 p-4">
                <h2 className="text-ls font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                  Zero-Access Guarantee
                </h2>
                <p className="text-xs font-medium text-muted-foreground">
                  CAEXV never receives your file, thumbnails, EXIF, or text
                  content. Only hashes and technical AI-DNA metadata are sent to
                  the backend.
                </p>
                <label className="mt-3 flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-3 w-3 accent-[color:var(--accent-blue)]"
                    checked={zeroAccessConfirmed}
                    onChange={(e) => setZeroAccessConfirmed(e.target.checked)}
                  />
                  <span className="font-medium text-card-foreground">I understand that my file never leaves this device.</span>
                </label>
              </div>
            </div>
          </section>
 
            
         

          

          {/* Actions */}
          <section className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-1">
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center justify-center rounded-full px-8 py-3 text-2xl font-semibold tracking-wide text-card-foreground border-2 border-border bg-muted/50 hover:bg-muted hover:border-ring transition-all shadow-md"
            >
              Clear selection
            </button>

            <button
              type="button"
              onClick={() => setIsPricingOpen(true)}
              disabled={!readyToRegister || isSubmitting}
              className="inline-flex text-2xl items-center justify-center rounded-full px-8 py-3 font-bold tracking-wide text-white shadow-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed bg-[linear-gradient(135deg,var(--accent-blue),var(--accent-gold))] hover:brightness-110 hover:shadow-xl hover:scale-105 active:scale-100"
            >
              {isSubmitting ? "Registering…" : "Register & Continue"}
            </button>

          </section>

          {
            <section className="flex flex-col items-center gap-2 text-center">
              {originCrestId && (
                <p className="text-sm font-semibold text-green-600 dark:text-green-400">
                  OriginCrest ID generated:{" "}
                  <span className="font-mono">{originCrestId}</span>
                </p>
              )}
              {goldCardUrl && (
                <div className="mt-2 flex flex-col items-center gap-2 rounded-2xl border border-green-500/30 bg-green-500/10 px-4 py-3">
                  <p className="text-sm font-semibold text-green-600 dark:text-green-400">
                    GoldCard PDF ready. Download before it disappears.
                  </p>
                  <a
                    href={goldCardUrl}
                    download={`GoldCard-${originCrestId ?? "certificate"}.pdf`}
                    className="inline-flex items-center gap-2 rounded-full bg-green-600 px-5 py-2 text-sm font-semibold text-white shadow hover:bg-green-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-400"
                  >
                    ⬇️ Download GoldCard
                  </a>
                  <p className="text-xs text-green-600/80 dark:text-green-400/80">
                    Link expires{" "}
                    {goldCardExpiresAt
                      ? `at ${new Date(goldCardExpiresAt).toLocaleTimeString()}`
                      : "in 60 seconds"}
                    .
                  </p>
                </div>
              )}
            </section>
          }
        </div>
      </div>
    </main>
  );
}
