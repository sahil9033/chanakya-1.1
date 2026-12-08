'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import Footer from '../components/Footer'
import SignInGate from '../components/SignInGate'
import { useAuth } from '../../lib/AuthContext'
import { subscribeSessions, deleteSession, type ChatSession } from '../../lib/chatStore'
import {
  Chakra,
  IconArrowUpRight,
  IconMessageSquare,
  IconSignOut,
  IconSpark,
  IconTarget,
  IconTrash,
} from '../components/Icons'

function formatDate(value?: string | number) {
  if (!value) return '—'
  const d = typeof value === 'number' ? new Date(value) : new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function providerLabel(providerId?: string) {
  if (!providerId) return 'Account'
  if (providerId === 'google.com') return 'Google'
  return providerId.replace('.com', '')
}

function messageCountLabel(count: number) {
  return `${count} ${count === 1 ? 'message' : 'messages'}`
}

function AccountContent() {
  const { user, signOut } = useAuth()
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const uid = user?.uid ?? ''

  useEffect(() => {
    if (!uid) return
    return subscribeSessions(uid, setSessions)
  }, [uid])

  const totalMessages = sessions.reduce((n, s) => n + (s.messages?.length ?? 0), 0)
  const totalQuestions = sessions.reduce(
    (n, s) => n + (s.messages?.filter((m) => m.role === 'user').length ?? 0),
    0
  )

  const initial = (user?.displayName?.[0] ?? user?.email?.[0] ?? 'S').toUpperCase()
  const provider = providerLabel(user?.providerData?.[0]?.providerId)

  const stats = [
    { label: 'Consultations', value: sessions.length, icon: <IconMessageSquare width={16} height={16} /> },
    { label: 'Questions asked', value: totalQuestions, icon: <IconTarget width={16} height={16} /> },
    { label: 'Messages', value: totalMessages, icon: <IconSpark width={16} height={16} /> },
  ]

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this saved consultation? This cannot be undone.')) return
    setSessions((prev) => prev.filter((s) => s.id !== id))
    if (uid) deleteSession(uid, id).catch(() => {})
  }

  return (
    <div className="relative isolate mx-auto w-full max-w-4xl pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] py-10 sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:py-14">
      <div className="mesh" aria-hidden="true">
        <span className="mesh-layer mesh-a" />
      </div>

      {/* Header */}
      <div className="relative animate-fade-in">
        <span className="inline-flex items-center gap-2 rounded-full border border-ink-line bg-cream px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-ink-soft">
          <Chakra width={13} height={13} className="text-accent" />
          Your account
        </span>

        <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-ink-line bg-ink text-2xl font-medium text-canvas">
            {user?.photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.photoURL} alt="" width={64} height={64} className="h-16 w-16 object-cover" />
            ) : (
              initial
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h1
              className="truncate font-serif text-3xl leading-tight tracking-tight text-ink sm:text-4xl"
              title={user?.displayName ?? 'Strategist'}
            >
              {user?.displayName ?? 'Strategist'}
            </h1>
            <p className="mt-1 truncate text-sm text-ink-soft" title={user?.email ?? '—'}>
              {user?.email ?? '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="relative mt-7 grid grid-cols-3 gap-2 sm:mt-8 sm:gap-3">
        {stats.map((s) => (
          <div
            key={s.label}
            className="min-w-0 rounded-2xl border border-ink-line bg-canvas p-3 shadow-xs transition-colors duration-150 hover:border-accent/40 sm:p-5"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-cream text-accent-deep sm:h-8 sm:w-8 sm:rounded-xl">
              {s.icon}
            </span>
            <div className="mt-2 truncate font-serif text-2xl leading-none tracking-tight text-ink sm:mt-3 sm:text-3xl" title={String(s.value)}>
              {s.value}
            </div>
            <div className="mt-1 break-words text-[10px] font-semibold uppercase leading-tight tracking-[0.06em] text-ink-faint [overflow-wrap:anywhere] sm:mt-0.5 sm:text-xs sm:tracking-[0.1em]">
              {s.label}
            </div>
          </div>
        ))}
      </div>

      {/* Details + History */}
      <div className="relative mt-8 grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Profile details */}
        <div className="min-w-0 lg:col-span-2">
          <div className="min-w-0 rounded-2xl border border-ink-line bg-canvas p-4 shadow-xs sm:p-5">
            <h2 className="font-serif text-xl tracking-tight text-ink">Profile</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="shrink-0 text-ink-faint">Name</dt>
                <dd className="min-w-0 truncate text-right text-ink" title={user?.displayName ?? '—'}>
                  {user?.displayName ?? '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="shrink-0 text-ink-faint">Email</dt>
                <dd className="min-w-0 truncate text-right text-ink" title={user?.email ?? '—'}>
                  {user?.email ?? '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="shrink-0 text-ink-faint">Signed in with</dt>
                <dd className="min-w-0 truncate text-right text-ink" title={provider}>{provider}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="shrink-0 text-ink-faint">Member since</dt>
                <dd className="min-w-0 truncate text-right text-ink" title={formatDate(user?.metadata?.creationTime)}>
                  {formatDate(user?.metadata?.creationTime)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="shrink-0 text-ink-faint">Last sign-in</dt>
                <dd className="min-w-0 truncate text-right text-ink" title={formatDate(user?.metadata?.lastSignInTime)}>
                  {formatDate(user?.metadata?.lastSignInTime)}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => signOut()}
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-ink-line bg-canvas px-4 py-2.5 text-sm font-medium text-ink-soft transition-colors duration-150 hover:bg-cream hover:text-ink"
            >
              <IconSignOut width={15} height={15} />
              Sign out
            </button>
          </div>
        </div>

        {/* Saved consultations */}
        <div className="lg:col-span-3">
          <div className="min-w-0 rounded-2xl border border-ink-line bg-canvas p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="min-w-0 break-words font-serif text-xl tracking-tight text-ink [overflow-wrap:anywhere]">Saved consultations</h2>
              <span className="shrink-0 rounded-full border border-ink-line bg-cream px-2.5 py-0.5 text-[11px] text-ink-soft">
                {sessions.length}
              </span>
            </div>

            <div className="mt-4 space-y-2">
              {sessions.length === 0 ? (
                <div className="flex min-h-44 flex-col items-center justify-center rounded-2xl border border-dashed border-ink-line bg-cream/40 px-4 py-7 text-center">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-ink-line bg-canvas text-accent-deep">
                    <IconMessageSquare width={18} height={18} />
                  </span>
                  <p className="mt-3 text-sm font-medium text-ink">No consultations yet.</p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-faint">
                    Your saved conversations will appear here for easy reference.
                  </p>
                  <Link
                    href="/chat"
                    className="mt-4 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-ink-line bg-canvas px-4 py-2 text-xs font-medium text-accent-deep transition-colors duration-150 hover:border-accent/40 hover:bg-accent-tint"
                  >
                    Ask your first question.
                    <IconArrowUpRight width={14} height={14} />
                  </Link>
                </div>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className="group flex min-w-0 items-center justify-between gap-2 rounded-xl border border-ink-line/60 bg-cream/40 px-3 py-2.5 transition-[border-color,background-color] duration-150 hover:border-accent/40 hover:bg-cream/70 sm:gap-3 sm:px-3.5 sm:py-3"
                  >
                    <Link href={`/chat?session=${s.id}`} className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink-faint">
                        <IconMessageSquare width={14} height={14} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink" title={s.title}>{s.title}</span>
                        <span className="block truncate text-[11px] text-ink-faint" title={`${messageCountLabel(s.messages?.length ?? 0)} · ${formatDate(s.updatedAt)}`}>
                          {messageCountLabel(s.messages?.length ?? 0)} · {formatDate(s.updatedAt)}
                        </span>
                      </span>
                    </Link>
                    <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
                      <Link
                        href={`/chat?session=${s.id}`}
                        aria-label={`Open consultation: ${s.title}`}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-faint transition-colors duration-150 hover:text-ink sm:h-8 sm:w-8"
                      >
                        <IconArrowUpRight width={15} height={15} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(s.id)}
                        aria-label={`Delete consultation: ${s.title}`}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-faint transition-colors duration-150 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300 sm:h-8 sm:w-8"
                      >
                        <IconTrash width={14} height={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function AccountPage() {
  return (
    <div className="relative flex flex-1 flex-col bg-canvas text-ink">
      <SignInGate>
        <AccountContent />
      </SignInGate>
      <Footer />
    </div>
  )
}
