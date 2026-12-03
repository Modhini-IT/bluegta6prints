import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getDb } from "@/lib/db";
import RegistrationEntry from "@/components/RegistrationEntry";
import CompetitionBriefing from "@/components/CompetitionBriefing";
import CompetitionTracks from "@/components/CompetitionTracks";

export const revalidate = 60;

export default async function HomePage() {
  const db = getDb();

  const pastRes = await db.execute({
    sql: "SELECT * FROM events WHERE is_published = 1 AND status = 'completed' ORDER BY created_at DESC LIMIT 3",
    args: [],
  });
  const pastEvents = pastRes.rows;

  return (
    <div className="vc-home space-y-24 py-4 sm:py-8">
      <RegistrationEntry />

      <CompetitionBriefing />

      <CompetitionTracks />

      <section id="problem-statements" aria-label="Problem Statements" className="editorial-panel p-6 sm:p-10 space-y-4">
        <span className="eyebrow">Industry Challenges</span>
        <h2 className="text-3xl font-bold text-[#111111]">Problem Statements</h2>
        <p className="text-sm text-[#737373]">Explore the published challenges for BLUEPRINTS’27.</p>
        <a href="/problem-statements" className="inline-flex items-center gap-2 text-sm font-semibold text-[#111111]">
          Explore Missions <ArrowUpRight className="h-4 w-4" />
        </a>
      </section>
      {/* 4. Past Events Archive Ledger */}
      
        <section id="previous-events" aria-label="Previous Events" className="space-y-6">
          <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
            <div>
              <span className="eyebrow">Historical Record</span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#111111] tracking-tight mt-1">
                Previous Events
              </h2>
            </div>
            <Link
              href="/events#past"
              className="text-xs font-mono font-semibold text-[#111111] hover:underline flex items-center gap-1"
            >
              <span>Full Archive</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {pastEvents.length === 0 && <p className="text-sm text-[#737373]">No previous events are currently published.</p>}
          <div id="past-events" className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
            {pastEvents.map((evt) => (
              <div
                key={String(evt.id)}
                className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAFAFA] transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[11px] font-mono text-[#737373]">
                    <span>{String(evt.academic_year)}</span>
                    <span>•</span>
                    <span className="uppercase">{String(evt.category)}</span>
                    <span>•</span>
                    <span>#{String(evt.number)}</span>
                  </div>
                  <h3 className="text-base font-bold text-[#111111]">{String(evt.title)}</h3>
                  <p className="text-xs text-[#737373] max-w-xl line-clamp-1">{String(evt.description)}</p>
                </div>

                <div className="flex items-center gap-4 text-xs shrink-0">
                  <span className="font-mono text-[#737373]">{String(evt.event_date)}</span>
                  <Link
                    href={`/events/${evt.slug}`}
                    className="border border-[#E5E5E5] bg-white px-3 py-1.5 font-mono text-[11px] font-semibold text-[#111111] hover:border-[#111111] transition-colors rounded-sm inline-flex items-center gap-1"
                  >
                    <span>View Record</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      <section id="faqs" aria-label="FAQs" className="space-y-6">
        <span className="eyebrow">Before You Register</span>
        <h2 className="text-3xl font-bold text-[#111111]">FAQs</h2>
        <details className="editorial-panel p-6">
          <summary className="cursor-pointer font-semibold">How do I register?</summary>
          <p className="mt-3 text-sm text-[#737373]">Open the <Link href="/events/blueprints-27" className="underline">BLUEPRINTS’27 event page</Link> to view event details and register.</p>
        </details>
        <details className="editorial-panel p-6">
          <summary className="cursor-pointer font-semibold">Where can I find my registration?</summary>
          <p className="mt-3 text-sm text-[#737373]">Use the existing <Link href="/lookup" className="underline">registration lookup</Link> to find your record.</p>
        </details>
        <details className="editorial-panel p-6">
          <summary className="cursor-pointer font-semibold">Where are the competition challenges?</summary>
          <p className="mt-3 text-sm text-[#737373]">Visit <a href="/problem-statements" className="underline">Problem Statements</a> to explore the published challenges.</p>
        </details>
      </section>

      <section id="contact-admin" aria-label="Contact Admin" className="editorial-panel p-6 sm:p-10 space-y-4">
        <span className="eyebrow">Organizing Committee</span>
        <h2 className="text-3xl font-bold text-[#111111]">Contact Admin</h2>
        <p className="text-sm text-[#737373]">Reach the BLUEPRINTS’27 organizing team for event and registration enquiries.</p>
        <a href="mailto:blueprints@svce.ac.in" className="block text-sm font-semibold text-[#111111]">blueprints@svce.ac.in</a>
        <Link href="/contact" className="inline-flex items-center gap-2 text-sm font-semibold text-[#111111]">
          All Contact Details <ArrowUpRight className="h-4 w-4" />
        </Link>
      </section>
    </div>
  );
}
