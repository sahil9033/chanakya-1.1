'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../lib/AuthContext'
import ThemeToggle from './ThemeToggle'
import {
  IconArrowUpRight,
  IconClose,
  IconGoogle,
  IconMenu,
  IconSignOut,
  IconUser,
} from './Icons'

const NAV_LINKS = [
  { name: 'Home', href: '/' },
  { name: 'Ask Chanakya', href: '/chat' },
  { name: 'Kundali AI', href: '/astrology' },
  { name: 'Learn', href: '/learn' },
  { name: 'About', href: '/about' },
]

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

export default function Navbar() {
  const pathname = usePathname()
  const { user, loading, signInWithGoogle, signOut } = useAuth()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const progressRef = useRef<HTMLDivElement>(null)
  const accountRef = useRef<HTMLDivElement>(null)
  const accountButtonRef = useRef<HTMLButtonElement>(null)
  const mobileButtonRef = useRef<HTMLButtonElement>(null)
  const mobilePanelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const doc = document.documentElement
        const max = doc.scrollHeight - doc.clientHeight
        const progress = max > 0 ? Math.min(doc.scrollTop / max, 1) : 0
        if (progressRef.current) progressRef.current.style.transform = `scaleX(${progress})`
        setScrolled(doc.scrollTop > 8)
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  useEffect(() => {
    setOpen(false)
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (event: PointerEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [menuOpen])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const frame = requestAnimationFrame(() => {
      mobilePanelRef.current?.querySelector<HTMLElement>('a, button')?.focus()
    })
    return () => {
      cancelAnimationFrame(frame)
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  useEffect(() => {
    if (!menuOpen) return
    const frame = requestAnimationFrame(() => {
      accountRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [menuOpen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || (!open && !menuOpen)) return
      event.preventDefault()
      if (menuOpen) {
        setMenuOpen(false)
        accountButtonRef.current?.focus()
      }
      if (open) {
        setOpen(false)
        mobileButtonRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [menuOpen, open])

  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let raf = 0
    let active: HTMLElement | null = null
    let currentX = 0
    let currentY = 0
    let targetX = 0
    let targetY = 0

    const paint = () => {
      if (!active) return
      active.style.setProperty('--mx', `${currentX}px`)
      active.style.setProperty('--my', `${currentY}px`)
    }

    const tick = () => {
      currentX += (targetX - currentX) * 0.14
      currentY += (targetY - currentY) * 0.14
      const settled =
        Math.abs(targetX - currentX) < 0.3 && Math.abs(targetY - currentY) < 0.3
      if (settled) {
        currentX = targetX
        currentY = targetY
      }
      paint()
      raf = settled ? 0 : requestAnimationFrame(tick)
    }

    const onMove = (event: PointerEvent) => {
      const element = (event.target as HTMLElement | null)?.closest?.('.spot') as HTMLElement | null
      if (!element) return
      const rect = element.getBoundingClientRect()
      targetX = event.clientX - rect.left
      targetY = event.clientY - rect.top
      if (element !== active) {
        active = element
        currentX = targetX
        currentY = targetY
        paint()
      }
      if (!raf) raf = requestAnimationFrame(tick)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  const accountName = user?.displayName ?? user?.email ?? 'Account'
  const accountInitial = (accountName[0] ?? 'C').toUpperCase()

  return (
    <header
      className={`site-header sticky top-0 z-[60] border-b pt-[env(safe-area-inset-top)] transition-[background-color,border-color,backdrop-filter] duration-200 ${
        scrolled || open
          ? 'border-ink-line/70 bg-canvas/90 backdrop-blur-xl'
          : 'border-transparent bg-canvas/60 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6">
        <Link
          href="/"
          className="group flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          aria-label="Vedhh AI home"
        >
          <span className="block transition-transform duration-200 ease-out group-hover:scale-105">
            <img
              src="/logo.svg"
              alt=""
              width={34}
              height={34}
              className="h-9 w-9 rounded-2xl"
            />
          </span>
          <span className="flex items-baseline gap-1.5">
            <span className="font-serif text-[22px] leading-none tracking-tight text-ink">
              vedhh
            </span>
            <span className="hidden rounded-full bg-ink/[0.06] px-2 py-[3px] text-[10px] font-medium uppercase tracking-[0.12em] text-ink-soft sm:inline-block">
              AI
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-0.5 rounded-full border border-ink-line bg-cream/70 p-1 md:flex"
        >
          {NAV_LINKS.map((link) => {
            const active = isActive(pathname, link.href)
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-3 py-2 text-[13px] font-medium transition-colors duration-150 lg:px-4 ${
                  active
                    ? 'bg-canvas text-ink shadow-xs'
                    : 'text-ink-soft hover:bg-canvas/50 hover:text-ink'
                }`}
              >
                {link.name}
              </Link>
            )
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          {!loading &&
            (user ? (
              <div
                className="relative"
                ref={accountRef}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setMenuOpen(false)
                  }
                }}
              >
                <button
                  ref={accountButtonRef}
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    setMenuOpen((value) => !value)
                  }}
                  aria-label="Account menu"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  aria-controls={menuOpen ? 'account-menu' : undefined}
                  className="flex h-11 items-center gap-2 rounded-full border border-ink-line bg-canvas p-0.5 pr-2.5 text-ink transition-colors duration-150 hover:border-accent/40 hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-ink text-[13px] font-medium text-canvas">
                    {user.photoURL ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.photoURL}
                        alt=""
                        width={36}
                        height={36}
                        className="h-9 w-9 object-cover"
                      />
                    ) : (
                      accountInitial
                    )}
                  </span>
                  <span className="hidden max-w-[90px] truncate text-[13px] font-medium sm:block">
                    {user.displayName?.split(' ')[0] ?? 'Account'}
                  </span>
                </button>

                {menuOpen && (
                  <div
                    id="account-menu"
                    role="menu"
                    aria-label="Account"
                    className="popover-enter absolute right-0 top-[calc(100%_+_0.5rem)] w-60 max-w-[calc(100vw_-_2rem)] rounded-2xl border border-ink-line bg-canvas p-1.5 shadow-lift"
                    onKeyDown={(event) => {
                      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
                      event.preventDefault()
                      const items = Array.from(
                        event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')
                      )
                      const current = items.indexOf(document.activeElement as HTMLElement)
                      const next =
                        event.key === 'Home'
                          ? 0
                          : event.key === 'End'
                            ? items.length - 1
                            : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) %
                              items.length
                      items[next]?.focus()
                    }}
                  >
                    <div className="border-b border-ink-line px-3 py-2.5">
                      <div className="truncate text-sm font-medium text-ink" title={accountName}>
                        {accountName}
                      </div>
                      {user.email && (
                        <div className="truncate text-xs text-ink-faint" title={user.email}>
                          {user.email}
                        </div>
                      )}
                    </div>
                    <div className="pt-1.5">
                      <Link
                        href="/account"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] transition-colors duration-150 hover:bg-cream hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          pathname === '/account' ? 'text-ink' : 'text-ink-soft'
                        }`}
                      >
                        <IconUser width={15} height={15} />
                        Account
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          signOut()
                          setMenuOpen(false)
                        }}
                        className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] text-ink-soft transition-colors duration-150 hover:bg-cream hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <IconSignOut width={15} height={15} />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                aria-label="Sign in with Google"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink-line bg-canvas text-ink transition-colors duration-150 hover:border-accent/40 hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:w-auto sm:gap-1.5 sm:px-3.5"
              >
                <IconGoogle width={16} height={16} />
                <span className="hidden text-[13px] font-medium sm:inline">Sign in</span>
              </button>
            ))}

          <button
            ref={mobileButtonRef}
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink-line text-ink transition-colors duration-150 hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas md:hidden"
          >
            {open ? <IconClose width={18} height={18} /> : <IconMenu width={18} height={18} />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-navigation"
          ref={mobilePanelRef}
          className="max-h-[calc(100dvh_-_var(--nav-height))] overflow-y-auto overscroll-contain border-t border-ink-line bg-canvas md:hidden"
        >
          <nav
            aria-label="Mobile navigation"
            className="mx-auto flex max-w-6xl flex-col gap-1 px-4 pb-[calc(1rem_+_env(safe-area-inset-bottom))] pt-4 sm:px-6"
          >
            {NAV_LINKS.map((link) => {
              const active = isActive(pathname, link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-12 items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    active ? 'bg-cream text-ink' : 'text-ink-soft hover:bg-cream/70 hover:text-ink'
                  }`}
                >
                  {link.name}
                  <IconArrowUpRight width={16} height={16} className="text-ink-faint" />
                </Link>
              )
            })}

            <div className="my-3 h-px bg-ink-line" />

            {!loading &&
              (user ? (
                <>
                  <Link
                    href="/account"
                    className="flex min-h-12 items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium text-ink-soft transition-colors duration-150 hover:bg-cream/70 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-[12px] font-medium text-canvas">
                        {accountInitial}
                      </span>
                      <span className="truncate">{accountName}</span>
                    </span>
                    <IconUser width={16} height={16} className="shrink-0" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      signOut()
                      setOpen(false)
                    }}
                    className="flex min-h-12 items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium text-ink-soft transition-colors duration-150 hover:bg-cream/70 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span>Sign out</span>
                    <IconSignOut width={16} height={16} className="shrink-0" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => signInWithGoogle()}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-ink-line px-4 py-3 text-sm font-medium text-ink transition-colors duration-150 hover:bg-cream/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <IconGoogle width={16} height={16} />
                  Sign in with Google
                </button>
              ))}
          </nav>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px">
        <div
          ref={progressRef}
          className="h-px origin-left bg-accent"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>
    </header>
  )
}
