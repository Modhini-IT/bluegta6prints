"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowUpRight } from "lucide-react";

/**
 * Global responsive navigation header for the DSC Event Portfolio Platform.
 * Manages sticky top navigation, active route highlights, and accessible mobile drawer states.
 */
export default function SiteHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: "/events", label: "Events" },
    { href: "/events#past", label: "Past Events" },
    { href: "/problem-statements", label: "Problem Statements" },
    { href: "/#about", label: "About" },
    { href: "/lookup", label: "Lookup" },
    { href: "/verify", label: "Verify" },
    { href: "/contact", label: "Contact" },
    { href: "/admin", label: "Admin" },
  ];

  // Close mobile drawer on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header className="vc-header sticky top-0 z-50 w-full border-b border-[#E5E5E5] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-3 sm:px-6 lg:px-8">
        {/* Brand / Identity */}
        <Link href="/" className="flex items-center gap-2 group shrink-0">
          <div className="flex h-7 w-7 items-center justify-center border border-[#111111] bg-[#111111] text-white text-[11px] font-mono font-bold transition-transform group-hover:scale-95">
            &gt;_
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-xs font-bold tracking-wider text-[#111111] uppercase">
              DSC SVCE
            </span>
            <span className="text-[10px] text-[#737373] tracking-tight leading-none hidden sm:inline">
              Developer Student Community
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-2.5 lg:gap-5" aria-label="Main Navigation">
          {navLinks.map((link) => {
            const isActive =
              link.href === "/"
                ? pathname === "/"
                : link.href.startsWith("/#")
                ? pathname === "/"
                : link.href.includes("#")
                ? pathname === link.href.split("#")[0]
                : pathname === link.href || pathname?.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-[11px] lg:text-xs font-medium transition-colors hover:text-[#111111] ${
                  isActive && !link.href.includes("#")
                    ? "text-[#111111] font-semibold underline decoration-2 underline-offset-8"
                    : "text-[#737373]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Action Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden lg:inline-flex items-center gap-1.5 border border-[#E5E5E5] bg-[#FAFAFA] px-2.5 py-1 font-mono text-[11px] text-[#737373]">
            <span className="live-dot" />
            <span>Blueprints’27</span>
          </div>

          <Link
            href="/events/blueprints-27"
            className="hidden sm:inline-flex items-center gap-1 bg-[#111111] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#262626] transition-colors rounded-sm"
          >
            <span>Register</span>
            <ArrowUpRight className="h-3 w-3" />
          </Link>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-[#111111] hover:bg-[#F5F5F5] rounded-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div id="mobile-nav" className="md:hidden border-b border-[#E5E5E5] bg-white px-4 py-4 space-y-2">
          {navLinks.map((link) => {
            const isActive =
              link.href === "/"
                ? pathname === "/"
                : pathname === link.href || pathname?.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3 py-2 text-xs font-medium rounded-sm transition-colors ${
                  isActive && !link.href.includes("#")
                    ? "bg-[#F5F5F5] text-[#111111] font-semibold"
                    : "text-[#737373] hover:bg-[#FAFAFA] hover:text-[#111111]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          <div className="pt-2 border-t border-[#E5E5E5]">
            <Link
              href="/events/blueprints-27"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between w-full bg-[#111111] px-3.5 py-2.5 text-xs font-semibold text-white uppercase tracking-wider rounded-sm"
            >
              <span>Register for Blueprints’27</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
