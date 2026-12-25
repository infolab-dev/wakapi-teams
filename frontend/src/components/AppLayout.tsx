import { Outlet } from "react-router";
import { AppSidebar } from "./AppSidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

export function AppLayout() {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <header className="flex items-center gap-2 border-b px-3 py-2 md:hidden">
            <SidebarTrigger aria-label="Меню" />
            <span className="text-sm text-muted-foreground">Меню</span>
          </header>
          <main className="mx-auto my-8 w-full max-w-[1160px] px-6 max-[600px]:my-4 max-[600px]:px-3.5">
            <Outlet />
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
