import Link from "next/link";
import { Mail, MapPin, ArrowLeft, ExternalLink } from "lucide-react";

export default function ContactPage() {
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
        <div className="eyebrow">Community Contacts & Venue</div>
        <h1 className="text-3xl sm:text-5xl font-bold text-[#111111] tracking-tight">
          Connect with DSC SVCE
        </h1>
        <p className="text-xs sm:text-sm text-[#737373]">
          Reach out to our organizing committee, faculty coordinators, or technical team.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Contact Information Card */}
        <div className="editorial-card p-6 sm:p-8 space-y-6">
          <h2 className="text-base font-bold text-[#111111] flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#111111]" />
            <span>Official Communications</span>
          </h2>

          <div className="space-y-4 text-xs">
            <div>
              <span className="text-[#737373] uppercase font-mono text-[10px] block">
                General Enquiries
              </span>
              <a
                href="mailto:dsc@svce.ac.in"
                className="font-mono text-sm font-bold text-[#111111] hover:underline"
              >
                dsc@svce.ac.in
              </a>
            </div>

            <div>
              <span className="text-[#737373] uppercase font-mono text-[10px] block">
                Blueprints 2027 Hackathon Desk
              </span>
              <a
                href="mailto:blueprints@svce.ac.in"
                className="font-mono text-sm font-bold text-[#111111] hover:underline"
              >
                blueprints@svce.ac.in
              </a>
            </div>

            <div>
              <span className="text-[#737373] uppercase font-mono text-[10px] block">
                Community Leadership
              </span>
              <span className="text-[#111111] font-semibold block mt-0.5">
                President · Developer Student Community
              </span>
              <span className="text-[#737373]">Sri Venkateswara College of Engineering</span>
            </div>

            <div>
              <span className="text-[#737373] uppercase font-mono text-[10px] block">
                Faculty Advisor
              </span>
              <span className="text-[#111111] font-semibold block mt-0.5">Dr. C. Jayakumar</span>
              <span className="text-[#737373]">Professor & Head, Department of CSE, SVCE</span>
            </div>
          </div>
        </div>

        {/* Venue & Location Card */}
        <div className="editorial-card p-6 sm:p-8 space-y-6">
          <h2 className="text-base font-bold text-[#111111] flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#111111]" />
            <span>Campus Location</span>
          </h2>

          <div className="space-y-4 text-xs">
            <div>
              <span className="text-[#737373] uppercase font-mono text-[10px] block">
                Institution
              </span>
              <div className="font-bold text-[#111111] text-sm mt-0.5">
                Sri Venkateswara College of Engineering (Autonomous)
              </div>
              <div className="text-[#737373] mt-1 leading-relaxed">
                Post Bag No. 1, Pennalur Village, Chennai - Bengaluru High Road, Sriperumbudur, Tamil Nadu 602117.
              </div>
            </div>

            <div className="pt-2">
              <a
                href="https://maps.google.com/?q=Sri+Venkateswara+College+of+Engineering+Pennalur"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 border border-[#111111] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#111111] hover:bg-[#111111] hover:text-white transition-colors rounded-sm"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
