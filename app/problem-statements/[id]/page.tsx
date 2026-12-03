import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Download, Radar } from "lucide-react";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { rowToProblemStatement, rowToProblemStatementAttachment } from "@/lib/problem-statements";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

const briefingSections = [
  ["Background", "background"],
  ["Objectives", "objectives"],
  ["Requirements", "requirements"],
  ["Constraints", "constraints"],
  ["Expected deliverables", "deliverables"],
] as const;

export default async function ProblemStatementBriefingPage({ params }: PageProps) {
  const { id } = await params;
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM problem_statements WHERE id = ? AND status = 'published'",
    args: [id],
  });
  if (!result.rows.length) notFound();
  const statement = rowToProblemStatement(result.rows[0] as Record<string, unknown>);
  const attachmentsResult = await db.execute({
    sql: `SELECT id, problem_statement_id, file_name, mime_type, file_size, display_order
          FROM problem_statement_attachments WHERE problem_statement_id = ?
          ORDER BY display_order ASC, created_at ASC`,
    args: [id],
  });
  const attachments = attachmentsResult.rows.map((row) => rowToProblemStatementAttachment(row as Record<string, unknown>));

  return (
    <div className="mission-database mission-briefing-page">
      <article className="mission-briefing-content mx-auto max-w-5xl space-y-8">
      <Link href="/problem-statements" className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#a25a86] hover:text-[#e46b9d]">
        <ArrowLeft className="h-3.5 w-3.5" /> Mission database
      </Link>

      <header className="mission-briefing-hero relative overflow-hidden border border-white/15 px-6 py-10 text-white sm:px-10 sm:py-14">
        <div className="mission-database-grid" aria-hidden="true" />
        <div className="relative z-10 max-w-3xl">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[#ffb28e]">
            <span className="inline-flex items-center gap-2"><Radar className="h-4 w-4" /> Mission {statement.missionNumber}</span>
            <span className="mission-track px-2.5 py-1">{statement.track}</span>
          </div>
          <h1 className="mt-5 text-3xl font-black leading-tight tracking-[-0.035em] sm:text-5xl">{statement.title}</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">{statement.shortDescription}</p>
        </div>
      </header>

      <section className="mission-briefing-copy border border-[#e4d4e2] bg-white p-6 sm:p-9">
        <div className="mb-5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#a25a86]">
          <span className="h-px w-6 bg-[#f078aa]" /> Official problem statement
        </div>
        <div className="whitespace-pre-wrap break-words text-sm leading-7 text-[#291d31] sm:text-base sm:leading-8">{statement.problemStatement}</div>
      </section>

      {(briefingSections.some(([, key]) => Boolean(statement[key])) || attachments.length > 0) && (
        <div className="grid gap-5 lg:grid-cols-2">
          {briefingSections.map(([label, key]) => statement[key] ? (
            <section key={key} className="mission-briefing-section border border-[#e4d4e2] bg-white p-5 sm:p-7">
              <h2 className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#ad5d86]">{label}</h2>
              <div className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-[#382a3f]">{statement[key]}</div>
            </section>
          ) : null)}

          {attachments.length > 0 && (
            <section className="mission-briefing-section border border-[#e4d4e2] bg-white p-5 sm:p-7">
              <h2 className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#ad5d86]">Reference documents</h2>
              <ul className="mt-4 space-y-3">
                {attachments.map((attachment) => (
                  <li key={attachment.id}>
                    <a href={attachment.url} className="inline-flex max-w-full items-center gap-2 text-sm font-semibold text-[#2a1835] hover:text-[#c44f86]">
                      <Download className="h-4 w-4 shrink-0" />
                      <span className="truncate">{attachment.fileName}</span>
                      <span className="shrink-0 font-mono text-[10px] text-[#847487]">{(attachment.fileSize / 1024).toFixed(0)} KB</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      </article>
    </div>
  );
}
