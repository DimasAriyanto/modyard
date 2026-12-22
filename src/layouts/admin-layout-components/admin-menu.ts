"use client"

import { usePathname } from "next/navigation"
import {
  ChartLine,
  History,
  Images,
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
import { APPS, APP_KEYS, appDashboardUrl, type TAppKey } from "@/constants/apps"
import type { TMenuPermissionKey } from "@/constants/permissions"
import { MODULE_MENU } from "@/modules/_generated/menu"
import { MODULE_WIDGETS } from "@/modules/_generated/widgets"

/** The launcher, where the user picks an app */
export const LAUNCHER_URL = "/gundala-admin/d"

type MenuGroup = {
  label: string
  area: TAppKey
  items: (NavItem & { permission: TMenuPermissionKey; replaces?: string; borrowed?: boolean })[]
}

const coreMenuGroups: MenuGroup[] = [
  {
    label: "User Management",
    area: "settings",
    items: [
      { title: "User", url: "/gundala-admin/d/user", icon: Users, permission: "menu.user.view" },
      { title: "Role", url: "/gundala-admin/d/role", icon: Shield, permission: "menu.role.view" },
      { title: "Audit log", url: "/gundala-admin/d/audit", icon: History, permission: "menu.audit.view" },
    ],
  },
  {
    label: "Files",
    area: "website",
    items: [{ title: "Media Library", url: "/gundala-admin/d/media", icon: Images, permission: "menu.media.view" }],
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
    label: "Application",
    area: "settings",
    items: [{ title: "Settings", url: "/gundala-admin/d/settings", icon: Settings, permission: "menu.settings.view" }],
  },
]

// Merges the entries of installed modules into the core menu. Inside an app, modules come before the
// core entries of the same group, and new groups go above the core's trailing ones.
function withModuleMenu(groups: MenuGroup[]): MenuGroup[] {
  const result = groups.map((group) => ({ ...group, items: [...group.items] }))
  const added = new Map<MenuGroup, number>()

  for (const { group: label, area, ...item } of MODULE_MENU) {
    let group = result.find((candidate) => candidate.label === label && candidate.area === area)
    if (!group) {
      group = { label, area, items: [] }
      const trailing = result.findIndex(
        (candidate) => candidate.area === area && ["Website settings", "Application"].includes(candidate.label),
      )
      result.splice(trailing === -1 ? result.length : trailing, 0, group)
    }
    const position = added.get(group) ?? 0
    group.items.splice(position, 0, item)
    added.set(group, position + 1)
  }

  return result
}

const menuGroups = withModuleMenu(coreMenuGroups)

const matches = (pathname: string, url: string) => pathname === url || pathname.startsWith(`${url}/`)

/** Apps that show a dashboard of their own: the ones whose modules contribute widgets, and Settings */
const hasDashboardContent = (app: TAppKey, can: (key: TMenuPermissionKey) => boolean) =>
  app === "settings" || MODULE_WIDGETS.some((widget) => widget.area === app && [widget.permission].flat().some(can))

function useCan() {
  const { role, permissions } = useAuthContext()
  return (key: TMenuPermissionKey) => role === "admin" || (permissions ?? []).includes(key)
}

/** The sidebar groups of every app the signed-in user may open, with a Dashboard link first where there is one */
function useAppMenus() {
  const can = useCan()

  const replaced = new Set(
    menuGroups.flatMap((group) => group.items).filter((item) => can(item.permission)).map((item) => item.replaces),
  )

  const visibleGroups = menuGroups
    .map((group) => ({ ...group, items: group.items.filter((item) => can(item.permission) && !replaced.has(item.url)) }))
    .filter((group) => group.items.length > 0)

  return APP_KEYS.flatMap((key) => {
    const groups = visibleGroups.filter((group) => group.area === key)
    if (!groups.some((group) => group.items.some((item) => !item.borrowed))) return []

    if (hasDashboardContent(key, can)) {
      groups.unshift({
        label: "Overview",
        area: key,
        items: [
          { title: "Dashboard", url: appDashboardUrl(key), icon: LayoutDashboard, permission: groups[0].items[0].permission },
        ],
      })
    }
    return [{ key, ...APPS[key], groups, home: groups[0].items[0].url }]
  })
}

/** The tiles of the launcher: every app the signed-in user may open */
export function useApps() {
  return useAppMenus().map(({ key, title, description, icon, home }) => ({ key, title, description, icon, href: home }))
}

/** What the signed-in user's sidebar and header show on the current page. `area` is null outside an app */
export function useAdminMenu() {
  const pathname = usePathname()
  const apps = useAppMenus()

  // The longest address wins: a screen may sit below another entry's address
  const [match] = apps
    .flatMap((app) => app.groups.flatMap((group) => group.items).map((current) => ({ app, current })))
    .filter(({ current }) => matches(pathname, current.url))
    .sort((a, b) => b.current.url.length - a.current.url.length)

  if (match) {
    const { app, current } = match
    return { area: { name: app.key, heading: app.title, home: app.home, current }, groups: app.groups }
  }

  return { area: null, groups: [] }
}
