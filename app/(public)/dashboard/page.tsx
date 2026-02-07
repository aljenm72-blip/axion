
import {
  ShieldCheck,
  FileText,
  Activity,
  Upload,
  Search,
  Vault,
  ArrowUpRight,
  CircleDot,
  Hash,
} from "lucide-react";

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "@/components/ui/table";
// Mock data functions - replacing Supabase calls
async function getDashboardData() {
  // Return mock data
  return {
    totalFiles: 47,
    storageUsed: 0, // Zero-access, no storage
    vaultEntries: 23,
    recentUploads: [
      { package_type: "PRO", uploaded_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString() },
      { package_type: "BASIC", uploaded_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString() },
      { package_type: "PRO", uploaded_at: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString() },
      { package_type: "BASIC", uploaded_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() },
      { package_type: "BASIC", uploaded_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() },
    ],
    packageBreakdown: { BASIC: 24, PRO: 23 },
  };
}


function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
function formatTimeAgo(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins} min ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return formatDate(dateString);
}

function maskOriginCrestId(origincrestId: string): string {
  const parts = origincrestId.split("-");
  if (parts.length < 2) return origincrestId;
  const last = parts[parts.length - 1];
  return `OC-••••-${last}`;
}
// Mock data functions - replacing Supabase calls
export async function getStats() {
  // Return mock stats data
  return {
    totalRegistrations: 47,
    basicRegistrations: 24,
    proRegistrations: 23,
    activeEntries: 42,
    burnedEntries: 3,
    deprecatedEntries: 2,
  };
}

export async function getActivity() {
  // Return mock activity data
  const now = Date.now();
  const activities = [
    {
      id: "act-1",
      type: "registration",
      label: "New file registered",
      detail: "PDF / Legal Document • short hash: a3f2b1",
      time: formatTimeAgo(new Date(now - 15 * 60 * 1000).toISOString()),
    },
    {
      id: "act-2",
      type: "vault",
      label: "PRO Vault re-download",
      detail: "OriginCrestID: OC-••••-8f3a",
      time: formatTimeAgo(new Date(now - 45 * 60 * 1000).toISOString()),
    },
    {
      id: "act-3",
      type: "registration",
      label: "New file registered",
      detail: "Image / Certificate • short hash: 7e9c4d",
      time: formatTimeAgo(new Date(now - 2 * 60 * 60 * 1000).toISOString()),
    },
    {
      id: "act-4",
      type: "registration",
      label: "New file registered",
      detail: "PDF / Contract • short hash: 2b8f1a",
      time: formatTimeAgo(new Date(now - 3 * 60 * 60 * 1000).toISOString()),
    },
    {
      id: "act-5",
      type: "vault",
      label: "PRO Vault re-download",
      detail: "OriginCrestID: OC-••••-5c2e",
      time: formatTimeAgo(new Date(now - 5 * 60 * 60 * 1000).toISOString()),
    },
    {
      id: "act-6",
      type: "registration",
      label: "New file registered",
      detail: "Document / License • short hash: 9d4a7f",
      time: formatTimeAgo(new Date(now - 8 * 60 * 60 * 1000).toISOString()),
    },
    {
      id: "act-7",
      type: "registration",
      label: "New file registered",
      detail: "PDF / Invoice • short hash: 3e6b2c",
      time: formatTimeAgo(new Date(now - 12 * 60 * 60 * 1000).toISOString()),
    },
    {
      id: "act-8",
      type: "vault",
      label: "PRO Vault re-download",
      detail: "OriginCrestID: OC-••••-1a9f",
      time: formatTimeAgo(new Date(now - 18 * 60 * 60 * 1000).toISOString()),
    },
    {
      id: "act-9",
      type: "registration",
      label: "New file registered",
      detail: "Image / ID Card • short hash: 5f8a3d",
      time: formatTimeAgo(new Date(now - 24 * 60 * 60 * 1000).toISOString()),
    },
    {
      id: "act-10",
      type: "registration",
      label: "New file registered",
      detail: "PDF / Report • short hash: 4c7e1b",
      time: formatTimeAgo(new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString()),
    },
  ];

  return activities;
}

export async function getRecentEntries() {
  // Return mock recent entries data
  const now = Date.now();
  const fileTypes = ["PDF", "Image", "Document", "Certificate"];
  const categories = ["LEGAL", "CONTRACT", "LICENSE", "INVOICE", "ID", "CERTIFICATE"];
  const packages: ("BASIC" | "PRO")[] = ["BASIC", "PRO"];
  const statuses = ["active", "active", "active", "active", "burned", "deprecated"]; // Mostly active

  return Array.from({ length: 15 }, (_, i) => {
    const timestamp = new Date(now - i * 2 * 60 * 60 * 1000).toISOString();
    return {
      shortHash: Math.random().toString(36).substring(2, 8),
      fileType: fileTypes[Math.floor(Math.random() * fileTypes.length)],
      category: categories[Math.floor(Math.random() * categories.length)],
      package: packages[Math.floor(Math.random() * packages.length)],
      status: statuses[Math.floor(Math.random() * statuses.length)],
      timestamp,
    };
  });
}

