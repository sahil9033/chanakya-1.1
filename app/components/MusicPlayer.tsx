'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { usePathname } from 'next/navigation'
import { IconClose, IconMusic, IconPause, IconPlay } from './Icons'

const STORAGE_KEY = 'vedhh-music-position'

/**
 * Floating ambient music player.
 * - Always visible (never permanently hidden) so the user can always stop the music.
 * - Draggable anywhere on screen; position is remembered.
 * - The audio element only exists while the player UI is rendered, so music can
 *   never play without a visible control.
 * - Collapsible to a small icon when the "close" button is pressed.
 */
export default function MusicPlayer() {
  const pathname = usePathname()
  const audioRef = useRef<HTMLAudioElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    if (window.matchMedia('(max-width: 639px)').matches) setCollapsed(true)
  }, [])

  // Position state — default to bottom-right, lifted above the chat composer.
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const dragState = useRef<{ dx: number; dy: number; dragging: boolean }>({
    dx: 0,
    dy: 0,
    dragging: false,
  })

  const clamp = useCallback((x: number, y: number) => {
    if (typeof window === 'undefined') return { x, y }
    const width = boxRef.current?.offsetWidth ?? 220
    const height = boxRef.current?.offsetHeight ?? 56
    return {
      x: Math.max(8, Math.min(x, window.innerWidth - width - 8)),
      y: Math.max(72, Math.min(y, window.innerHeight - height - 8)),
    }
  }, [])

  // Load a remembered position; otherwise the default placement is CSS-driven
  // so it can respect device safe areas.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as { x: number; y: number }
        if (Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) {
          setPos(clamp(parsed.x, parsed.y))
        }
      }
    } catch {
      /* ignore invalid or unavailable storage */
    }
  }, [clamp])

  useEffect(() => {
    if (!pos) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pos))
    } catch {
      /* ignore */
    }
  }, [pos])

  useEffect(() => {
    if (!pos) return
    const onResize = () =>
      setPos((current) => {
        if (!current) return current
        const next = clamp(current.x, current.y)
        return next.x === current.x && next.y === current.y ? current : next
      })
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [clamp, collapsed, pos])

  // Start playback on the first user interaction (autoplay policy workaround).
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const tryPlay = async () => {
      try {
        audio.volume = 0.55
        await audio.play()
        setPlaying(true)
      } catch {
        /* autoplay still blocked — user can press play manually */
      }
    }

    const onInteract = () => {
      window.removeEventListener('pointerdown', onInteract)
      window.removeEventListener('keydown', onInteract)
      window.removeEventListener('touchstart', onInteract)
      tryPlay()
    }

    // Attempt autoplay; if blocked, wait for the first interaction.
    tryPlay().then(() => {
      if (audio.paused) {
        window.addEventListener('pointerdown', onInteract, { once: true })
        window.addEventListener('keydown', onInteract, { once: true })
        window.addEventListener('touchstart', onInteract, { once: true })
      }
    })

    return () => {
      window.removeEventListener('pointerdown', onInteract)
      window.removeEventListener('keydown', onInteract)
      window.removeEventListener('touchstart', onInteract)
    }
  }, [])

  // Sync state when audio naturally pauses/ends.
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    return () => {
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
    }
  }, [])

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    } else {
      audio.pause()
      setPlaying(false)
    }
  }

  // "Close" pauses the music and collapses the box to a small icon — never
  // permanently hides it, so the user always has a way to stop the music.
  const close = () => {
    const audio = audioRef.current
    if (audio) audio.pause()
    setPlaying(false)
    setCollapsed(true)
  }

  const expand = () => setCollapsed(false)

  // ---- Dragging ----
  const onPointerDown = (e: React.PointerEvent) => {
    // Only start dragging from the non-button area (the label / music icon).
    const target = e.target as HTMLElement
    if (target.closest('button')) return

    const rect = boxRef.current?.getBoundingClientRect()
    if (!rect) return
    dragState.current = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
      dragging: true,
    }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragState.current.dragging) return
    const box = boxRef.current
    if (!box) return
    const { x, y } = clamp(e.clientX - dragState.current.dx, e.clientY - dragState.current.dy)
    box.style.left = `${x}px`
    box.style.top = `${y}px`
    box.style.right = 'auto'
    box.style.bottom = 'auto'
  }

  const onPointerUp = (e: React.PointerEvent) => {
    if (!dragState.current.dragging) return
    dragState.current.dragging = false
    const rect = boxRef.current?.getBoundingClientRect()
    if (rect) setPos({ x: rect.left, y: rect.top })
    try {
      ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
  }

  const onChat = pathname?.startsWith('/chat') ?? false

  return (
    <div
      ref={boxRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={pos ? { left: pos.x, top: pos.y } : undefined}
      className={`fixed z-50 touch-none select-none ${
        pos
          ? ''
          : collapsed
            ? 'bottom-[calc(1rem_+_env(safe-area-inset-bottom))] right-[calc(1rem_+_env(safe-area-inset-right))] max-sm:bottom-auto max-sm:top-[calc(var(--nav-height)_+_0.25rem)]'
            : onChat
              ? 'bottom-[calc(10rem_+_env(safe-area-inset-bottom))] right-[calc(1rem_+_env(safe-area-inset-right))]'
              : 'bottom-[calc(1rem_+_env(safe-area-inset-bottom))] right-[calc(1rem_+_env(safe-area-inset-right))]'
      }`}
    >
      {collapsed ? (
        <button
          type="button"
          onClick={expand}
          aria-label="Expand music player"
          className="music-player flex h-11 w-11 items-center justify-center rounded-full border border-ink-line bg-canvas/90 text-accent shadow-soft backdrop-blur-xl transition-transform duration-150 ease-out hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          <IconMusic width={18} height={18} />
        </button>
      ) : (
        <div className="music-player spot pointer-events-auto flex items-center gap-2 rounded-full border border-ink-line bg-canvas/90 p-1.5 pr-2 shadow-soft backdrop-blur-xl">
          {/* Play / Pause */}
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? 'Pause ambient music' : 'Play ambient music'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-canvas transition-transform duration-150 ease-out hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            {playing ? <IconPause width={15} height={15} /> : <IconPlay width={15} height={15} />}
          </button>

          {/* Track label + equalizer (drag handle) */}
          <div className="flex cursor-grab items-center gap-2 active:cursor-grabbing">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-ink-line bg-cream text-accent">
              <IconMusic width={14} height={14} />
            </span>
            <div className="leading-tight">
              <div className="font-serif text-sm font-normal tracking-tight text-ink">vedhh</div>
              <div className="text-[10px] uppercase tracking-[0.16em] text-ink-faint">
                {playing ? 'Now playing' : 'Ambient sitar'}
              </div>
            </div>
            {playing && (
              <span className="flex h-4 items-end gap-[3px]">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className="w-[3px] origin-bottom rounded-full bg-accent"
                    style={{
                      height: '100%',
                      animation: 'eq 0.9s ease-in-out infinite',
                      animationDelay: `${i * 120}ms`,
                    }}
                  />
                ))}
              </span>
            )}
          </div>

          {/* Close (collapses the box, pauses music) */}
          <button
            type="button"
            onClick={close}
            aria-label="Collapse music player"
            className="ml-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-faint transition-colors duration-150 hover:bg-cream hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <IconClose width={14} height={14} />
          </button>
        </div>
      )}

      <style>{`
        @keyframes eq {
          0%, 100% { transform: scaleY(0.3); }
          50% { transform: scaleY(1); }
        }
      `}</style>

      {/* The audio element is always present while the player is mounted,
          but playback is controlled by the play/pause button. */}
      <audio ref={audioRef} src="/vedhh.mp3" loop preload="auto" />
    </div>
  )
}
