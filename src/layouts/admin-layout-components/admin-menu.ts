"use client"

import { usePathname } from "next/navigation"
import {
  ChartLine,
  Globe,
  History,
  Languages,
  LayoutDashboard,
  Palette,
  Settings,
  Share2,
  Shield,
  Users,
} from "lucide-react"

import type { NavItem } from "@/layouts/admin-layout-components/nav-main"
import { useAuthContext } from "@/contexts/auth-context"
import type { TMenuPermissionKey } from "@/constants/permissions"
import { MODULE_MENU } from "@/modules/_generated/menu"

/** A part of the admin with a sidebar of its own, entered through one link in the main sidebar */
type MenuArea = "website"

type MenuGroup = {
  label: string
  area?: MenuArea
  items: (NavItem & { permission: TMenuPermissionKey; replaces?: string })[]
}

/** `group` is the heading above the area's link in the main sidebar, `heading` names it in breadcrumbs */
const AREAS: Record<MenuArea, { group: string; title: string; heading: string; icon: typeof Globe }> = {
  website: { group: "Content", title: "Website", heading: "Website & Content", icon: Globe },
}

const coreMenuGroups: MenuGroup[] = [
  {
    label: "Menu",
    items: [
      {
        title: "Dashboard",
        url: "/gundala-admin/d",
        icon: LayoutDashboard,
        permission: "menu.dashboard.view",
      },
    ],
  },
  {
    label: "User Management",
    items: [
      {
        title: "User",
        url: "/gundala-admin/d/user",
        icon: Users,
        permission: "menu.user.view",
      },
      {
        title: "Role",
        url: "/gundala-admin/d/role",
        icon: Shield,
        permission: "menu.role.view",
      },
      {
        title: "Audit log",
        url: "/gundala-admin/d/audit",
        icon: History,
        permission: "menu.audit.view",
      },
    ],
  },
  {
    label: "Website settings",
    area: "website",
    items: [
      { title: "Appearance", url: "/gundala-admin/d/appearance", icon: Palette, permission: "menu.settings.view" },
      { title: "Contact & Social", url: "/gundala-admin/d/contact-social", icon: Share2, permission: "menu.settings.view" },
      { title: "Analytics & Sharing", url: "/gundala-admin/d/analytics", icon: ChartLine, permission: "menu.settings.view" },
      { title: "Languages", url: "/gundala-admin/d/languages", icon: Languages, permission: "menu.settings.view" },
    ],
  },
  {
    label: "Settings",
    items: [
      {
        title: "Settings",
        url: "/gundala-admin/d/settings",
        icon: Settings,
        permission: "menu.settings.view",
      },
    ],
  },
]

// Merges the entries of installed modules into the core menu. New groups go above the core's
// website and application settings.
function withModuleMenu(groups: MenuGroup[]): MenuGroup[] {
  const result = groups.map((group) => ({ ...group, items: [...group.items] }))

  // Inside an area, modules come before the core entries they are taking over from
  const added = new Map<MenuGroup, number>()

  for (const { group: label, area, ...item } of MODULE_MENU) {
    let group = result.find((candidate) => candidate.label === label && candidate.area === area)
    if (!group) {
      group = { label, area, items: [] }
      const settingsIndex = result.findIndex((candidate) => ["Website settings", "Settings"].includes(candidate.label))
      result.splice(settingsIndex === -1 ? result.length : settingsIndex, 0, group)
    }
    const position = added.get(group) ?? 0
    group.items.splice(area ? position : group.items.length, 0, item)
    added.set(group, position + 1)
  }

  return result
}

const menuGroups = withModuleMenu(coreMenuGroups)

const matches = (pathname: string, url: string) => pathname === url || pathname.startsWith(`${url}/`)

/** The main sidebar: everything outside an area, plus one link per area where the area's group would be */
function mainMenu(groups: MenuGroup[]): MenuGroup[] {
  const entered = new Set<MenuArea>()

  return groups.flatMap((group) => {
    const { area } = group
    if (!area) return [group]
    if (entered.has(area)) return []
    entered.add(area)

    // Opens on the first page of the area this user may see
    const first = group.items[0]
    const { group: label, title, icon } = AREAS[area]
    return [{ label, items: [{ title, icon, url: first.url, permission: first.permission }] }]
  })
}

/** What the signed-in user's sidebar and breadcrumbs show on the current page */
export function useAdminMenu() {
  const pathname = usePathname()
  const { role, permissions } = useAuthContext()
  const can = (key: TMenuPermissionKey) => role === "admin" || (permissions ?? []).includes(key)

  const replaced = new Set(menuGroups.flatMap((group) => group.items).filter((item) => can(item.permission)).map((item) => item.replaces))

  const visibleGroups = menuGroups
    .map((group) => ({ ...group, items: group.items.filter((item) => can(item.permission) && !replaced.has(item.url)) }))
    .filter((group) => group.items.length > 0)

  const current = visibleGroups
    .flatMap((group) => group.items.map((item) => ({ ...item, area: group.area })))
    .find((item) => item.area && matches(pathname, item.url))

  if (!current?.area) return { area: null, groups: mainMenu(visibleGroups) }

  const groups = visibleGroups.filter((group) => group.area === current.area)
  const { heading } = AREAS[current.area]

  return { area: { name: current.area, heading, home: groups[0].items[0].url, current }, groups }
}