export async function getDailyRegistrations() {
  // Return mock daily registration data for the chart
  return [
    { day: "Mon", value: 8 },
    { day: "Tue", value: 12 },
    { day: "Wed", value: 6 },
    { day: "Thu", value: 15 },
    { day: "Fri", value: 10 },
    { day: "Sat", value: 4 },
    { day: "Sun", value: 3 },
  ];
}

export default async function DashboardPage() {
  // Fetch all data (now using mock data)
  const [stats, activity, recentEntries, dailyRegistrations] = await Promise.all([
    getStats(),
    getActivity(),
    getRecentEntries(),
    getDailyRegistrations(),
  ]);

  // Mock user name for display
  const userName = "Miguel";

  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex-1">
        <section className="container mx-auto px-4 py-10 lg:py-12">
          {/* Top header / hero */}
          <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
                <CircleDot className="h-3 w-3 text-emerald-500" />
                <span>Zero-Access Registry • Live</span>
              </div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Welcome back, <span className="bg-gradient-to-br from-pink-500 to-blue-500 bg-clip-text text-transparent">{userName}</span>
              </h1>
              <p className="max-w-xl text-sm text-muted-foreground">
                This is your OriginCrest cockpit. Monitor registrations, verify proofs, and keep your everything.
         
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Button asChild size="sm" variant="outline">
                <a href="/hashcheck">
                  <Search className="mr-2 h-4 w-4" />
                  HashCheck
                </a>
              </Button>
              <Button asChild size="sm">
                <a href="/upload">
                  <Upload className="mr-2 h-4 w-4" />
                  New Registration
                </a>
              </Button>
            </div>
          </div>

          {/* Main grid - responsive: 1 col (mobile), 2 cols (md), 3 cols (lg) */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {/* Stats row - spans all columns on mobile, 3 cols on larger screens */}
            <div className="grid gap-3 sm:gap-4 sm:grid-cols-3 md:col-span-2 lg:col-span-3">
              <Card className="border-border/70 =">
                <CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
                  <CardTitle className="flex items-center justify-between text-[12px] sm:text-lg font-medium text-muted-foreground">
                    <span className="truncate pr-2">Total registrations</span>
                    <ShieldCheck className="h-3 w-3 sm:h-4 sm:w-4 text-accent-blue shrink-0" />
                  </CardTitle>
                  <CardDescription className="text-[10px] sm:text-[14px] text-muted-foreground mt-1">
                    Immutable registry entries
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
                  <div className="text-xl sm:text-2xl font-semibold">
                    {stats.totalRegistrations.toLocaleString()}
                  </div>
                  <p className="mt-1.5 sm:mt-1 text-[10px] sm:text-xs text-muted-foreground leading-relaxed">
                    <span className="block sm:inline">Active: {stats.activeEntries}</span>{" "}
                    <span className="hidden sm:inline">•</span>{" "}
                    <span className="block sm:inline">Burned: {stats.burnedEntries}</span>{" "}
                    <span className="hidden sm:inline">•</span>{" "}
                    <span className="block sm:inline">Deprecated: {stats.deprecatedEntries}</span>
                  </p>
                </CardContent>
              </Card>

              <Card className="border-border/70">
                <CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
                  <CardTitle className="flex items-center justify-between text-[10px] sm:text-lg font-medium text-muted-foreground">
                    <span className="truncate pr-2">BASIC uploads</span>
                    <FileText className="h-3 w-3 sm:h-4 sm:w-4 text-accent-gold shrink-0" />
                  </CardTitle>
                  <CardDescription className="text-[10px] sm:text-[14px] text-muted-foreground mt-1">
                    Simple, 60-second certificates
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
                  <div className="text-xl sm:text-2xl font-semibold">
                    {stats.basicRegistrations.toLocaleString()}
                  </div>
                  <Progress
                    value={
                      stats.totalRegistrations > 0
                        ? (stats.basicRegistrations / stats.totalRegistrations) * 100
                        : 0
                    }
                    className="mt-2.5 sm:mt-3 h-1.5 sm:h-2"
                  />
                  <p className="mt-1.5 sm:mt-1 text-[10px] sm:text-xs text-muted-foreground">
                    {stats.totalRegistrations > 0
                      ? Math.round(
                          (stats.basicRegistrations / stats.totalRegistrations) * 100
                        )
                      : 0}
                    % of all registrations
                  </p>
                </CardContent>
              </Card>

              <Card className="border-border/70">
                <CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
                  <CardTitle className="flex items-center justify-between text-[10px] sm:text-lg font-medium text-muted-foreground">
                    <span className="truncate pr-2">PRO vault usage</span>
                    <Vault className="h-3 w-3 sm:h-4 sm:w-4 text-primary shrink-0" />
                  </CardTitle>
                  <CardDescription className="text-[10px] sm:text-[14px] text-muted-foreground mt-1">
                    Encrypted certificates stored
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
                  <div className="text-xl sm:text-2xl font-semibold">
                    {stats.proRegistrations.toLocaleString()}
                  </div>
                  <Progress
                    value={
                      stats.totalRegistrations > 0
                        ? (stats.proRegistrations / stats.totalRegistrations) * 100
                        : 0
                    }
                    className="mt-2.5 sm:mt-3 h-1.5 sm:h-2"
                  />
                  <p className="mt-1.5 sm:mt-1 text-[10px] sm:text-xs text-muted-foreground">
                    {stats.totalRegistrations > 0
                      ? Math.round(
                          (stats.proRegistrations / stats.totalRegistrations) * 100
                        )
                      : 0}
                    % PRO entries
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Registry overview - 2 columns on md+, 1 column on mobile */}
            <Card className="border-border/70 md:col-span-2 lg:col-span-2">
              <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <CardTitle className="text-[14px] sm:text-lg font-medium">Registry overview</CardTitle>
                  <CardDescription className="text-xs sm:text-[14px]">
                    Recent registration volume and package mix over the last 7 days.
                  </CardDescription>
                </div>
                <Badge variant="outline" className="text-xs sm:text-[14px]">
                  Zero-Access • No files stored
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="grid gap-6 md:grid-cols-[2fr,1.2fr]">
                  {/* Mini bar chart using simple divs */}
                  <div className="space-y-3">
                    <div className="flex items-end gap-1 rounded-lg bg-card p-3">
                      {dailyRegistrations.map((d) => (
                        <div
                          key={d.day}
                          className="flex flex-1 flex-col items-center gap-1"
                        >
                          <div
                            className="w-full rounded-full bg-primary/30"
                            style={{ height: `${10 + d.value * 4}px` }}
                          >
                            <div className="h-full rounded-full bg-primary" />
                          </div>
                          <span className="text-[10px] text-muted-foreground">
                            {d.day}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Visual only – all values are based on non-personal, technical
                      metadata from the registry.
                    </p>
                  </div>

                  {/* Package breakdown */}
                  <div className="space-y-3 rounded-lg bg-card p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-muted-foreground">
                        Package distribution
                      </p>
                      <Activity className="h-4 w-4 text-accent-blue" />
                    </div>
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span>BASIC</span>
                        <span className="font-mono">
                          {stats.basicRegistrations} (
                          {stats.totalRegistrations > 0
                            ? Math.round(
                                (stats.basicRegistrations /
                                  stats.totalRegistrations) *
                                  100
                              )
                            : 0}
                          %)
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>PRO</span>
                        <span className="font-mono">
                          {stats.proRegistrations} (
                          {stats.totalRegistrations > 0
                            ? Math.round(
                                (stats.proRegistrations /
                                  stats.totalRegistrations) *
                                  100
                              )
                            : 0}
                          %)
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                      <Badge variant="outline" className="border-primary/40 text-primary">
                        No file content
                      </Badge>
                      <Badge variant="outline" className="border-accent-blue/40 text-accent-blue">
                        No EXIF / OCR
                      </Badge>
                      <Badge variant="outline" className="border-accent-gold/40 text-accent-gold">
                        Hash-only registry
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Live activity feed - 1 column on md+, full width on mobile */}
            <Card className="border-border/70 md:col-span-1 lg:col-span-1">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-medium">
                    Live activity feed
                  </CardTitle>
                  <CardDescription className="text-xs">
                    High-level actions only. No IPs, no file data – fully Zero-Access.
                  </CardDescription>
                </div>
                <Badge variant="outline" className="text-[11px]">
                  Monitoring
                </Badge>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-72">
                  <div className="space-y-3">
                    {activity.length > 0 ? (
                      activity.map((activityItem) => (
                        <div
                          key={activityItem.id}
                          className="flex items-start gap-3 rounded-lg border border-border/70 bg-card px-3 py-2.5 text-xs"
                        >
                          <ActivityIcon type={activityItem.type} />
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{activityItem.label}</p>
                              <span className="text-[10px] text-muted-foreground">
                                {activityItem.time}
                              </span>
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              {activityItem.detail}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground text-center py-4">
                        No recent activity
                      </p>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Recent entries table - 2 columns on md+, full width on mobile */}
            <Card className="border-border/70 md:col-span-2 lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-medium">Latest registry entries</CardTitle>
                  <CardDescription className="text-xs">
                    Recently registered assets from your account. No file names, no content – just hash-based proofs.
                  </CardDescription>
                </div>
                <Button asChild size="icon" variant="outline">
                  <a href="/upload">
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </Button>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-72">
                  <div className="min-w-full">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[110px] text-[11px]">Short hash</TableHead>
                          <TableHead className="text-[11px] hidden md:table-cell">Type</TableHead>
                          <TableHead className="text-[11px] hidden lg:table-cell">Category</TableHead>
                          <TableHead className="text-[11px]">Package</TableHead>
                          <TableHead className="text-right text-[11px] hidden sm:table-cell">Timestamp (UTC)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {recentEntries.length > 0 ? (
                          recentEntries.map((entry) => (
                            <TableRow key={entry.shortHash}>
                              <TableCell className="font-mono text-xs text-muted-foreground">
                                {entry.shortHash}
                              </TableCell>
                              <TableCell className="text-xs capitalize hidden md:table-cell">
                                {entry.fileType}
                              </TableCell>
                              <TableCell className="text-xs uppercase hidden lg:table-cell">
                                {entry.category}
                              </TableCell>
                              <TableCell className="text-xs">
                                <Badge
                                  variant={entry.package === "PRO" ? "default" : "outline"}
                                  className={
                                    entry.package === "PRO"
                                      ? "bg-primary"
                                      : ""
                                  }
                                >
                                  {entry.package}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right text-xs text-muted-foreground hidden sm:table-cell">
                                {formatDate(entry.timestamp)}
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-4">
                              No recent entries
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Tools & quick actions - 1 column on md+, full width on mobile */}
            <Card className="border-border/70 md:col-span-1 lg:col-span-1">
              <CardHeader>
                <CardTitle className="text-sm font-medium">
                  Tools & quick actions
                </CardTitle>
                <CardDescription className="text-xs">
                  Everything you need to operate the registry – without touching user files.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="upload" className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="upload" className="text-xs">
                      Upload
                    </TabsTrigger>
                    <TabsTrigger value="hashcheck" className="text-xs">
                      HashCheck
                    </TabsTrigger>
                    <TabsTrigger value="vault" className="text-xs">
                      PRO Vault
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="upload" className="mt-4 space-y-3 text-xs">
                    <p className="text-muted-foreground">
                      Register a new file from your device. Hashing, AI-DNA, and GoldCard
                      generation happen 100% in your browser.
                    </p>
                    <Button asChild size="sm" className="inline-flex gap-2">
                      <a href="/upload">
                        <Upload className="h-4 w-4" />
                        Open upload interface
                      </a>
                    </Button>
                  </TabsContent>

                  <TabsContent value="hashcheck" className="mt-4 space-y-3 text-xs">
                    <p className="text-muted-foreground">
                      Verify whether a file is registered, and optionally prove that a
                      GoldCard certificate cryptographically matches the original.
                    </p>
                    <Button asChild size="sm" variant="outline" className="inline-flex gap-2">
                      <a href="/hashcheck">
                        <Hash className="h-4 w-4" />
                        Open HashCheck
                      </a>
                    </Button>
                  </TabsContent>

                  <TabsContent value="vault" className="mt-4 space-y-3 text-xs">
                    <p className="text-muted-foreground">
                      For PRO entries, re-download the encrypted certificate once. The
                      server never sees the decrypted PDF.
                    </p>
                    <Button asChild size="sm" variant="outline" className="inline-flex gap-2">
                      <a href="/vault">
                        <Vault className="h-4 w-4" />
                        Go to PRO Vault
                      </a>
                    </Button>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  if (normalized === "active") {
    return (
      <Badge className="bg-emerald-600/90 text-emerald-50 hover:bg-emerald-600">
        active
      </Badge>
    );
  }
  if (normalized === "burned") {
    return (
      <Badge variant="outline" className="border-destructive/40 text-destructive">
        burned
      </Badge>
    );
  }
  if (normalized === "deprecated") {
    return (
      <Badge variant="outline" className="border-muted-foreground/40 text-muted-foreground">
        deprecated
      </Badge>
    );
  }
  return <Badge variant="outline">{status}</Badge>;
}

function ActivityIcon({ type }: { type: string }) {
  const size = "h-4 w-4";
  if (type === "registration") return <Upload className={size} />;
  if (type === "hashcheck") return <Search className={size} />;
  if (type === "vault") return <Vault className={size} />;
  if (type === "security") return <ShieldCheck className={size} />;
  return <Activity className={size} />;
}
