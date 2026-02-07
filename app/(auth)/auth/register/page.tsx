"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { AuthScene } from "@/components/auth-shell";
import { EyeIcon, EyeOffIcon } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (error) {
      toast.error(error);
    }
  }, [error]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.error?.message || "Registration failed");
        setLoading(false);
        return;
      }

      router.push("/auth/login?registered=true");
    } catch (err) {
      setError("An error occurred. Please try again.");
      setLoading(false);
    }
  };

  return (
    <AuthScene title="Create your CAEXV account">
      <div className="space-y-6">
        <div className="space-y-3 text-center">
          <p className="text-base text-white/70">
            Tell us where to reach you and set a secure password to begin.
          </p>
        </div>
        {error && (
          <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 px-5 py-4 text-base font-medium text-rose-100 shadow-inner shadow-rose-500/20">
            {error}
          </div>
        )}
        <form onSubmit={handleRegister} className="space-y-8">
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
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
            <p className="text-sm text-white/50">
              Use at least 8 characters with a mix of letters, numbers, and symbols.
            </p>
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
            disabled={loading}
            className="w-full rounded-2xl bg-white py-4 text-lg font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
          >
            {loading ? "Creating account..." : "Create Account"}
          </button>
          <p className="text-center text-sm text-white/70">
            Already part of CAEXV?{" "}
            <a href="/auth/login" className="font-semibold text-white hover:text-white/80">
              Sign in instead
            </a>
          </p>
        </form>
      </div>
    </AuthScene>
  );
}
