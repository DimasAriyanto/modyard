"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { useAdminMenu } from "@/layouts/admin-layout-components/admin-menu"
import { NavMain } from "@/layouts/admin-layout-components/nav-main"
import { NavUser } from "@/layouts/admin-layout-components/nav-user"
import { SiteLogo } from "@/layouts/admin-layout-components/site-logo"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import type { TWorkspace } from "@/contexts/admin-layout-context"
import { useSettings } from "@/features/setting/hooks/use-setting"

/** The top of an area's sidebar: the site's name, then the way out */
function AreaHeader({ home, workspace }: { home: string; workspace: TWorkspace | null }) {
  const settings = useSettings().data?.data
  const name = settings?.app_name ?? ""

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" asChild>
            <Link href={home} className="text-primary">
              <SiteLogo url={settings?.logo_url} />
              <span className="truncate text-lg font-bold group-data-[collapsible=icon]:hidden">{name}</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
      <SidebarSeparator className="mx-0" />
      <SidebarMenu>
        <SidebarMenuItem>
          {workspace ? (
            <SidebarMenuButton tooltip={`Back to ${workspace.back.label}`} onClick={workspace.back.onClick}>
              <ArrowLeft />
              <span>{workspace.back.label}</span>
            </SidebarMenuButton>
          ) : (
            <SidebarMenuButton asChild tooltip="All apps">
              <Link href="/gundala-admin/d">
                <ArrowLeft />
                <span>All apps</span>
              </Link>
            </SidebarMenuButton>
          )}
        </SidebarMenuItem>
      </SidebarMenu>
      <SidebarSeparator className="mx-0" />
    </>
  )
}

export function AppSidebar({
  workspace = null,
  ...props
}: React.ComponentProps<typeof Sidebar> & { workspace?: TWorkspace | null }) {
  const { area, groups } = useAdminMenu()

  return (
    <Sidebar variant="floating" collapsible="icon" {...props}>
      {area && (
        <SidebarHeader>
          <AreaHeader home={area.home} workspace={workspace} />
        </SidebarHeader>
      )}
      <SidebarContent>
        {groups.map((group) => (
          <NavMain key={group.label} label={group.label} items={group.items} activeUrl={area?.current.url} />
        ))}
      </SidebarContent>
      {/* Everywhere else the user menu is in the header */}
      {workspace && (
        <SidebarFooter>
          <NavUser />
        </SidebarFooter>
      )}
      <SidebarRail />
    </Sidebar>
  )
}
