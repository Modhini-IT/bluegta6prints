import { NextResponse } from "next/server";
import { destroyAdminSession, getAuthenticatedAdmin } from "@/lib/auth/admin";

export async function POST() {
  await destroyAdminSession();
  const response = NextResponse.json({ success: true });
  response.cookies.delete("dsc_admin_token");
  return response;
}

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user: admin });
}
