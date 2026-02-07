"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import toast from "react-hot-toast";
import { AuthScene } from "@/components/auth-shell";
import { EyeIcon, EyeOffIcon } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"login" | "2fa">("login");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [storedPassword, setStoredPassword] = useState(""); // Store password for 2FA step

  // Check for URL parameters (email confirmation, errors, etc.)
  useEffect(() => {
    const confirmed = searchParams.get("confirmed");
    const registered = searchParams.get("registered");
    const errorParam = searchParams.get("error");
    const message = searchParams.get("message");

    if (confirmed === "true") {
      setSuccess("Email confirmed successfully! You can now log in.");
      router.replace("/auth/login");
      return;
    }

    if (registered === "true") {
      setSuccess(
        "Account created successfully. Please confirm your email before logging in."
      );
      router.replace("/auth/login");
      return;
    }

    if (errorParam) {
      setError(message || "An error occurred. Please try again.");
      router.replace("/auth/login");
    }
  }, [searchParams, router]);

  useEffect(() => {
    const redirectIfAuthenticated = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        router.replace("/dashboard");
      }
    };

    redirectIfAuthenticated();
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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.error?.message || "Login failed");
        setLoading(false);
        return;
      }

      // Store password for 2FA verification step
      setStoredPassword(password);
      // Move to 2FA step
      setStep("2fa");
      setLoading(false);
    } catch (err) {
      setError("An error occurred. Please try again.");
      setLoading(false);
    }
  };

  const handle2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, password: storedPassword }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.error?.message || "Invalid code");
        setLoading(false);
        return;
      }

      // Login successful - redirect to dashboard
      router.push("/dashboard");
    } catch (err) {
      setError("An error occurred. Please try again.");
      setLoading(false);
    }
  };

  if (step === "2fa") {
    return (
      <AuthScene title="Two-Factor Verification">
        <div className="space-y-8">
          <div className="space-y-3 text-center">
            <p className="text-sm uppercase tracking-[0.4em] text-white/50">
              Secure Challenge
            </p>
            <p className="text-base text-white/70">
              Enter the 6-digit code sent to your email to finish signing in.
            </p>
          </div>
          {error && (
            <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 px-5 py-4 text-base font-medium text-rose-100 shadow-inner shadow-rose-500/20">
              {error}
            </div>
          )}
          <form onSubmit={handle2FA} className="space-y-8">
            <div className="space-y-3">
              <label
                htmlFor="code"
                className="text-sm font-semibold uppercase tracking-[0.35em] text-white/60"
              >
                Verification Code
              </label>
              <input
                type="text"
                id="code"
                name="code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                required
                maxLength={6}
                placeholder="000000"
                autoFocus
                className="w-full rounded-2xl border border-white/15 bg-white/5 px-6 py-5 text-center text-3xl font-semibold tracking-[0.6em] text-white placeholder:text-white/30 focus:border-white/55 focus:outline-none focus:ring-2 focus:ring-white/30"
              />
            </div>
            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full rounded-2xl bg-white py-4 text-lg font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify & Continue"}
            </button>
            <button
              type="button"
              onClick={() => setStep("login")}
              className="w-full text-sm font-semibold text-white/70 transition hover:text-white"
            >
              Back to Login
            </button>
          </form>
        </div>
      </AuthScene>
    );
  }

  return (
    <AuthScene title="Sign in to CAEXV">
      <div className="space-y-6">
        <div className="space-y-3 text-center">
          <p className="text-base text-white/70">
            Enter your credentials to access the zero-access vault.
          </p>
        </div>
        {success && (
          <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 px-5 py-4 text-base font-medium text-emerald-100 shadow-inner shadow-emerald-500/20">
            {success}
          </div>
        )}
        {error && (
          <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 px-5 py-4 text-base font-medium text-rose-100 shadow-inner shadow-rose-500/20">
            {error}
          </div>
        )}
        <form onSubmit={handleLogin} className="space-y-8">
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
          <div className="space-y-3">
            <label
              htmlFor="password"
              className="text-xs font-semibold uppercase tracking-[0.35em] text-white/60"
            >
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 pr-12 text-base text-white placeholder:text-white/35 focus:border-white/55 focus:outline-none focus:ring-2 focus:ring-white/30"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-4 flex items-center text-white/60 transition hover:text-white"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-4 text-sm text-white/60 sm:flex-row sm:items-center sm:justify-between">
            <a
              href="/auth/reset-password"
              className="font-semibold text-white transition hover:text-white/70"
            >
              Forgot password?
            </a>
            <p>
              No account yet?{" "}
              <a href="/auth/register" className="font-semibold text-white transition hover:text-white/80">
                Create one
              </a>
            </p>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-white py-4 text-lg font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
          >
            {loading ? "Signing you in..." : "Sign In"}
          </button>
        </form>
      </div>
    </AuthScene>
  );
}
