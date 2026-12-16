"use client"

import { Sprout } from "lucide-react"

/** The site's logo in a square, or a placeholder until one is uploaded */
export function SiteLogo({ url }: { url?: string | null }) {
  return (
    <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- the logo may live on any storage host
        <img src={url} alt="" className="size-full object-contain" />
      ) : (
        <Sprout className="size-5" />
      )}
    </div>
  )
}
