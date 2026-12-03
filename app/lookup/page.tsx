"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Search, AlertCircle, Loader2, Award, ArrowUpRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";

interface LookupRegistration {
  id: string;
  fullName: string;
  email: string;
  college: string;
  department: string;
  yearOfStudy: string;
  checkInCode: string;
  status: string;
  event?: {
    id: string;
    title: string;
    event_date?: string;
    venue?: string;
  };
  certificate?: {
    number: string;
    status: string;
    issueDate: string;
  };
}

function LookupContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id") || "";
  const initialEmail = searchParams.get("email") || "";

  const [registrationId, setRegistrationId] = useState(initialId);
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LookupRegistration | null>(null);

  const fetchLookup = async (idToQuery: string, emailToQuery: string) => {
    if (!idToQuery || !emailToQuery) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch(
        `/api/lookup?id=${encodeURIComponent(idToQuery)}&email=${encodeURIComponent(emailToQuery)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error || "No registration found matching the provided Registration ID and Email."
        );
      } else {
        setResult(data.registration);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to search registration records.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId && initialEmail) {
      fetchLookup(initialId, initialEmail);
    }
  }, [initialId, initialEmail]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLookup(registrationId, email);
  };

  return (
    <div className="space-y-10 py-4 sm:py-8 max-w-2xl mx-auto">
      <div className="space-y-2 text-center">
        <span className="eyebrow">Participant Service</span>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111111]">
          Registration & Pass Lookup
        </h1>
        <p className="text-xs sm:text-sm text-[#737373]">
          Retrieve your verified event registration details, QR check-in code, and issued certificates.
        </p>
      </div>

      {/* Search Form */}
      <div className="editorial-card p-6 sm:p-8 space-y-4">
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
              Registration ID
            </label>
            <input
              type="text"
              required
              placeholder="e.g. BP27-7K9M-2X4Q"
              value={registrationId}
              onChange={(e) => setRegistrationId(e.target.value)}
              className="w-full h-10 px-3 text-xs font-mono text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111]">
              Registered Email Address
            </label>
            <input
              type="email"
              required
              placeholder="e.g. name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-10 px-3 text-xs text-[#111111] bg-white border border-[#E5E5E5] rounded-sm outline-none focus:border-[#111111]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-[#111111] py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] disabled:opacity-50 transition-colors rounded-sm"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Search className="h-3.5 w-3.5" />
                <span>Search Registration Record</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Error Feedback */}
      {error && (
        <div className="border border-[#111111] bg-[#FAFAFA] p-4 text-xs text-[#111111] flex items-start gap-2.5 rounded-sm">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#111111] mt-0.5" />
          <div className="leading-relaxed">{error}</div>
        </div>
      )}

      {/* Search Result Pass */}
      {result && (
        <div className="editorial-panel p-6 sm:p-8 space-y-6 border border-[#E5E5E5]">
          <div className="flex items-start justify-between border-b border-[#E5E5E5] pb-4">
            <div>
              <span className="font-mono text-[11px] text-[#737373] uppercase tracking-wider">
                Official Event Pass
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-[#111111] mt-0.5">
                {result.event?.title}
              </h2>
            </div>
            <span
              className={`tag-badge flex items-center gap-1 ${
                result.status === "attended"
                  ? "border-[#111111] bg-[#111111] text-white"
                  : "border-[#E5E5E5] bg-white text-[#111111]"
              }`}
            >
              {result.status === "attended" ? (
                <>
                  <CheckCircle2 className="h-3 w-3 text-white" />
                  <span>Attended</span>
                </>
              ) : (
                <span>Registered</span>
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-[#737373] block uppercase tracking-wider font-mono text-[10px]">
                Participant
              </span>
              <span className="text-sm font-bold text-[#111111] block mt-0.5">{result.fullName}</span>
              <span className="text-[#737373]">{result.college}</span>
            </div>

            <div>
              <span className="text-[#737373] block uppercase tracking-wider font-mono text-[10px]">
                Academic Details
              </span>
              <span className="text-[#111111] font-semibold block mt-0.5">{result.department}</span>
              <span className="text-[#737373]">{result.yearOfStudy}</span>
            </div>
          </div>

          {/* Fast Check-in Box */}
          <div className="border border-[#E5E5E5] bg-white p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-[#737373] uppercase tracking-wider">
                Fast Check-in Code
              </span>
              <div className="font-mono text-2xl font-bold text-[#111111]">{result.checkInCode}</div>
              <p className="text-[11px] text-[#737373]">
                Show this code or your Registration ID at the event reception desk.
              </p>
            </div>
            <div className="font-mono text-xs text-[#111111] border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-1.5 rounded-sm">
              ID: {result.id}
            </div>
          </div>

          {/* Certificate section if issued */}
          {result.certificate && (
            <div className="border border-[#111111] bg-white p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center border border-[#111111] bg-[#111111] text-white rounded-full shrink-0">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#111111]">Official Certificate Issued</div>
                  <div className="font-mono text-[11px] text-[#737373]">
                    {result.certificate.number}
                  </div>
                </div>
              </div>
              <Link
                href={`/verify/${result.certificate.number}`}
                className="inline-flex items-center gap-1.5 bg-[#111111] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] transition-colors rounded-sm"
              >
                <span>View & Download</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function LookupPage() {
  return (
    <Suspense
      fallback={
        <div className="text-center py-12 text-[#737373] text-xs font-mono">
          Loading lookup engine...
        </div>
      }
    >
      <LookupContent />
    </Suspense>
  );
}
