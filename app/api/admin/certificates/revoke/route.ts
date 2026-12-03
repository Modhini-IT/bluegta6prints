import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/auth/admin";
import { revokeCertificate } from "@/lib/certificates/service";

export async function POST(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized: Authentication required." }, { status: 401 });
  }
  if (admin.role !== "superadmin" && admin.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Superadmin or admin role required." }, { status: 403 });
  }

  try {
    const { certificateNumber, reason } = await req.json();

    if (!certificateNumber || !reason) {
      return NextResponse.json(
        { error: "certificateNumber and revocation reason are required" },
        { status: 400 }
      );
    }

    const result = await revokeCertificate({
      certificateNumber,
      reason,
      revokedBy: admin.name,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to revoke certificate" }, { status: 500 });
  }
}
