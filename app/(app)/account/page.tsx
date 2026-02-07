"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import Image from "next/image";

const InlineAlert = ({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: ReactNode;
}) => {
  const toneStyles =
    tone === "error"
      ? "border-rose-400/40 bg-rose-500/10 text-rose-100 shadow-rose-500/20"
      : "border-emerald-400/40 bg-emerald-500/10 text-emerald-100 shadow-emerald-500/20";

  return (
    <div className={`rounded-2xl border px-5 py-4 text-base font-medium shadow-inner ${toneStyles}`}>
      {children}
    </div>
  );
};

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [changingEmail, setChangingEmail] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  const [twoFAEnabled, setTwoFAEnabled] = useState(true);
  const [toggling2FA, setToggling2FA] = useState(false);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const supabase = createClient();
        const {
          data: { user: currentUser },
        } = await supabase.auth.getUser();

        if (!currentUser) {
          router.push("/auth/login");
          return;
        }

        setUser(currentUser);
        setNewEmail(currentUser.email || "");
        setLoading(false);
      } catch (err) {
        console.error("Error loading user:", err);
        router.push("/auth/login");
      }
    };

    loadUser();
  }, [router]);

  useEffect(() => {
    if (error) {
      toast.error(error);
    }
  }, [error]);

  useEffect(() => {
    if (success) {
      toast.success(success);
    }
  }, [success]);

  const joinedDate = useMemo(() => {
    if (!user?.created_at) return "";
    return new Intl.DateTimeFormat("en", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date(user.created_at));
  }, [user]);

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setChangingEmail(true);

    try {
      const res = await fetch("/api/auth/change-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newEmail, password: emailPassword }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.error?.message || "Failed to update email");
        setChangingEmail(false);
        return;
      }

      setSuccess(
        data.data?.message ||
          "Email update initiated. Please check your new email for confirmation."
      );
      setEmailPassword("");
      setChangingEmail(false);
    } catch (err) {
      setError("An error occurred. Please try again.");
      setChangingEmail(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match");
      return;
    }

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setChangingPassword(true);

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.error?.message || "Failed to update password");
        setChangingPassword(false);
        return;
      }

      setSuccess("Password updated successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setChangingPassword(false);
    } catch (err) {
      setError("An error occurred. Please try again.");
      setChangingPassword(false);
    }
  };

  const handleToggle2FA = async () => {
    setError("");
    setSuccess("");
    setToggling2FA(true);

    try {
      setSuccess("2FA is always enabled for security");
      setToggling2FA(false);
    } catch (err) {
      setError("An error occurred. Please try again.");
      setToggling2FA(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#03040a] px-6 py-16 text-white">
        <p className="text-white/60">Loading your account…</p>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#03040a] px-6 py-5 text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-16 top-0 h-96 w-96 rounded-full bg-yellow-400/10 blur-[180px]" />
        <div className="absolute bottom-0 right-0 h-128 w-lg rounded-full bg-emerald-400/10 blur-[240px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_60%)]" />
      </div>
      <div className="relative z-10 mx-auto flex max-w-5xl flex-col gap-4">
        <div className="text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl ">
            <Image src="/BrandLogo.png" alt="CAEXV" width={70} height={70} />
          </div>
          <p className="text-xl sm:text-lg uppercase tracking-[0.5em] text-white/60">Account Center</p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight">Manage your identity</h1>
          <p className="mt-3 text-base text-white/70">
            Keep your CAEXV credentials current and secure with a few clicks.
          </p>
        </div>

        <div className="space-y-3">
          {error && <InlineAlert tone="error">{error}</InlineAlert>}
          {success && <InlineAlert tone="success">{success}</InlineAlert>}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[28px] border border-white/10 bg-white/5 p-8 shadow-[0_35px_120px_rgba(0,0,0,0.55)] backdrop-blur-2xl lg:col-span-2">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.35em] text-white/60">Primary email</p>
                <p className="mt-3 text-2xl font-semibold">{user?.email}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-md text-white/70">
                <p>CAEXV joined</p>
                <p className="text-lg font-semibold text-white">{joinedDate || "—"}</p>
              </div>
            </div>
          </div>

          <div className="rounded-[28px] border border-white/10 bg-white/5 p-8 shadow-[0_25px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.35em] text-white/60">Credentials</p>
              <h2 className="text-2xl font-semibold">Update email</h2>
              <p className="text-sm text-white/70">Use your existing password to verify the change.</p>
            </div>
            <form onSubmit={handleChangeEmail} className="mt-6 space-y-6">
              <div className="space-y-3">
                <label
                  htmlFor="newEmail"
                  className="text-xs font-semibold uppercase tracking-[0.35em] text-white/60"
                >
                  New email
                </label>
                <input
                  type="email"
                  id="newEmail"
                  name="newEmail"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-base text-white placeholder:text-white/35 focus:border-white/55 focus:outline-none focus:ring-2 focus:ring-white/30"
                />
              </div>
              <div className="space-y-3">
                <label
                  htmlFor="emailPassword"
                  className="text-xs font-semibold uppercase tracking-[0.35em] text-white/60"
                >
                  Current password
                </label>
                <input
                  type="password"
                  id="emailPassword"
                  name="emailPassword"
                  value={emailPassword}
                  onChange={(e) => setEmailPassword(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-base text-white placeholder:text-white/35 focus:border-white/55 focus:outline-none focus:ring-2 focus:ring-white/30"
                />
              </div>
              <button
                type="submit"
                disabled={changingEmail}
                className="w-full rounded-2xl bg-white py-4 text-lg font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
              >
                {changingEmail ? "Updating…" : "Update email"}
              </button>
            </form>
          </div>

          <div className="rounded-[28px] border border-white/10 bg-white/5 p-8 shadow-[0_25px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.35em] text-white/60">Security</p>
              <h2 className="text-2xl font-semibold">Change password</h2>
              <p className="text-sm text-white/70">Pick something long, unique, and memorable.</p>
            </div>
            <form onSubmit={handleChangePassword} className="mt-6 space-y-6">
              <div className="space-y-3">
                <label
                  htmlFor="currentPassword"
                  className="text-xs font-semibold uppercase tracking-[0.35em] text-white/60"
                >
                  Current password
                </label>
                <input
                  type="password"
                  id="currentPassword"
                  name="currentPassword"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-base text-white placeholder:text-white/35 focus:border-white/55 focus:outline-none focus:ring-2 focus:ring-white/30"
                />
              </div>
              <div className="space-y-3">
                <label
                  htmlFor="newPassword"
                  className="text-xs font-semibold uppercase tracking-[0.35em] text-white/60"
                >
                  New password
                </label>
                <input
                  type="password"
                  id="newPassword"
                  name="newPassword"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-base text-white placeholder:text-white/35 focus:border-white/55 focus:outline-none focus:ring-2 focus:ring-white/30"
                />
              </div>
              <div className="space-y-3">
                <label
                  htmlFor="confirmPassword"
                  className="text-xs font-semibold uppercase tracking-[0.35em] text-white/60"
                >
                  Confirm password
                </label>
                <input
                  type="password"
                  id="confirmPassword"
                  name="confirmPassword"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-base text-white placeholder:text-white/35 focus:border-white/55 focus:outline-none focus:ring-2 focus:ring-white/30"
                />
              </div>
              <button
                type="submit"
                disabled={changingPassword}
                className="w-full rounded-2xl bg-white py-4 text-lg font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
              >
                {changingPassword ? "Updating…" : "Update password"}
              </button>
            </form>
          </div>

          <div className="rounded-[28px] border border-white/10 bg-white/5 p-8 shadow-[0_25px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl lg:col-span-2">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-white/60">Two-factor</p>
                <h2 className="mt-2 text-2xl font-semibold">Always-on verification</h2>
                <p className="mt-2 text-sm text-white/70">
                  {twoFAEnabled
                    ? "2FA is enforced for every sign in to keep your vault sealed."
                    : "Enable 2FA to add an extra verification step on login."}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm text-white/70">
                <p className="text-xs uppercase tracking-[0.35em] text-white/60">Status</p>
                <p className="mt-2 text-xl font-semibold text-white">
                  {twoFAEnabled ? "Enabled" : "Disabled"}
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <p className="text-sm text-white/70">
                You’ll receive a one-time verification code at every login before accessing the vault.
              </p>
              <button
                onClick={handleToggle2FA}
                disabled={toggling2FA}
                className="w-full rounded-2xl border border-white/20 px-6 py-4 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-50 md:w-auto"
              >
                {toggling2FA ? "Processing…" : twoFAEnabled ? "2FA enabled" : "Enable 2FA"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


