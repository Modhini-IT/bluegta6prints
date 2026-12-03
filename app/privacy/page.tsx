import Link from "next/link";
import { Shield, Lock, Eye, Database, FileText, ArrowLeft } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="space-y-12 py-4 sm:py-8 max-w-3xl mx-auto">
      <div className="space-y-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-mono text-[#737373] hover:text-[#111111] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to DSC Event Portfolio</span>
        </Link>
        <div className="eyebrow">Data Governance & Security</div>
        <h1 className="text-3xl sm:text-5xl font-bold text-[#111111] tracking-tight">
          Privacy & Participant Data Protection
        </h1>
        <p className="text-xs sm:text-sm text-[#737373]">
          Last updated: October 2026 · Developer Student Community at SVCE
        </p>
      </div>

      <div className="editorial-card p-6 sm:p-10 space-y-8 text-xs sm:text-sm text-[#111111] leading-relaxed">
        <section className="space-y-3">
          <div className="flex items-center gap-2 font-bold text-base text-[#111111]">
            <Shield className="h-5 w-5 text-[#111111]" />
            <h2>1. Non-Commercial Mandate and Zero Data Selling</h2>
          </div>
          <p className="text-[#737373]">
            The Developer Student Community at Sri Venkateswara College of Engineering (Autonomous) operates this platform exclusively for educational hackathons, coding bootcamps, and technical workshops under a strict non-commercial community mandate. We do not sell, rent, monetize, or disclose student participant data to third-party commercial brokers or advertisers.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E5E5E5] pt-6">
          <div className="flex items-center gap-2 font-bold text-base text-[#111111]">
            <Database className="h-5 w-5 text-[#111111]" />
            <h2>2. Information We Collect</h2>
          </div>
          <p className="text-[#737373]">
            When registering for DSC events (such as Blueprints 2027), we collect only the minimal data strictly necessary for event coordination, team formation, attendance verification, and certificate generation:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-[#737373]">
            <li>
              <strong className="text-[#111111]">Participant Identity:</strong> Full Name, institutional email address, phone number (for logistical notifications).
            </li>
            <li>
              <strong className="text-[#111111]">Academic Affiliation:</strong> College or institution name, department, and academic year of study.
            </li>
            <li>
              <strong className="text-[#111111]">Technical Profiles:</strong> GitHub URL, team affiliations, and preferred problem statement tracks.
            </li>
            <li>
              <strong className="text-[#111111]">Security & Abuse Prevention:</strong> Cryptographic SHA-256 hashes of client IP addresses to prevent automated bot spam and brute-force submissions.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-[#E5E5E5] pt-6">
          <div className="flex items-center gap-2 font-bold text-base text-[#111111]">
            <Lock className="h-5 w-5 text-[#111111]" />
            <h2>3. Transactional Email Communications</h2>
          </div>
          <p className="text-[#737373]">
            Emails dispatched via our transactional outbox are strictly operational:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-[#737373]">
            <li>Instant confirmation containing non-guessable Registration IDs and QR Check-in Codes.</li>
            <li>Schedule updates, room venue announcements, and hackathon deadline alerts.</li>
            <li>Official certificate delivery with permanent cryptographic verification links.</li>
          </ul>
          <p className="text-[#737373]">We do not send unsolicited promotional campaigns or marketing newsletters.</p>
        </section>

        <section className="space-y-3 border-t border-[#E5E5E5] pt-6">
          <div className="flex items-center gap-2 font-bold text-base text-[#111111]">
            <Eye className="h-5 w-5 text-[#111111]" />
            <h2>4. Public Certificate Verification Transparency</h2>
          </div>
          <p className="text-[#737373]">
            To protect participants against unauthorized data enumeration, public verification pages reveal only the minimum information necessary to validate credential authenticity: recipient name, event title, category, issue date, and validity status. Sensitive student details (email, phone, student roll numbers) are never exposed on public verification endpoints.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E5E5E5] pt-6">
          <div className="flex items-center gap-2 font-bold text-base text-[#111111]">
            <FileText className="h-5 w-5 text-[#111111]" />
            <h2>5. Contact Data Privacy Officer</h2>
          </div>
          <p className="text-[#737373]">
            For data correction, cancellation of registrations, or inquiries regarding our data handling practices, contact our Lead Faculty Advisor or Community Lead at:
          </p>
          <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-4 font-mono text-xs text-[#111111] space-y-0.5">
            <div>Developer Student Community · SVCE</div>
            <div>Department of Computer Science & Engineering</div>
            <div>Sri Venkateswara College of Engineering (Autonomous)</div>
            <div>
              Email: <span className="font-bold underline">dsc@svce.ac.in</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
