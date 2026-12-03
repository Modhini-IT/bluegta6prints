import { NextRequest, NextResponse } from "next/server";
import { registerParticipant } from "@/lib/registrations/service";
import { checkRateLimitAsync, getClientIp, verifyHoneypot } from "@/lib/security/rate-limit";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ip = getClientIp(req);
    const rateCheck = await checkRateLimitAsync(`reg_${ip}`, 10, 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "Too many registration requests. Please wait a moment before trying again." },
        { status: 429 }
      );
    }

    const { id } = await params;
    const body = await req.json();

    // Honeypot check for bots
    if (!verifyHoneypot(body)) {
      return NextResponse.json(
        { error: "Automated submission rejected." },
        { status: 400 }
      );
    }

    const result = await registerParticipant({
      eventId: id,
      fullName: body.fullName,
      email: body.email,
      college: body.college,
      department: body.department,
      yearOfStudy: body.yearOfStudy,
      phone: body.phone,
      customAnswers: body.customAnswers,
      ipAddress: ip,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          error: result.error,
          fieldErrors: result.fieldErrors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      registrationId: result.registrationId,
      checkInCode: result.checkInCode,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "An unexpected error occurred during registration." },
      { status: 500 }
    );
  }
}
