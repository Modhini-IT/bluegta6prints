import { getAuthenticatedAdmin } from "@/lib/auth/admin";
import { redirect } from "next/navigation";
import AdminDashboard from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const admin = await getAuthenticatedAdmin();
  if (admin && admin.role !== "admin" && admin.role !== "superadmin") {
    redirect("/admin/attendance");
  }
  // Unauthenticated visitors receive the existing login UI. Every data and
  // management request independently enforces server-side session and role checks.
  return <AdminDashboard />;
}