import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="vc-footer w-full border-t border-[#E5E5E5] bg-[#FAFAFA] px-4 py-12 sm:px-6 lg:px-8 mt-24">
      <div className="mx-auto max-w-6xl flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div className="flex flex-col items-start text-left max-w-md">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#111111] uppercase tracking-wider">
              DSC · SVCE
            </span>
            <span className="text-[#E5E5E5]">/</span>
            <span className="text-xs text-[#737373]">Developer Student Community</span>
          </div>

          <p className="mt-2 text-xs text-[#737373] leading-relaxed">
            Sri Venkateswara College of Engineering (Autonomous), Pennalur, Sriperumbudur, Tamil Nadu 602117.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#737373]">
            <span className="font-mono text-[#111111]">Blueprints 2027</span>
            <span>•</span>
            <span>Department of Computer Science & Engineering</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#737373]">
          <Link href="/" className="hover:text-[#111111] transition-colors">
            Overview
          </Link>
          <Link href="/events" className="hover:text-[#111111] transition-colors">
            Events
          </Link>
          <Link href="/events#past" className="hover:text-[#111111] transition-colors">
            Past Events
          </Link>
          <Link href="/#about" className="hover:text-[#111111] transition-colors">
            About DSC
          </Link>
          <Link href="/lookup" className="hover:text-[#111111] transition-colors">
            Registration Lookup
          </Link>
          <Link href="/contact" className="hover:text-[#111111] transition-colors">
            Contact
          </Link>
          <Link href="/privacy" className="hover:text-[#111111] transition-colors">
            Privacy Policy
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-6xl mt-8 pt-6 border-t border-[#E5E5E5] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#737373]">
        <p>© 2026–2027 Developer Student Community at SVCE. All rights reserved.</p>
        <p className="font-mono">Engineered with Next.js & TypeScript</p>
      </div>
    </footer>
  );
}
