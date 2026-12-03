import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { generateCertificatePdf } from "@/lib/certificates/generator";
import { checkRateLimitAsync, getClientIp } from "@/lib/security/rate-limit";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ip = getClientIp(req);
  const rateCheck = await checkRateLimitAsync(`download_${ip}`, 30, 60 * 1000);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Download rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }

  const { id } = await params;
  const db = getDb();

  const certRes = await db.execute({
    sql: `SELECT c.certificate_number, c.recipient_name, c.category, c.issue_date, c.status, c.revocation_reason,
                 e.title as event_title
          FROM certificates c
          JOIN events e ON c.event_id = e.id
          WHERE c.id = ? OR c.certificate_number = ?`,
    args: [id, id],
  });

  if (certRes.rows.length === 0) {
    return NextResponse.json({ error: "Certificate not found" }, { status: 404 });
  }

  const row = certRes.rows[0];

  if (row.status === "revoked") {
    return NextResponse.json(
      {
        error: "This certificate has been revoked and is no longer valid.",
        revocationReason: row.revocation_reason,
      },
      { status: 410 }
    );
  }

  const appBaseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  const verificationUrl = `${appBaseUrl}/verify/${row.certificate_number}`;

  const pdfBytes = await generateCertificatePdf({
    certificateNumber: String(row.certificate_number),
    recipientName: String(row.recipient_name),
    eventName: String(row.event_title),
    category: String(row.category),
    issueDate: String(row.issue_date),
    verificationUrl,
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="DSC-Certificate-${row.certificate_number}.pdf"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
