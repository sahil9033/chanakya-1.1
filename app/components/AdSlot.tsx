'use client'

import { useEffect, useRef } from 'react'

/**
 * Adsterra Banner — iframe, 300×250.
 *
 * To use a different Adsterra unit, paste the unit's `<script src="...">` URL into
 * `NEXT_PUBLIC_ADSTERRA_BANNER_SRC` and its key into `NEXT_PUBLIC_ADSTERRA_BANNER_KEY`
 * (build-time vars on Cloudflare). Renders nothing when unconfigured, so the layout
 * stays clean until ads are enabled.
 */

const ADSTERRA_KEY =
  process.env.NEXT_PUBLIC_ADSTERRA_BANNER_KEY || '0a30bdaca45f8ddd0276b3bade81b615'

// Banner 300×250 loader (Adsterra unit ID 32556425).
const ADSTERRA_SRC =
  process.env.NEXT_PUBLIC_ADSTERRA_BANNER_SRC ||
  'https://bauval.org/22/0a30bdaca45f8ddd0276b3bade81b615'

const ENABLED = Boolean(ADSTERRA_KEY && ADSTERRA_SRC)

export default function AdSlot({ className = '' }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ENABLED) return
    const host = hostRef.current
    if (!host || host.dataset.loaded === 'true') return
    host.dataset.loaded = 'true'

    // Adsterra reads this global before its loader script executes.
    ;(window as unknown as { atOptions?: Record<string, unknown> }).atOptions = {
      key: ADSTERRA_KEY,
      format: 'iframe',
      height: 250,
      width: 300,
      params: {},
    }

    const script = document.createElement('script')
    script.type = 'text/javascript'
    script.async = true
    script.setAttribute('data-cfasync', 'false')
    script.src = ADSTERRA_SRC
    host.appendChild(script)
  }, [])

  if (!ENABLED) return null

  return (
    <div className={`flex justify-center ${className}`}>
      <div className="flex w-full max-w-[min(300px,100%)] flex-col items-center" aria-label="Sponsored advertisement">
        <span className="mb-2 text-[10px] font-medium uppercase tracking-[0.2em] text-ink-faint">
          Sponsored
        </span>
        <div
          ref={hostRef}
          className="flex h-[250px] w-full items-center justify-center overflow-hidden rounded-2xl border border-ink-line bg-cream/60"
        />
      </div>
    </div>
  )
}
