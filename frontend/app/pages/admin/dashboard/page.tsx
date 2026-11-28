import { redirect } from "next/navigation";

export default function AdminDashboardIndexPage() {
    redirect("/pages/admin/dashboard/users");
}
