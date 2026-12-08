'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import SignInGate from '../components/SignInGate'
import { useAuth } from '../../lib/AuthContext'
import {
  subscribeSessions,
  saveSession as saveSessionRemote,
  deleteSession as deleteSessionRemote,
  type ChatSession,
  type Message,
} from '../../lib/chatStore'
import {
  Chakra,
  IconArrowRight,
  IconBolt,
  IconCheck,
  IconChevronRight,
  IconClose,
  IconCopy,
  IconMessageSquare,
  IconPlus,
  IconSearch,
  IconSend,
  IconSidebar,
  IconTrash,
} from '../components/Icons'

// Legacy key kept only to migrate any locally-saved consultations into the database.
const LEGACY_STORAGE_KEY = 'chanakya_chat_sessions_v1'

function buildSession(
  id: string,
  updatedMsgs: Message[],
  activeFilter: string,
  activeModel: string
): ChatSession {
  const title = updatedMsgs.find((m) => m.role === 'user')?.content.slice(0, 38) || 'Consultation'
  return {
    id,
    title: title.length >= 38 ? `${title}…` : title,
    messages: updatedMsgs,
    filter: activeFilter,
    model: activeModel,
    updatedAt: Date.now(),
  }
}

// One-time migration: move any consultations saved under the old localStorage key
// into the Realtime Database, then drop the stale local copy.
function migrateLegacySessions(uid: string, remote: ChatSession[]) {
  if (typeof window === 'undefined') return
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return
    if (remote.length === 0) {
      const local = JSON.parse(raw) as ChatSession[]
      if (Array.isArray(local)) {
        local
          .filter((s) => s && s.id && Array.isArray(s.messages))
          .slice(0, 20)
          .forEach((s) => {
            saveSessionRemote(uid, s).catch(() => {})
          })
      }
    }
    localStorage.removeItem(LEGACY_STORAGE_KEY)
  } catch {
    // ignore malformed legacy data
  }
}

const TREATISE_LENSES = [
  {
    id: 'all',
    label: 'Supreme Synthesis',
    badge: '✦ Supreme Synthesis',
    desc: 'Arthashastra + Chanakya Niti + Upaniṣadic Viveka',
  },
  {
    id: 'arthashastra',
    label: 'Arthashastra',
    badge: '⚔️ Arthashastra',
    desc: '15 Books of Kautilya, Saptanga & 4 Upayas',
  },
  {
    id: 'niti',
    label: 'Chanakya Niti',
    badge: '📜 Chanakya Niti',
    desc: 'Human psychology, deceit and deterrence',
  },
  {
    id: 'upanishad',
    label: 'Upaniṣadic Viveka',
    badge: '🕉️ Upaniṣadic Viveka',
    desc: 'Detachment (Nishkama Karma) & inner sovereignty',
  },
]

const AI_MODELS = [
  {
    id: 'bolt',
    name: 'Chanakya — Brief Counsel',
    short: 'Brief',
    desc: 'Direct counsel for a quick dilemma',
  },
  {
    id: 'lightning',
    name: 'Chanakya — Swift Counsel',
    short: 'Swift',
    desc: 'Balanced depth for everyday strategy',
  },
  {
    id: 'super',
    name: 'Chanakya — Deep Counsel',
    short: 'Deep',
    desc: 'Comprehensive reasoning for a difficult decision',
  },
]

const STRATEGIC_INQUIRIES = [
  'My partner is secretly negotiating behind my back with our competitor. What should I do?',
  'How to negotiate when the adversary holds 90% of the leverage and resources?',
  'What are the 4 Upāyas and how should I apply them in conflict?',
  'How do I detect deceit and test the true loyalty of allies?',
  'Explain Upaniṣadic Viveka (discernment) in high-stakes decisions.',
  'How should a leader overcome betrayal without emotional weakness?',
]

function currentLens(id: string) {
  return TREATISE_LENSES.find((t) => t.id === id) ?? TREATISE_LENSES[0]
}

