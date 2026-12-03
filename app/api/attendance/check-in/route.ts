import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/auth/admin";
import { recordAttendance } from "@/lib/attendance/service";

export async function POST(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized. Admin or volunteer login required." }, { status: 401 });
  }

  try {
    const { identifier, method, notes } = await req.json();

    if (!identifier) {
      return NextResponse.json({ error: "Check-in identifier or registration ID is required" }, { status: 400 });
    }

    const result = await recordAttendance({
      identifier,
      scannedBy: admin.name || admin.email,
      method: method === "qr_scan" ? "qr_scan" : "manual",
      notes,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          error: result.error,
          alreadyCheckedIn: result.alreadyCheckedIn,
          attendedAt: result.attendedAt,
          participantName: result.participantName,
          registrationId: result.registrationId,
        },
        { status: result.alreadyCheckedIn ? 409 : 400 }
      );
    }

    return NextResponse.json({
      success: true,
      participantName: result.participantName,
      registrationId: result.registrationId,
      eventTitle: result.eventTitle,
      attendedAt: result.attendedAt,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to record attendance" }, { status: 500 });
  }
}
