import { useEffect, useState } from 'react'
import { IconMoon, IconSun } from './Icons'

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [dark, setDark] = useState(false)

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'))
  }, [])

  function toggle() {
    const root = document.documentElement
    const next = root.classList.contains('dark') ? 'light' : 'dark'
    root.classList.toggle('dark', next === 'dark')
    setDark(next === 'dark')

    try {
      localStorage.setItem('vedhh-theme', next)
    } catch {
      /* storage unavailable — theme simply won't persist */
    }

    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.removeAttribute('media')
      meta.setAttribute('content', next === 'dark' ? '#0B0C12' : '#FFFFFF')
    })
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle color theme"
      aria-pressed={dark}
      title="Toggle color theme"
      className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink-line bg-canvas text-ink-soft transition-[color,border-color,background-color] duration-150 hover:border-accent/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${className}`}
    >
      <IconMoon width={17} height={17} className="dark:hidden" />
      <IconSun width={17} height={17} className="hidden dark:block" />
    </button>
  )
}
