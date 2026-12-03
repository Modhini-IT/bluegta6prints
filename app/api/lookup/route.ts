import { NextRequest, NextResponse } from "next/server";
import { lookupRegistration } from "@/lib/registrations/service";
import { checkRateLimitAsync, getClientIp } from "@/lib/security/rate-limit";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rateCheck = await checkRateLimitAsync(`lookup_${ip}`, 20, 60 * 1000);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many lookup attempts. Please wait a minute before trying again." },
      { status: 429 }
    );
  }
  const searchParams = req.nextUrl.searchParams;
  const id = searchParams.get("id");
  const email = searchParams.get("email");

  if (!id || !email) {
    return NextResponse.json({ error: "Both Registration ID and Email are required." }, { status: 400 });
  }

  const registration = await lookupRegistration(id, email);
  if (!registration) {
    return NextResponse.json({ error: "Registration record not found or email does not match." }, { status: 404 });
  }

  return NextResponse.json({ registration });
}
