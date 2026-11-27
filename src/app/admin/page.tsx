import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import AdminDashboard from "./AdminDashboard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Halo AI" };

export default async function AdminPage() {
  const s = await requireAdmin();
  if (!s) redirect("/chat");
  return <AdminDashboard />;
}
