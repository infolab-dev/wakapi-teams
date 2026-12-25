import {
  Bot,
  ChartNoAxesColumn,
  Plus,
  Settings,
  Users,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router";
import { useMe } from "../api/queries";
import { Brand } from "./Brand";
import { CreateTeamDialog } from "./CreateTeamDialog";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";

function teamLabel(organization: string, name: string, joined: unknown) {
  return (
    (organization !== "Основная" ? organization + " / " : "") +
    name +
    (!joined ? " · приглашение" : "")
  );
}

export function AppSidebar() {
  const me = useMe();
  const location = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();
  const [createOpen, setCreateOpen] = useState(false);
  const teams = me.data?.teams || [];
  const admin = Boolean(me.data?.admin);

  function closeMobile() {
    if (isMobile) setOpenMobile(false);
  }

  return (
    <>
      <Sidebar>
        <SidebarHeader className="px-3 py-3">
          <Link to="/" onClick={closeMobile} className="px-1">
            <Brand />
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={location.pathname === "/"}
                    tooltip="Моя статистика"
                  >
                    <Link to="/" onClick={closeMobile}>
                      <ChartNoAxesColumn />
                      <span>Моя статистика</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel>Команды</SidebarGroupLabel>
            <SidebarGroupAction
              title="Создать команду"
              aria-label="Создать команду"
              onClick={() => setCreateOpen(true)}
            >
              <Plus />
            </SidebarGroupAction>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  {teams.length ? (
                    <SidebarMenuSub>
                      {teams.map((team) => (
                        <SidebarMenuSubItem key={team.id}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={
                              location.pathname === "/teams/" + team.id
                            }
                          >
                            <Link
                              to={"/teams/" + team.id}
                              onClick={closeMobile}
                            >
                              <span>
                                {teamLabel(
                                  team.organization,
                                  team.name,
                                  team.joined,
                                )}
                              </span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  ) : (
                    <p className="px-2 py-1 text-xs text-muted-foreground">
                      Пока нет команд
                    </p>
                  )}
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {admin && (
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={
                      location.pathname === "/developers" ||
                      location.pathname.startsWith("/developers/")
                    }
                      tooltip="Разработчики"
                    >
                      <Link to="/developers" onClick={closeMobile}>
                        <Users />
                        <span>Разработчики</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={location.pathname === "/ai"}
                      tooltip="AI"
                    >
                      <Link to="/ai" onClick={closeMobile}>
                        <Bot />
                        <span>AI</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={location.pathname === "/settings"}
                tooltip="Настройки"
              >
                <Link to="/settings" onClick={closeMobile}>
                  <Settings />
                  <span>Настройки</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            {me.data && (
              <SidebarMenuItem>
                <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground">
                  <UsersRound className="size-4 shrink-0" />
                  <span className="truncate">{me.data.user}</span>
                </div>
              </SidebarMenuItem>
            )}
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <CreateTeamDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}
