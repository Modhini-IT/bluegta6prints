import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/auth/admin";
import { issueCertificate, batchIssueEventCertificates } from "@/lib/certificates/service";

export async function POST(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized: Authentication required." }, { status: 401 });
  }
  if (admin.role !== "superadmin" && admin.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Superadmin or admin role required." }, { status: 403 });
  }

  try {
    const { registrationId, eventId, category, isBatch } = await req.json();

    if (isBatch && eventId) {
      const result = await batchIssueEventCertificates(eventId, category || "Participation", admin.name);
      return NextResponse.json({ success: true, ...result });
    }

    if (!registrationId) {
      return NextResponse.json({ error: "registrationId is required" }, { status: 400 });
    }

    const result = await issueCertificate({
      registrationId,
      category: category || "Participation",
      issuedBy: admin.name,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to issue certificate" }, { status: 500 });
  }
}
