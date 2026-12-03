import { verifyCertificate } from "@/lib/certificates/service";
import { CheckCircle2, XCircle, AlertTriangle, Download } from "lucide-react";
import Link from "next/link";

export default async function VerifyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await verifyCertificate(id);

  return (
    <div className="space-y-10 py-4 sm:py-8 max-w-2xl mx-auto">
      <div className="text-center space-y-2">
        <span className="eyebrow">Credential Registry</span>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111111]">
          Certificate Verification
        </h1>
        <p className="text-xs sm:text-sm text-[#737373]">
          Public verification portal for credentials issued by the Developer Student Community at SVCE.
        </p>
      </div>

      {/* Verification Card */}
      <div className="editorial-card p-6 sm:p-10 space-y-6">
        {result.status === "valid" && (
          <div className="space-y-6">
            {/* Status Banner */}
            <div className="border border-[#111111] bg-[#111111] text-white p-5 flex items-center gap-4 rounded-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#111111] shrink-0">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <div className="font-mono text-xs uppercase tracking-wider text-[#A3A3A3] font-bold">
                  Authentic & Verified
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  Valid Certificate of {result.category}
                </div>
              </div>
            </div>

            {/* Details Table */}
            <div className="space-y-3.5 pt-2">
              <div className="border-b border-[#E5E5E5] pb-3 flex justify-between items-center text-xs">
                <span className="text-[#737373] uppercase font-mono text-[10px]">Certificate ID</span>
                <span className="font-mono text-[#111111] font-bold">{result.certificateNumber}</span>
              </div>

              <div className="border-b border-[#E5E5E5] pb-3 flex justify-between items-center text-xs">
                <span className="text-[#737373] uppercase font-mono text-[10px]">Conferred Upon</span>
                <span className="text-[#111111] font-bold text-sm">{result.recipientName}</span>
              </div>

              <div className="border-b border-[#E5E5E5] pb-3 flex justify-between items-center text-xs">
                <span className="text-[#737373] uppercase font-mono text-[10px]">Event</span>
                <span className="text-[#111111] font-semibold">{result.eventName}</span>
              </div>

              <div className="border-b border-[#E5E5E5] pb-3 flex justify-between items-center text-xs">
                <span className="text-[#737373] uppercase font-mono text-[10px]">Classification</span>
                <span className="text-[#111111]">{result.category}</span>
              </div>

              <div className="border-b border-[#E5E5E5] pb-3 flex justify-between items-center text-xs">
                <span className="text-[#737373] uppercase font-mono text-[10px]">Date of Conformance</span>
                <span className="text-[#111111] font-mono">{result.issueDate}</span>
              </div>

              <div className="border-b border-[#E5E5E5] pb-3 flex justify-between items-center text-xs">
                <span className="text-[#737373] uppercase font-mono text-[10px]">Issuing Authority</span>
                <span className="text-[#111111]">Developer Student Community · SVCE</span>
              </div>
            </div>

            {/* Download Button */}
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <a
                href={`/api/certificates/${result.certificateNumber}/download`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#111111] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] transition-colors rounded-sm shadow-sm"
              >
                <Download className="h-4 w-4" />
                <span>Download Official PDF Certificate</span>
              </a>

              <span className="text-[11px] font-mono text-[#737373]">
                SHA-256 Tamper Protected
              </span>
            </div>
          </div>
        )}

        {result.status === "revoked" && (
          <div className="space-y-6">
            <div className="border-2 border-[#111111] bg-[#FAFAFA] p-5 flex items-center gap-4 rounded-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-white shrink-0">
                <XCircle className="h-5 w-5" />
              </div>
              <div>
                <div className="font-mono text-xs uppercase tracking-wider text-[#111111] font-bold">
                  Revoked Credential
                </div>
                <div className="text-sm font-semibold text-[#737373] mt-0.5">
                  This certificate has been officially revoked and is void.
                </div>
              </div>
            </div>

            <div className="space-y-3 text-xs text-[#111111]">
              <div>
                <span className="text-[#737373] block uppercase font-mono text-[10px]">Certificate ID</span>
                <span className="font-mono font-bold">{result.certificateNumber}</span>
              </div>
              <div>
                <span className="text-[#737373] block uppercase font-mono text-[10px]">Originally Issued To</span>
                <span className="font-semibold">{result.recipientName}</span>
              </div>
              <div>
                <span className="text-[#737373] block uppercase font-mono text-[10px]">Revocation Reason</span>
                <span className="text-[#111111] font-mono italic">{result.revocationReason || "Revoked by issuing authority"}</span>
              </div>
            </div>
          </div>
        )}

        {result.status === "not_found" && (
          <div className="space-y-4 text-center py-6">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#FAFAFA] text-[#111111] border border-[#E5E5E5]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold text-[#111111]">Certificate Record Not Found</h2>
            <p className="text-xs text-[#737373] max-w-sm mx-auto leading-relaxed">
              No registered credential exists with the identifier <span className="font-mono font-bold text-[#111111]">{id}</span>. Please verify the code printed on your document.
            </p>
            <div className="pt-2">
              <Link
                href="/lookup"
                className="inline-flex items-center gap-2 border border-[#111111] bg-white px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#111111] hover:bg-[#111111] hover:text-white transition-colors rounded-sm"
              >
                <span>Try Participant Lookup</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
