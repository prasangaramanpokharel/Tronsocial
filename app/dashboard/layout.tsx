import { AppSidebar } from "@/components/layout/Sidebar"
import { DashboardShell } from "@/components/layout/dashboard-shell"
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar"

export default function DashboardRootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <DashboardShell>{children}</DashboardShell>
      </SidebarInset>
    </SidebarProvider>
  )
}