function currentModel(id: string) {
  return AI_MODELS.find((m) => m.id === id) ?? AI_MODELS[0]
}

function FormattedContent({ content }: { content: string }) {
  const lines = content.split('\n')

  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-ink">
      {lines.map((line, idx) => {
        const trimmed = line.trim()
        if (!trimmed) return <div key={idx} className="h-1.5" />

        if (/^(I|II|III|IV|V)\.\s+/.test(trimmed)) {
          return (
            <div key={idx} className="flex items-center gap-2 pb-1 pt-3">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              <span className="font-serif text-base font-normal tracking-tight text-ink sm:text-lg">
                {trimmed}
              </span>
            </div>
          )
        }

        if (trimmed.startsWith('>')) {
          return (
            <blockquote
              key={idx}
              className="rounded-r-xl border-l-2 border-accent bg-accent-tint py-2.5 pl-4 pr-3 font-serif text-[15px] italic leading-relaxed text-ink-soft"
            >
              {trimmed.replace(/^>\s*/, '')}
            </blockquote>
          )
        }

        if (/^[-*•]\s+/.test(trimmed)) {
          const text = trimmed.replace(/^[-*•]\s+/, '')
          return (
            <div key={idx} className="flex items-start gap-3 pl-1">
              <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-accent" />
              <span className="text-ink/90">{renderBold(text)}</span>
            </div>
          )
        }

        const numbered = trimmed.match(/^(\d+)\.\s+(.*)/)
        if (numbered) {
          return (
            <div key={idx} className="flex items-start gap-3 pl-1">
              <span className="mt-0.5 w-4 shrink-0 text-right font-mono text-xs font-semibold text-accent-deep">
                {numbered[1]}
              </span>
              <span className="text-ink/90">{renderBold(numbered[2])}</span>
            </div>
          )
        }

        return (
          <p key={idx} className="text-ink/90">
            {renderBold(line)}
          </p>
        )
      })}
    </div>
  )
}

function renderBold(text: string) {
  return text.split(/(\*\*.*?\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i} className="font-semibold text-ink">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    )
  )
}

