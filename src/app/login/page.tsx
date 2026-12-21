"use client";

import { ArrowLeft, Heart, Lock, Phone, ShieldCheck, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [initialized, setInitialized] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/setup")
      .then((r) => r.json())
      .then((d) => setInitialized(Boolean(d.initialized)))
      .catch(() => setInitialized(true));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, password, setupToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Setup failed.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#451526] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#641E32_0%,#451526_60%,#290C16_100%)]" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#D6B879] hover:text-[#FFF9F0] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Mohit &amp; Divya Wedding Website
        </Link>

        <div className="rounded-3xl bg-[#FFF9F0] text-[#292020] p-7 sm:p-8 shadow-2xl border border-[#D6B879]/40 space-y-6">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 rounded-2xl bg-[#641E32] text-[#D6B879] flex items-center justify-center mx-auto shadow-sm">
              {initialized === false ? (
                <UserPlus className="w-5 h-5" />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </div>
            <h1 className="font-luxury text-2xl font-semibold text-[#641E32] pt-1">
              {initialized === false
                ? "Initialize Super Admin"
                : "Wedding Management Portal"}
            </h1>
            <p className="text-xs text-[#292020]/70 flex items-center justify-center gap-1">
              Mohit Rathor <Heart className="w-3 h-3 text-[#641E32] fill-[#641E32]" /> Divya Rathor
            </p>
          </div>

          {initialized === null ? (
            <p className="text-center text-xs text-zinc-500 py-6">
              Checking portal status...
            </p>
          ) : initialized === false ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <div className="p-3 rounded-xl bg-[#F5EDE2] border border-[#D6B879]/40 text-xs text-[#641E32]">
                First-time setup: Create the primary <strong>Super Admin</strong>{" "}
                account using your setup token from <code>.env</code>.
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Full Name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Mohit Rathor"
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Indian Mobile Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Password (min 8 characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="password"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Setup Token
                </label>
                <input
                  required
                  type="password"
                  value={setupToken}
                  onChange={(e) => setSetupToken(e.target.value)}
                  placeholder="SUPER_ADMIN_SETUP_TOKEN"
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm"
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-[#641E32] hover:bg-[#451526] text-white text-sm font-semibold cursor-pointer transition-colors disabled:opacity-60"
              >
                {submitting ? "Creating Super Admin..." : "Create Super Admin"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Mobile Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit Indian mobile number"
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#641E32]/25"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#641E32]/25"
                  />
                </div>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-[#641E32] hover:bg-[#451526] text-white text-sm font-semibold cursor-pointer transition-colors disabled:opacity-60"
              >
                {submitting ? "Signing In..." : "Sign In to Dashboard"}
              </button>

              <p className="text-[11px] text-center text-[#292020]/60">
                Protected by role-based access control &amp; rate limiting.
                Contact Super Admin for password resets.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
