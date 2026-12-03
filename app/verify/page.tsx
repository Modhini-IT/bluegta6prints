"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Search, Award, ArrowUpRight } from "lucide-react";
import Link from "next/link";

export default function VerifyPortalPage() {
  const router = useRouter();
  const [certId, setCertId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = certId.trim().toUpperCase();
    if (!trimmed) {
      setError("Please enter a valid certificate identifier.");
      return;
    }
    router.push(`/verify/${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="space-y-10 py-4 sm:py-8 max-w-2xl mx-auto">
      <div className="space-y-2 text-center">
        <span className="eyebrow">Credential Registry</span>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111111]">
          Verify Digital Credential
        </h1>
        <p className="text-xs sm:text-sm text-[#737373]">
          Official verification portal for credentials conferred by the Developer Student Community at SVCE.
        </p>
      </div>

      {/* Verification Lookup Card */}
      <div className="editorial-card p-6 sm:p-8 space-y-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
              Certificate Identifier
            </label>
            <input
              type="text"
              required
              placeholder="e.g. CERT-BP27-DEMO-9999"
              value={certId}
              onChange={(e) => {
                setCertId(e.target.value);
                if (error) setError(null);
              }}
              className={`w-full h-10 px-3 text-xs font-mono text-[#111111] bg-white border rounded-sm outline-none transition-colors focus:border-[#111111] ${
                error ? "border-[#111111] bg-[#FAFAFA]" : "border-[#E5E5E5]"
              }`}
            />
            {error && <p className="text-[11px] text-[#111111] font-mono font-semibold">{error}</p>}
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 bg-[#111111] py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] transition-colors rounded-sm shadow-sm"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Verify Credential Authenticity</span>
          </button>
        </form>

        <div className="pt-4 border-t border-[#E5E5E5] flex items-center justify-between text-xs text-[#737373]">
          <span>Need to find your certificate ID?</span>
          <Link
            href="/lookup"
            className="font-mono font-semibold text-[#111111] hover:underline flex items-center gap-1"
          >
            <span>Registration Lookup</span>
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Cryptographic Standards Panel */}
      <div className="editorial-panel p-6 sm:p-8 space-y-4 border border-[#E5E5E5]">
        <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#111111]">
          <ShieldCheck className="h-4 w-4" />
          <span>Tamper-Proof Verification Standard</span>
        </div>
        <p className="text-xs text-[#737373] leading-relaxed">
          Every official certificate issued by DSC SVCE is cryptographically hashed with SHA-256 and stored in an immutable verification registry. Anyone holding an official certificate or QR code can instantly verify its authenticity, conferment date, and recipient validity.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
          <div className="border border-[#E5E5E5] bg-white p-3 font-mono">
            <span className="text-[#111111] font-bold block text-[11px]">Format</span>
            <span className="text-[#737373] text-[10px]">CERT-{"<EVENT>"}-{"<HASH>"}</span>
          </div>
          <div className="border border-[#E5E5E5] bg-white p-3 font-mono">
            <span className="text-[#111111] font-bold block text-[11px]">Verification</span>
            <span className="text-[#737373] text-[10px]">Public · Non-Commercial</span>
          </div>
        </div>
      </div>
    </div>
  );
}
