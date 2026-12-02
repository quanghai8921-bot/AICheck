import AdminHeader from "@/components/layout/AdminHeader";

export default function AdminBaseLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-screen flex flex-col bg-[#f8f9ff]">
            <AdminHeader />
            <div className="flex-1 pt-16">{children}</div>
        </div>
    );
}
