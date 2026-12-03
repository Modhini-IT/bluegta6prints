import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { Calendar, MapPin, Users, Award, ShieldCheck, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import EventRegistrationForm from "@/components/EventRegistrationForm";

export const revalidate = 60;

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = getDb();

  const eventRes = await db.execute({
    sql: `SELECT e.*, 
            (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status != 'cancelled') as registration_count
          FROM events e
          WHERE (e.slug = ? OR e.id = ?) AND e.is_published = 1`,
    args: [slug, slug],
  });

  if (eventRes.rows.length === 0) {
    notFound();
  }

  const evt = eventRes.rows[0];

  const fieldsRes = await db.execute({
    sql: "SELECT * FROM event_form_fields WHERE event_id = ? ORDER BY display_order ASC",
    args: [String(evt.id)],
  });

  const formFields = fieldsRes.rows.map((f) => ({
    id: String(f.id),
    key: String(f.field_key),
    label: String(f.label),
    type: String(f.field_type),
    required: Number(f.required) === 1,
    placeholder: f.placeholder ? String(f.placeholder) : undefined,
    options: f.options_json ? JSON.parse(String(f.options_json)) : undefined,
  }));

  const isOpen = evt.status === "coming" || evt.status === "ongoing";

  const deadlineFormatted = evt.registration_end
    ? new Date(String(evt.registration_end)).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Open until capacity";

  return (
    <div className="space-y-12 py-4 sm:py-8">
      {/* 1. Event Identity */}
      <div className="space-y-4 border-b border-[#E5E5E5] pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">{String(evt.academic_year)} Tenure</span>
          <span className="text-[#E5E5E5]">•</span>
          <span className="tag-badge">{String(evt.category)}</span>
          <span className="text-[#E5E5E5]">•</span>
          <span className="tag-badge">Sprint #{String(evt.number)}</span>
          {isOpen ? (
            <span className="tag-badge border-[#111111] bg-[#111111] text-white">
              <span className="live-dot bg-white" /> Registration Open
            </span>
          ) : (
            <span className="tag-badge text-[#737373]">
              Registration Closed
            </span>
          )}
        </div>

        <h1 className="text-3xl sm:text-5xl font-bold text-[#111111] tracking-tight">
          {String(evt.title)}
        </h1>

        {/* 2. Description */}
        <p className="text-sm sm:text-base text-[#737373] max-w-3xl leading-relaxed">
          {String(evt.description)}
        </p>
      </div>

      {/* Main Grid: Details Left, Registration Right */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
        {/* Left column (Event information, syllabus, metadata) */}
        <div className="space-y-10 lg:col-span-7">
          {/* 3. Schedule, Venue, Deadline & Metadata Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="editorial-card p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-mono text-[#737373]">
                <Calendar className="h-3.5 w-3.5 text-[#111111]" />
                <span>Date & Schedule</span>
              </div>
              <div className="text-sm font-bold text-[#111111]">{String(evt.event_date)}</div>
            </div>

            <div className="editorial-card p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-mono text-[#737373]">
                <MapPin className="h-3.5 w-3.5 text-[#111111]" />
                <span>Venue & Location</span>
              </div>
              <div className="text-sm font-bold text-[#111111]">{String(evt.venue)}</div>
            </div>

            <div className="editorial-card p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-mono text-[#737373]">
                <Clock className="h-3.5 w-3.5 text-[#111111]" />
                <span>Registration Deadline</span>
              </div>
              <div className="text-sm font-bold text-[#111111]">{deadlineFormatted}</div>
            </div>

            <div className="editorial-card p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-mono text-[#737373]">
                <Users className="h-3.5 w-3.5 text-[#111111]" />
                <span>Capacity Allocation</span>
              </div>
              <div className="text-sm font-bold text-[#111111]">
                {evt.capacity ? `${evt.capacity} registered seats` : "Open registration"}
              </div>
            </div>
          </div>

          {/* 4. Detailed Narrative & Roadmap */}
          <div className="editorial-panel p-6 sm:p-8 space-y-4">
            <h2 className="text-lg font-bold text-[#111111]">Event Architecture & Roadmap</h2>
            <div className="text-xs sm:text-sm text-[#737373] leading-relaxed whitespace-pre-line">
              {String(evt.detailed_description)}
            </div>
          </div>

          {/* 5. Rules & Relevant Information */}
          <div className="editorial-card p-6 sm:p-8 space-y-4">
            <h2 className="text-base font-bold text-[#111111]">Guidelines & Participation Protocol</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[#737373]">
              <div className="space-y-1">
                <span className="font-mono text-[#111111] font-semibold block text-[11px] uppercase">
                  1. Identification
                </span>
                <p className="leading-relaxed">
                  Participants must present a valid college ID card along with their digital Check-in Code at the registration desk.
                </p>
              </div>

              <div className="space-y-1">
                <span className="font-mono text-[#111111] font-semibold block text-[11px] uppercase">
                  2. Code Integrity
                </span>
                <p className="leading-relaxed">
                  All submitted software prototypes must be built during the sprint tenure. Open-source libraries are permitted with proper attribution.
                </p>
              </div>

              <div className="space-y-1">
                <span className="font-mono text-[#111111] font-semibold block text-[11px] uppercase">
                  3. Hardware & Network
                </span>
                <p className="leading-relaxed">
                  High-speed campus Wi-Fi and power strips are provided at every work cluster. Bring personal laptops and chargers.
                </p>
              </div>

              <div className="space-y-1">
                <span className="font-mono text-[#111111] font-semibold block text-[11px] uppercase">
                  4. Certification Criteria
                </span>
                <p className="leading-relaxed">
                  Official certificates are conferred exclusively upon verified on-site check-in and completion of technical evaluations.
                </p>
              </div>
            </div>
          </div>

          {/* Cryptographic Verification Guarantee */}
          <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-5 space-y-2">
            <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#111111]">
              <ShieldCheck className="h-4 w-4" />
              <span>Cryptographic Verification Guarantee</span>
            </div>
            <p className="text-xs text-[#737373] leading-relaxed">
              Upon confirmed attendance and active sprint evaluation, participants receive an official Certificate of Participation conferred by the Department of Computer Science & Engineering, SVCE. Each certificate features a tamper-proof SHA-256 verification hash and live QR code.
            </p>
          </div>
        </div>

        {/* 6 & 7. Registration Form Sidebar */}
        <div className="lg:col-span-5 sticky top-20">
          <EventRegistrationForm
            eventId={String(evt.id)}
            eventTitle={String(evt.title)}
            capacity={evt.capacity ? Number(evt.capacity) : null}
            registrationCount={Number(evt.registration_count || 0)}
            formFields={formFields}
            isOpen={isOpen}
          />
        </div>
      </div>
    </div>
  );
}
