"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { AuthScene } from "@/components/auth-shell";
import { EyeIcon, EyeOffIcon } from "lucide-react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState<"request" | "confirm">(token ? "confirm" : "request");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (token) {
      setStep("confirm");
    }
  }, [token]);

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

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.error?.message || "Failed to send reset link");
        setLoading(false);
        return;
      }

      setSuccess(
        data.data?.message ||
          "If an account exists with this email, a password reset link has been sent."
      );
      setLoading(false);
    } catch (err) {
      setError("An error occurred. Please try again.");
      setLoading(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    if (!token) {
      setError("Invalid reset token");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.error?.message || "Failed to reset password");
        setLoading(false);
        return;
      }

      setSuccess("Password reset successfully. Redirecting to login...");
      setTimeout(() => {
        router.push("/auth/login");
      }, 2000);
    } catch (err) {
      setError("An error occurred. Please try again.");
      setLoading(false);
    }
  };

  const Alert = ({
    tone,
    children,
  }: {
    tone: "error" | "success";
    children: React.ReactNode;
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

  const confirmView = (
    <AuthScene title="Set a new password">
      <div className="space-y-6">
        <div className="space-y-3 text-center">
          <p className="text-base text-white/70">
            Create a new password to regain access to your CAEXV vault.
          </p>
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        {success && <Alert tone="success">{success}</Alert>}
        <form onSubmit={handleConfirm} className="space-y-8">
          <div className="space-y-3">
            <label
              htmlFor="newPassword"
              className="text-xs font-semibold uppercase tracking-[0.35em] text-white/60"
            >
              New Password
            </label>
            <div className="relative">
              <input
                type={showNewPassword ? "text" : "password"}
                id="newPassword"
                name="newPassword"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                className="w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 pr-12 text-base text-white placeholder:text-white/35 focus:border-white/55 focus:outline-none focus:ring-2 focus:ring-white/30"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                className="absolute inset-y-0 right-4 flex items-center text-white/60 transition hover:text-white"
                aria-label={showNewPassword ? "Hide new password" : "Show new password"}
              >
                {showNewPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
          </div>
          <div className="space-y-3">
            <label
              htmlFor="confirmPassword"
              className="text-xs font-semibold uppercase tracking-[0.35em] text-white/60"
            >
              Confirm Password
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                id="confirmPassword"
                name="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 pr-12 text-base text-white placeholder:text-white/35 focus:border-white/55 focus:outline-none focus:ring-2 focus:ring-white/30"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute inset-y-0 right-4 flex items-center text-white/60 transition hover:text-white"
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              >
                {showConfirmPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading || success !== ""}
            className="w-full rounded-2xl bg-white py-4 text-lg font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
          >
            {loading ? "Resetting..." : "Reset Password"}
          </button>
        </form>
      </div>
    </AuthScene>
  );

  const requestView = (
    <AuthScene title="Forgot your password?">
      <div className="space-y-10">
        <div className="space-y-3 text-center">
          <p className="text-base text-white/70">
            Enter your account email and we’ll send a secure reset link.
          </p>
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        {success && <Alert tone="success">{success}</Alert>}
        <form onSubmit={handleRequest} className="space-y-8">
          <div className="space-y-3">
            <label
              htmlFor="email"
              className="text-xs font-semibold uppercase tracking-[0.35em] text-white/60"
            >
              Email Address
            </label>
            <input
              type="email"
              id="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-base text-white placeholder:text-white/35 focus:border-white/55 focus:outline-none focus:ring-2 focus:ring-white/30"
            />
          </div>
          <button
            type="submit"
            disabled={loading || success !== ""}
            className="w-full rounded-2xl bg-white py-4 text-lg font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
          >
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
          <p className="text-center text-sm text-white/70">
            Remember the password?{" "}
            <a href="/auth/login" className="font-semibold text-white hover:text-white/80">
              Sign back in
            </a>
          </p>
        </form>
      </div>
    </AuthScene>
  );

  return step === "confirm" ? confirmView : requestView;
}
