import AdminSidebar from "@/components/layout/AdminSidebar";

export default function AdminDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="flex w-full min-h-[calc(100vh-64px)]">
            <AdminSidebar />
            <main className="flex-1 pl-72 w-full min-w-0">{children}</main>
        </div>
    );
}
