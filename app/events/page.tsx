import Link from "next/link";
import { ArrowUpRight, Calendar, MapPin, Users } from "lucide-react";
import { getDb } from "@/lib/db";

export const revalidate = 60;

export default async function EventsPage() {
  const db = getDb();
  const res = await db.execute({
    sql: `SELECT e.*, 
            (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status != 'cancelled') as registration_count
          FROM events e
          WHERE e.is_published = 1 AND e.status != 'archived'
          ORDER BY e.created_at ASC`,
    args: [],
  });

  const events = res.rows;
  const upcoming = events.filter((e) => e.status === "coming" || e.status === "ongoing");
  const completed = events.filter((e) => e.status === "completed");

  const [featuredUpcoming, ...remainingUpcoming] = upcoming;

  return (
    <div className="space-y-16 py-4 sm:py-8">
      {/* Page Header */}
      <div className="space-y-4 border-b border-[#E5E5E5] pb-8">
        <span className="eyebrow">Academic Ledger</span>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#111111]">
          Events & Technical Sprints
        </h1>
        <p className="text-sm sm:text-base text-[#737373] max-w-2xl leading-relaxed">
          The curated portfolio of hackathons, algorithmic bootcamps, and developer workshops organised by the Developer Student Community at Sri Venkateswara College of Engineering.
        </p>
      </div>

      {/* Upcoming Events Section */}
      <div className="space-y-8">
        <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
          <div className="flex items-center gap-2">
            <span className="live-dot" />
            <h2 className="font-mono text-xs uppercase tracking-wider text-[#111111] font-bold">
              Upcoming Sprints ({upcoming.length})
            </h2>
          </div>
        </div>

        {upcoming.length === 0 ? (
          <div className="editorial-panel p-12 text-center text-xs font-mono text-[#737373]">
            No upcoming events at this time. Check back soon.
          </div>
        ) : (
          <div className="space-y-8">
            {/* Featured Event: Full Width Editorial Card */}
            {featuredUpcoming && (
              <div className="editorial-card p-6 sm:p-10 space-y-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div className="space-y-3 max-w-2xl">
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className="tag-badge">Featured SPRINT</span>
                      <span className="tag-badge">{String(featuredUpcoming.category)}</span>
                      <span className="text-[#737373] font-bold">#{String(featuredUpcoming.number)}</span>
                    </div>

                    <h3 className="text-2xl sm:text-3xl font-bold text-[#111111]">
                      {String(featuredUpcoming.title)}
                    </h3>

                    <p className="text-xs sm:text-sm text-[#737373] leading-relaxed">
                      {String(featuredUpcoming.description)}
                    </p>
                  </div>

                  <div className="space-y-4 lg:text-right shrink-0">
                    <div className="space-y-1.5 text-xs text-[#737373]">
                      <div className="font-mono text-[#111111] font-semibold flex items-center lg:justify-end gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>{String(featuredUpcoming.event_date)}</span>
                      </div>
                      <div className="flex items-center lg:justify-end gap-1.5">
                        <MapPin className="h-3.5 w-3.5" />
                        <span>{String(featuredUpcoming.venue)}</span>
                      </div>
                      <div className="font-mono text-[11px] text-[#737373]">
                        {featuredUpcoming.capacity ? `${featuredUpcoming.capacity} Seats Available` : "Open Capacity"}
                      </div>
                    </div>

                    <div>
                      <Link
                        href={`/events/${featuredUpcoming.slug}`}
                        className="inline-flex items-center gap-2 bg-[#111111] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#262626] transition-colors rounded-sm shadow-sm"
                      >
                        <span>View Details & Register</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Remaining Upcoming Events: 2-Column Grid */}
            {remainingUpcoming.length > 0 && (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {remainingUpcoming.map((evt) => (
                  <div
                    key={String(evt.id)}
                    className="editorial-card p-6 sm:p-8 flex flex-col justify-between space-y-6 group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="tag-badge">{String(evt.category)}</span>
                        <span className="text-[#737373] font-bold">#{String(evt.number)}</span>
                      </div>

                      <h3 className="text-xl font-bold text-[#111111] group-hover:underline">
                        {String(evt.title)}
                      </h3>

                      <p className="text-xs text-[#737373] leading-relaxed line-clamp-3">
                        {String(evt.description)}
                      </p>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-[#E5E5E5] text-xs text-[#737373]">
                      <div className="flex items-center gap-2 font-mono">
                        <Calendar className="h-3.5 w-3.5 text-[#111111]" />
                        <span>{String(evt.event_date)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-[#111111]" />
                        <span>{String(evt.venue)}</span>
                      </div>
                    </div>

                    <div className="pt-2">
                      <Link
                        href={`/events/${evt.slug}`}
                        className="w-full inline-flex items-center justify-center gap-2 border border-[#111111] bg-white py-2.5 text-xs font-semibold uppercase tracking-wider text-[#111111] hover:bg-[#111111] hover:text-white transition-colors rounded-sm"
                      >
                        <span>View Details & Register</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Completed Events Archive */}
      {completed.length > 0 && (
        <div id="past" className="space-y-6 pt-6 scroll-mt-20">
          <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-[#737373] font-bold">
              Completed Archives ({completed.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {completed.map((evt) => (
              <div
                key={String(evt.id)}
                className="editorial-panel p-5 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#737373]">
                    <span>{String(evt.academic_year)}</span>
                    <span>#{String(evt.number)}</span>
                  </div>
                  <h3 className="text-base font-bold text-[#111111] mt-1.5">{String(evt.title)}</h3>
                  <p className="text-xs text-[#737373] mt-1 line-clamp-2">
                    {String(evt.description)}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E5E5E5] flex items-center justify-between text-[11px] text-[#737373] font-mono">
                  <span>{String(evt.event_date)}</span>
                  <Link
                    href={`/events/${evt.slug}`}
                    className="text-[#111111] font-semibold hover:underline flex items-center gap-0.5"
                  >
                    <span>Archive</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