function ChatContent() {
  const searchParams = useSearchParams()
  const { user } = useAuth()
  const uid = user?.uid ?? ''
  const initialFilter = searchParams.get('filter') || 'all'
  const [filter, setFilter] = useState(initialFilter)
  const [selectedModel, setSelectedModel] = useState('bolt')
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState('')

  const endRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const sidebarToggleRef = useRef<HTMLButtonElement>(null)
  const hasAutoFired = useRef(false)
  const migratedRef = useRef(false)
  const loadedFromUrlRef = useRef(false)

  // On desktop screens (>=768px), open sidebar by default; on mobile, keep closed
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      setSidebarOpen(true)
    }
  }, [])

  useEffect(() => {
    if (sidebarRef.current) sidebarRef.current.inert = !sidebarOpen
  }, [sidebarOpen])

  useEffect(() => {
    if (!sidebarOpen || window.innerWidth >= 768) return
    const frame = requestAnimationFrame(() => {
      sidebarRef.current?.querySelector<HTMLButtonElement>('button[aria-label="Close sidebar"]')?.focus()
    })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setSidebarOpen(false)
      sidebarToggleRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [sidebarOpen])

  // Live-load this user's consultations from the Realtime Database.
  // On the first snapshot, migrate any sessions kept in the old localStorage key.
  useEffect(() => {
    if (!uid) return
    const unsubscribe = subscribeSessions(
      uid,
      (list) => {
        setSessions(list)
        if (!migratedRef.current) {
          migratedRef.current = true
          migrateLegacySessions(uid, list)
        }
      },
      () => {
        // Network/permission errors are non-fatal; the UI keeps working unsigned.
      }
    )
    return () => unsubscribe()
  }, [uid])

  // Deep link: /chat?session=<id> opens a saved consultation once it loads.
  useEffect(() => {
    const wanted = searchParams.get('session')
    if (!wanted || loadedFromUrlRef.current) return
    const found = sessions.find((s) => s.id === wanted)
    if (!found) return
    loadedFromUrlRef.current = true
    applySession(found)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, sessions])

  function applySession(s: ChatSession) {
    setCurrentSessionId(s.id)
    setMessages(s.messages ?? [])
    setFilter(s.filter || 'all')
    setSelectedModel(s.model || 'bolt')
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false)
    }
  }

  // Auto-scroll when messages update
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, loading])

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`
    }
  }, [input])

  // Persist the active consultation to the Realtime Database.
  const saveCurrentSession = (
    updatedMsgs: Message[],
    activeFilter = filter,
    activeModel = selectedModel
  ) => {
    if (updatedMsgs.length === 0) return

    const id = currentSessionId || `session_${Date.now()}`
    if (!currentSessionId) setCurrentSessionId(id)

    const session = buildSession(id, updatedMsgs, activeFilter, activeModel)

    setSessions((prev) => {
      const existingIndex = prev.findIndex((s) => s.id === id)
      return existingIndex >= 0
        ? prev.map((s, idx) => (idx === existingIndex ? session : s))
        : [session, ...prev]
    })

    if (uid) saveSessionRemote(uid, session).catch(() => {})
  }

  // Auto-fire prompt from query params if present
  useEffect(() => {
    const urlPrompt = searchParams.get('prompt')
    if (urlPrompt && !hasAutoFired.current && messages.length === 0) {
      hasAutoFired.current = true
      handleSend(urlPrompt)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  function startNewChat() {
    setMessages([])
    setCurrentSessionId(`session_${Date.now()}`)
    setInput('')
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false)
    }
    if (textareaRef.current) textareaRef.current.focus()
  }

  function loadSession(s: ChatSession) {
    applySession(s)
  }

  function deleteSession(e: React.MouseEvent, id: string) {
    e.stopPropagation()
    const sessionTitle = sessions.find((s) => s.id === id)?.title ?? 'this consultation'
    if (!window.confirm(`Delete "${sessionTitle}"? This cannot be undone.`)) return

    setSessions((prev) => prev.filter((s) => s.id !== id))
    if (uid) deleteSessionRemote(uid, id).catch(() => {})
    if (currentSessionId === id) {
      startNewChat()
    }
  }

  async function handleSend(textToSend?: string) {
    const query = (textToSend ?? input).trim()
    if (!query || loading) return

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const userMsg: Message = { role: 'user', content: query, timestamp: now }
    const updatedMessages = [...messages, userMsg]

    setMessages(updatedMessages)
    setInput('')
    if (textareaRef.current) textareaRef.current.style.height = 'auto'
    setLoading(true)

    const t0 = performance.now()
    const assistantIndex = updatedMessages.length

    setMessages((prev) => [
      ...prev,
      { role: 'assistant', content: '', timestamp: now, latency: 'streaming' },
    ])

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMessages,
          filter,
          model: selectedModel,
        }),
      })

      if (!res.ok) {
        const errText = await res.text()
        throw new Error(errText || `Server returned ${res.status}`)
      }

      const reader = res.body?.getReader()
      if (!reader) throw new Error('Streaming connection failed')

      const decoder = new TextDecoder()
      let accumulated = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        accumulated += decoder.decode(value, { stream: true })
        const latency = `${((performance.now() - t0) / 1000).toFixed(1)}s`

        setMessages((prev) => {
          const next = [...prev]
          if (next[assistantIndex]) {
            next[assistantIndex] = { ...next[assistantIndex], content: accumulated, latency }
          }
          return next
        })
      }

      const finalMessages = [
        ...updatedMessages,
        {
          role: 'assistant' as const,
          content: accumulated,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          latency: `${((performance.now() - t0) / 1000).toFixed(1)}s`,
        },
      ]
      saveCurrentSession(finalMessages)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      setMessages((prev) => {
        const next = [...prev]
        if (next[assistantIndex]) {
          next[assistantIndex] = {
            ...next[assistantIndex],
            content: `Counsel interrupted — ${message}`,
            latency: 'error',
          }
        }
        return next
      })
    } finally {
      setLoading(false)
    }
  }

  function copyToClipboard(text: string, idx: number) {
    navigator.clipboard.writeText(text)
    setCopiedIdx(idx)
    setTimeout(() => setCopiedIdx(null), 2000)
  }

  const hasMessages = messages.length > 0
  const activeLensObj = currentLens(filter)
  const activeModelObj = currentModel(selectedModel)

  const filteredSessions = searchQuery.trim()
    ? sessions.filter((s) =>
        s.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : sessions

  return (
    <div className="relative flex h-[calc(100dvh_-_var(--nav-height))] w-full overflow-hidden bg-canvas text-ink">
      {/* =========================================================================
          MOBILE BACKDROP OVERLAY
         ========================================================================= */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-x-0 bottom-0 top-[var(--nav-height)] z-[65] bg-ink/40 backdrop-blur-sm md:hidden"
          aria-hidden="true"
        />
      )}

      {/* =========================================================================
          LEFT SIDEBAR — search + consultation history only
         ========================================================================= */}
      <aside
        ref={sidebarRef}
        aria-label="Consultation history"
        className={`fixed bottom-0 left-0 top-[var(--nav-height)] z-[70] flex flex-col border-r border-ink-line bg-canvas shadow-2xl transition-transform duration-200 ease-expo md:relative md:inset-auto md:z-20 md:h-full md:shadow-none md:translate-x-0 ${
          sidebarOpen
            ? 'translate-x-0 w-72 sm:w-80 md:w-64 lg:w-72 shrink-0'
            : '-translate-x-full md:w-0 md:overflow-hidden md:border-none'
        }`}
      >
        <div className="flex h-full flex-col px-3.5 pt-3.5 pb-[calc(0.875rem_+_env(safe-area-inset-bottom))] md:pb-3.5">
          {/* Header Row: New Consultation CTA + Mobile Close */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={startNewChat}
              className="group flex flex-1 items-center gap-2 rounded-2xl border border-ink-line bg-cream/70 px-4 py-2.5 text-xs font-medium text-ink shadow-xs transition-[background-color,border-color] duration-150 ease-out hover:border-accent/40 hover:bg-cream"
            >
              <span className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-canvas">
                  <IconPlus width={12} height={12} />
                </span>
                <span>New consultation</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-ink-line bg-canvas text-ink-soft transition-colors duration-150 hover:text-ink md:hidden"
              title="Close sidebar"
            >
              <IconClose width={16} height={16} />
            </button>
          </div>

          {/* Search history */}
          <div className="mt-4">
            <div className="group flex items-center gap-2 rounded-xl border border-ink-line bg-cream/60 px-3 py-2 transition-colors duration-150 focus-within:border-accent/40 focus-within:bg-cream">
              <IconSearch width={14} height={14} className="shrink-0 text-ink-faint" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search consultations…"
                className="min-w-0 flex-1 bg-transparent text-xs text-ink placeholder:text-ink-faint focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-faint transition-colors duration-150 hover:bg-cream hover:text-ink"
                >
                  <IconClose width={12} height={12} />
                </button>
              )}
            </div>
          </div>

          {/* Recent Consultations / Chat History */}
          <div className="mt-4 flex-1 overflow-y-auto">
            <div className="px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
              {searchQuery ? `Results (${filteredSessions.length})` : 'Recent Consultations'}
            </div>
            <div className="mt-2 space-y-1">
              {filteredSessions.length === 0 ? (
                <div className="px-2 py-3 text-left text-xs text-ink-faint italic">
                  {searchQuery
                    ? 'No consultations match your search.'
                    : 'No previous sessions yet. Ask your first counsel above.'}
                </div>
              ) : (
                filteredSessions.map((s) => {
                  const isActive = currentSessionId === s.id
                  return (
                    <div
                      key={s.id}
                      className={`group flex items-center rounded-xl transition-[background-color,border-color,color] duration-150 ${
                        isActive
                          ? 'border border-accent/20 bg-accent-tint text-ink font-medium'
                          : 'text-ink-soft hover:bg-cream/70 hover:text-ink'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => loadSession(s)}
                        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                      >
                        <IconMessageSquare
                          width={13}
                          height={13}
                          className={`shrink-0 ${isActive ? 'text-accent-deep' : 'text-ink-faint'}`}
                        />
                        <span className="truncate">{s.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => deleteSession(e, s.id)}
                        aria-label={`Delete consultation: ${s.title}`}
                        className="mr-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-faint transition-colors duration-150 hover:bg-accent-tint hover:text-accent-deep focus-visible:bg-accent-tint focus-visible:text-accent-deep"
                        title="Delete session"
                      >
                        <IconTrash width={14} height={14} />
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Sidebar Footer */}
          <div className="border-t border-ink-line pt-3 text-[11px] text-ink-faint">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Chanakya’s Council
              </span>
              <span className="font-mono text-[10px]">v1.1</span>
            </div>
          </div>
        </div>
      </aside>

      {/* =========================================================================
          MAIN CHAT PANEL (Claude-Style Central Reading & Conversation)
         ========================================================================= */}
      <div className="relative flex flex-1 flex-col overflow-hidden bg-canvas w-full">
        {/* Top Header Bar inside Chat View */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-ink-line/70 bg-canvas/70 px-3 sm:px-4 backdrop-blur-xl">
          <div className="flex items-center gap-2 min-w-0">
            <button
              ref={sidebarToggleRef}
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
              aria-expanded={sidebarOpen}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-ink-line bg-canvas/60 text-ink-soft transition-colors duration-150 hover:border-accent/40 hover:text-ink sm:h-8 sm:w-8"
              title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            >
              <IconSidebar width={16} height={16} />
            </button>
            <span className="hidden items-center gap-1.5 rounded-full border border-ink-line/70 bg-canvas/60 px-2.5 py-1 text-[11px] text-ink-soft sm:inline-flex">
              <IconBolt width={11} height={11} className="text-accent" />
              {activeModelObj.name}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasMessages && (
              <button
                type="button"
                onClick={startNewChat}
                aria-label="Start a new consultation"
                className="inline-flex min-h-10 items-center gap-1 rounded-full border border-ink-line bg-canvas/60 px-3 py-1 text-xs text-ink-soft transition-colors duration-150 hover:border-accent/30 hover:text-ink sm:min-h-0 sm:px-3 sm:py-1.5"
              >
                <IconPlus width={12} height={12} />
                <span className="hidden sm:inline">New</span>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Conversation Stage */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6 pb-36 sm:pb-48">
          <div className="mx-auto w-full max-w-3xl">
            {!hasMessages ? (
              /* Empty State — static model emblem */
              <div className="py-8 sm:py-20 text-center">
                <div
                  aria-hidden="true"
                  className="relative mx-auto mb-5 flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28"
                >
                  <span className="absolute inset-0 rounded-full border border-accent/15" />
                  <span className="absolute inset-2.5 rounded-full border border-dashed border-ink-line" />
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full border-2 border-canvas bg-accent shadow-xs" />
                  <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-ink-line bg-gradient-to-br from-cream to-accent-tint shadow-soft sm:h-16 sm:w-16">
                    <span className="font-serif text-2xl font-bold text-accent-deep sm:text-3xl">चा</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-soft sm:text-[11px]">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  <span>Kautilya’s Chamber</span>
                  <span className="text-ink-faint" aria-hidden="true">·</span>
                  <span>Strategic counsel</span>
                </div>

                <h1 className="mt-4 font-serif text-2xl font-normal tracking-tight text-ink sm:text-4xl">
                  Consult Acharya Chanakya
                </h1>
                <p className="mt-2.5 sm:mt-3 max-w-md mx-auto text-xs sm:text-sm text-ink-soft leading-relaxed px-2">
                  Strategic counsel synthesized from the Arthashastra, Chanakya Niti, and Upanishads.
                  Select a dilemma below or pose your inquiry directly.
                </p>

                {/* Quick Dilemma Cards */}
                <div className="mt-8 sm:mt-10 grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-left">
                  {STRATEGIC_INQUIRIES.map((prompt, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="group flex items-start gap-3 rounded-2xl border border-ink-line bg-canvas p-3.5 text-xs leading-relaxed text-ink-soft transition-[border-color,color,box-shadow] duration-150 ease-out hover:border-accent/40 hover:text-ink hover:shadow-soft sm:p-4"
                    >
                      <IconArrowRight
                        width={14}
                        height={14}
                        className="mt-0.5 shrink-0 text-accent transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                      />
                      <span>{prompt}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Message Thread */
              <div className="space-y-5 sm:space-y-7">
                {messages.map((m, i) => {
                  const isUser = m.role === 'user'
                  return (
                    <div
                      key={i}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div className="mb-1.5 sm:mb-2 flex items-center gap-2 px-1 text-xs text-ink-faint">
                        {!isUser ? (
                          <>
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white">
                              <Chakra width={13} height={13} />
                            </span>
                            <span className="font-medium text-ink">Acharya Chanakya</span>
                            {m.latency && (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                                  m.latency === 'error'
                                    ? 'border-accent/30 bg-accent-tint text-accent-deep'
                                    : 'border-ink-line bg-cream text-ink-soft'
                                }`}
                              >
                                {m.latency !== 'error' && <IconBolt width={10} height={10} />}
                                {m.latency}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="font-medium text-ink-soft">You</span>
                        )}
                        {m.timestamp && <span className="text-[11px] text-ink-faint">· {m.timestamp}</span>}
                      </div>

                      <div
                        className={`max-w-[92%] sm:max-w-[85%] rounded-2xl sm:rounded-3xl px-4 py-3 sm:px-6 sm:py-4 shadow-sm ${
                          isUser
                            ? 'rounded-tr-lg bg-ink text-canvas'
                            : 'rounded-tl-lg border border-ink-line bg-canvas w-full sm:w-auto'
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap text-sm sm:text-[15px] leading-relaxed break-words">{m.content}</p>
                        ) : m.content ? (
                          <div className="break-words">
                            <FormattedContent content={m.content} />
                          </div>
                        ) : (
                          <div className="flex items-center gap-2.5 text-sm text-ink-soft">
                            <span className="flex gap-1">
                              {[0, 150, 300].map((d) => (
                                <span
                                  key={d}
                                  className="h-1.5 w-1.5 animate-dot-bounce rounded-full bg-accent"
                                  style={{ animationDelay: `${d}ms` }}
                                />
                              ))}
                            </span>
                            <span>Consulting the treatises…</span>
                          </div>
                        )}

                        {!isUser && m.content && (
                          <div className="mt-4 flex items-center justify-between gap-3 border-t border-ink-line pt-3">
                            <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-faint truncate">
                              <IconCheck width={12} height={12} className="text-accent-deep shrink-0" />
                              <span className="truncate">{activeLensObj.label} lens</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(m.content, i)}
                              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-ink-line bg-cream px-2.5 py-1 text-[11px] text-ink-soft transition-colors duration-150 hover:text-ink sm:min-h-0"
                            >
                              {copiedIdx === i ? (
                                <>
                                  <IconCheck width={13} height={13} className="text-accent-deep" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <IconCopy width={13} height={13} />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            <div ref={endRef} className="scroll-mb-36 sm:scroll-mb-40" />
          </div>
        </div>

        {/* =========================================================================
            CLAUDE-STYLE FLOATING COMPOSER AT BOTTOM (Mobile responsive)
           ========================================================================= */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[60] bg-gradient-to-t from-canvas via-canvas/95 to-transparent px-2.5 pt-5 pb-[calc(0.625rem_+_env(safe-area-inset-bottom))] sm:px-4 sm:pt-10 sm:pb-[calc(1.5rem_+_env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto mx-auto w-full max-w-3xl">
            <div className="rounded-2xl border border-ink-line bg-canvas/80 p-1.5 shadow-soft backdrop-blur-xl transition-[border-color,box-shadow] duration-200 ease-out focus-within:border-accent/45 focus-within:shadow-glow sm:rounded-3xl sm:p-2.5">
              <div className="flex items-end gap-1.5 sm:gap-2 px-1">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleSend()
                    }
                  }}
                  placeholder="Ask Chanakya anything — statecraft, negotiation…"
                  aria-label="Message Chanakya"
                  disabled={loading}
                  rows={1}
                  className="max-h-36 flex-1 min-w-0 resize-none bg-transparent px-2.5 py-2 text-base leading-normal text-ink placeholder:text-ink-faint focus:outline-none focus:ring-0 sm:max-h-40 sm:px-3"
                />
                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={loading || !input.trim()}
                  className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-medium text-canvas shadow-sm transition-[background-color,box-shadow,opacity] duration-150 ease-out hover:shadow-lift disabled:pointer-events-none disabled:opacity-25 sm:min-h-0 sm:px-5 sm:py-2.5 sm:text-sm"
                >
                  <IconSend width={14} height={14} />
                  <span>Ask</span>
                </button>
              </div>

              {/* Bottom bar inside composer: Treatise lens + three-model switcher */}
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-1 sm:px-2 pb-0.5 pt-1.5 sm:pt-2 border-t border-ink-line/50">
                <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  {/* Treatise Lens Pill Dropdown */}
                  <div className="relative group shrink-0">
                    <select
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                      aria-label="Treatise lens"
                      className="max-w-[130px] min-h-10 cursor-pointer appearance-none truncate rounded-full border border-ink-line bg-canvas/60 pl-2.5 pr-6 py-0.5 text-[11px] font-medium text-ink-soft transition-colors duration-150 hover:border-accent/40 hover:text-ink sm:min-h-0 sm:max-w-none sm:pl-3 sm:pr-7 sm:py-1 sm:text-xs"
                    >
                      {TREATISE_LENSES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <IconChevronRight
                      width={11}
                      height={11}
                      className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rotate-90 text-ink-faint"
                    />
                  </div>

                  {/* Three-model segmented switcher */}
                  <div
                    role="group"
                    aria-label="Counsel depth"
                    className="flex shrink-0 items-center gap-0.5 rounded-full border border-ink-line bg-cream/60 p-0.5"
                  >
                    {AI_MODELS.map((m) => {
                      const active = selectedModel === m.id
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSelectedModel(m.id)}
                          aria-pressed={active}
                          title={m.desc}
                          className={`min-h-10 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-[background-color,color,box-shadow] duration-150 ease-out sm:min-h-0 sm:px-3 sm:py-1 sm:text-xs ${
                            active
                              ? 'bg-accent text-white shadow-xs'
                              : 'text-ink-soft hover:text-ink'
                          }`}
                        >
                          {m.short}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <span className="hidden items-center gap-1.5 text-[11px] text-ink-faint lg:flex shrink-0">
                  <span className="h-1 w-1 rounded-full bg-accent" />
                  Enter ↵ to send · sub-second streaming
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ChatPage() {
  return (
    <div className="relative flex flex-1 flex-col bg-canvas text-ink">
      <SignInGate>
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center py-24 text-sm text-ink-soft">
              Loading Chanakya counsel…
            </div>
          }
        >
          <ChatContent />
        </Suspense>
      </SignInGate>
    </div>
  )
}
