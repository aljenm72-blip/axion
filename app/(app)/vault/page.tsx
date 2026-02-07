"use client";
import { useEffect, useState } from "react";
import { headingFont } from "@/lib/fonts";
import { createClient } from "@/lib/supabase/client";
import toast from "react-hot-toast";
import { Download, FileText, Loader2 } from "lucide-react";

interface RegistryEntry {
  registry_id: string;
  origincrest_id: string;
  file_type: string;
  category: string;
  short_hash_file: string;
  short_hash_certificate: string;
  file_size_bytes: number;
  uploaded_at: string;
  vault_certificate_path: string | null;
}

interface VaultEntry {
  registry_id: string;
  locked: boolean;
}

export default function VaultPage() {
  const [entries, setEntries] = useState<RegistryEntry[]>([]);
  const [vaultEntries, setVaultEntries] = useState<Map<string, boolean>>(new Map());
  const [loading, setLoading] = useState(true);
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadVaultData();
  }, []);

  const loadVaultData = async () => {
    try {
      const supabase = createClient();
      
      // Fetch PRO entries from registry_entries
      const { data: registryData, error: registryError } = await supabase
        .from("registry_entries")
        .select("*")
        .eq("package_type", "PRO")
        .eq("status", "active")
        .order("uploaded_at", { ascending: false });

      if (registryError) {
        console.error("Error fetching registry entries:", registryError);
        toast.error("Failed to load vault entries");
        return;
      }

      if (registryData) {
        setEntries(registryData as RegistryEntry[]);
      }

      // Fetch vault_entries to check which are already downloaded
      const { data: vaultData, error: vaultError } = await supabase
        .from("vault_entries")
        .select("registry_id, locked");

      if (vaultError) {
        console.error("Error fetching vault entries:", vaultError);
      } else if (vaultData) {
        const lockedMap = new Map<string, boolean>();
        vaultData.forEach((entry: VaultEntry) => {
          lockedMap.set(entry.registry_id, entry.locked);
        });
        setVaultEntries(lockedMap);
      }
    } catch (error) {
      console.error("Error loading vault data:", error);
      toast.error("Failed to load vault data");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (entry: RegistryEntry) => {
    if (!entry.vault_certificate_path) {
      toast.error("Certificate path not found");
      return;
    }

    if (vaultEntries.get(entry.registry_id)) {
      toast.error("This certificate has already been downloaded");
      return;
    }

    if (downloadingIds.has(entry.registry_id)) {
      return; // Already downloading
    }

    setDownloadingIds((prev) => new Set(prev).add(entry.registry_id));

    try {
      const supabase = createClient();
      
      const { data, error } = await supabase.functions.invoke("vault-download-certificate", {
        body: {
          vault_certificate_path: entry.vault_certificate_path,
          registry_id: entry.registry_id,
        },
      });

      if (error) {
        console.error("Download error:", error);
        toast.error(error.message || "Failed to download certificate");
        return;
      }

      if (!data?.pdf_base64) {
        toast.error("No PDF data received");
        return;
      }

      // Convert base64 to blob and trigger download
      const binaryString = atob(data.pdf_base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `certificate-${entry.short_hash_certificate || entry.registry_id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success("Certificate downloaded successfully");
      
      // Mark as downloaded in local state
      setVaultEntries((prev) => {
        const newMap = new Map(prev);
        newMap.set(entry.registry_id, true);
        return newMap;
      });

      // Reload vault data to sync with server
      await loadVaultData();
    } catch (error) {
      console.error("Download error:", error);
      toast.error("Failed to download certificate");
    } finally {
      setDownloadingIds((prev) => {
        const newSet = new Set(prev);
        newSet.delete(entry.registry_id);
        return newSet;
      });
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className={`${headingFont.className} text-4xl font-bold`}>Vault</h1>
        <a
          href="/upload"
          className="rounded-lg bg-foreground px-4 py-2 text-background transition-colors hover:bg-foreground/90"
        >
          Upload Files
        </a>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-lg border">
          <div className="p-8 text-center text-muted-foreground">
            <p className={`${headingFont.className} mb-2 text-lg`}>No files in vault</p>
            <p className={`${headingFont.className} text-sm`}>
              Start by uploading your first PRO file to see it here
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border">
          <div className="divide-y">
            {entries.map((entry) => {
              const isDownloaded = vaultEntries.get(entry.registry_id) || false;
              const isDownloading = downloadingIds.has(entry.registry_id);

              return (
                <div
                  key={entry.registry_id}
                  className="flex items-center justify-between p-4 transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-center gap-4 flex-1">
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted">
                      <FileText className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className={`${headingFont.className} font-semibold`}>
                          {entry.origincrest_id}
                        </p>
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                          PRO
                        </span>
                        {isDownloaded && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                            Downloaded
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="capitalize">{entry.file_type}</span>
                        <span>•</span>
                        <span>{entry.category.toUpperCase()}</span>
                        <span>•</span>
                        <span>Hash: {entry.short_hash_file}</span>
                        <span>•</span>
                        <span>{formatFileSize(entry.file_size_bytes)}</span>
                        <span>•</span>
                        <span>{formatDate(entry.uploaded_at)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="ml-4">
                    <button
                      onClick={() => handleDownload(entry)}
                      disabled={isDownloaded || isDownloading || !entry.vault_certificate_path}
                      className="flex items-center gap-2 rounded-lg bg-foreground px-4 py-2 text-background transition-colors hover:bg-foreground/90 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isDownloading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Downloading...</span>
                        </>
                      ) : isDownloaded ? (
                        <>
                          <Download className="h-4 w-4" />
                          <span>Downloaded</span>
                        </>
                      ) : (
                        <>
                          <Download className="h-4 w-4" />
                          <span>Download</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

