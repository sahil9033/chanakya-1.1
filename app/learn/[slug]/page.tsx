import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import Script from 'next/script'
import AdSlot from '../../components/AdSlot'
import Footer from '../../components/Footer'
import Reveal from '../../components/Reveal'
import { IconArrowRight } from '../../components/Icons'
import { LEARN_ARTICLES, getArticle, type LearnBlock } from '../../../lib/learn'

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vedhh-ai.workers.dev'
).replace(/\/$/, '')

export function generateStaticParams() {
  return LEARN_ARTICLES.map((a) => ({ slug: a.slug }))
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const article = getArticle(params.slug)
  if (!article) return { title: 'Guide not found' }

  const url = `${SITE_URL}/learn/${article.slug}`
  return {
    title: article.metaTitle,
    description: article.description,
    alternates: { canonical: `/learn/${article.slug}` },
    openGraph: {
      type: 'article',
      title: article.metaTitle,
      description: article.description,
      url,
      publishedTime: article.updated,
      modifiedTime: article.updated,
      images: [
        {
          url: '/opengraph-image',
          width: 1200,
          height: 630,
          alt: article.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.metaTitle,
      description: article.description,
      images: ['/opengraph-image'],
    },
  }
}

const TOC_SCRIPT = `
(function () {
  if (window.__vedhhArticleToc) return;
  window.__vedhhArticleToc = true;

  var frame = 0;
  function setActive() {
    frame = 0;
    var links = Array.from(document.querySelectorAll('[data-toc-link]'));
    if (!links.length) return;

    var headings = links
      .map(function (link) {
        return document.getElementById(link.getAttribute('data-toc-link'));
      })
      .filter(Boolean);
    if (!headings.length) return;

    var header = document.querySelector('.site-header');
    var offset = (header ? header.getBoundingClientRect().height : 64) + 32;
    var current = headings[0].id;

    for (var i = 0; i < headings.length; i += 1) {
      if (headings[i].getBoundingClientRect().top <= offset) current = headings[i].id;
    }

    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      current = headings[headings.length - 1].id;
    }

    links.forEach(function (link) {
      var active = link.getAttribute('data-toc-link') === current;
      link.toggleAttribute('data-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function scheduleUpdate() {
    if (frame) return;
    frame = window.requestAnimationFrame(setActive);
  }

  setActive();
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('hashchange', scheduleUpdate);

  var main = document.getElementById('main-content');
  if (main && 'MutationObserver' in window) {
    new MutationObserver(scheduleUpdate).observe(main, { childList: true, subtree: true });
  }
})();
`

function headingId(heading: string, index: number) {
  const slug = heading
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return `section-${index + 1}-${slug}`
}

function BlockRenderer({ block }: { block: LearnBlock }) {
  if (block.kind === 'list') {
    return (
      <ul className="mt-5 space-y-3">
        {block.items.map((item, i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="mt-[10px] h-1 w-1 shrink-0 rounded-full bg-accent" />
            <span className="text-pretty text-[15px] leading-7 text-ink-soft">{item}</span>
          </li>
        ))}
      </ul>
    )
  }

  if (block.kind === 'quote') {
    return (
      <figure className="mt-6 rounded-2xl border-l-2 border-accent/40 bg-cream px-5 py-5 sm:px-6">
        <blockquote className="text-balance font-serif text-xl italic leading-relaxed text-ink">
          &ldquo;{block.text}&rdquo;
        </blockquote>
        {block.cite && (
          <figcaption className="mt-3 text-[12px] uppercase tracking-[0.12em] text-ink-faint">
            {block.cite}
          </figcaption>
        )}
      </figure>
    )
  }

  return (
    <p className="mt-5 text-pretty text-base leading-7 text-ink-soft">{block.text}</p>
  )
}

export default function LearnArticlePage({ params }: { params: { slug: string } }) {
  const article = getArticle(params.slug)
  if (!article) notFound()

  const url = `${SITE_URL}/learn/${article.slug}`
  const related = article.related
    .map((slug) => getArticle(slug))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))

  const JSON_LD = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        '@id': `${url}/#article`,
        headline: article.title,
        description: article.description,
        url,
        datePublished: article.updated,
        dateModified: article.updated,
        inLanguage: 'en',
        author: {
          '@type': 'Person',
          name: 'Sahil Dadaso Patil',
          url: 'https://www.linkedin.com/in/sahil-dadaso-patil/',
        },
        publisher: { '@type': 'Organization', name: 'Vedhh AI', url: SITE_URL },
        isPartOf: { '@type': 'WebSite', name: 'Vedhh AI', url: SITE_URL },
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}/#faq`,
        mainEntity: article.faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Learn', item: `${SITE_URL}/learn` },
          { '@type': 'ListItem', position: 3, name: article.title, item: url },
        ],
      },
    ],
  }

  return (
    <div className="relative flex flex-1 flex-col bg-canvas text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Script id={`article-toc-${article.slug}`} strategy="afterInteractive">
        {TOC_SCRIPT}
      </Script>

      {/* Header */}
      <section className="relative isolate overflow-hidden border-b border-ink-line">
        <div className="mesh opacity-70 dark:opacity-50" aria-hidden="true">
          <span className="mesh-layer mesh-c" />
        </div>
        <div className="relative mx-auto grid w-full max-w-[68ch] px-4 py-14 sm:px-6 sm:py-20 lg:max-w-6xl lg:grid-cols-[15rem_minmax(0,68ch)] lg:justify-center lg:gap-12 xl:gap-16">
          <div aria-hidden="true" className="hidden lg:block" />
          <div className="min-w-0">
            <Reveal>
              <nav
                aria-label="Breadcrumb"
                className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-faint"
              >
                <Link
                  href="/learn"
                  className="-ml-2 inline-flex min-h-10 items-center rounded px-2 transition-colors duration-200 hover:text-ink"
                >
                  Learn
                </Link>
                <span aria-hidden="true">/</span>
                <span className="eyebrow">{article.kicker}</span>
              </nav>
            </Reveal>
            <Reveal delay={80}>
              <h1 className="mt-5 text-balance font-serif text-4xl leading-[1.08] tracking-tightest text-ink sm:text-5xl">
                {article.title}
              </h1>
            </Reveal>
            <Reveal delay={140}>
              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px] tabular-nums text-ink-faint">
                <span>{article.readMinutes} min read</span>
                <span aria-hidden="true">·</span>
                <time dateTime={article.updated}>
                  Updated{' '}
                  {new Date(article.updated).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </time>
              </div>
            </Reveal>
            <Reveal delay={180}>
              <p className="mt-6 text-pretty text-lg leading-8 text-ink-soft">{article.intro}</p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Body */}
      <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[15rem_minmax(0,68ch)] lg:justify-center lg:gap-12 lg:py-20 xl:gap-16">
        <aside className="hidden lg:block">
          <nav
            aria-label="On this page"
            className="sticky top-[calc(var(--nav-height)_+_1.5rem)] max-h-[calc(100dvh_-_var(--nav-height)_-_3rem)] overflow-y-auto pr-2"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
              On this page
            </p>
            <ol className="mt-4 space-y-1 border-l border-ink-line">
              {article.sections.map((section, i) => {
                const id = headingId(section.heading, i)
                return (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      data-toc-link={id}
                      data-active={i === 0 ? '' : undefined}
                      aria-current={i === 0 ? 'location' : undefined}
                      className="-ml-px flex min-h-10 items-start gap-3 rounded-r-lg border-l-2 border-transparent px-3 py-2 text-[13px] leading-5 text-ink-soft transition-[background-color,border-color,color] duration-200 hover:bg-cream/70 hover:text-ink data-[active]:border-accent data-[active]:bg-accent-tint/50 data-[active]:font-medium data-[active]:text-accent-deep"
                    >
                      <span className="mt-px font-mono text-[10px] tabular-nums text-ink-faint">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0">{section.heading}</span>
                    </a>
                  </li>
                )
              })}
              <li>
                <a
                  href="#faq"
                  data-toc-link="faq"
                  className="-ml-px flex min-h-10 items-start gap-3 rounded-r-lg border-l-2 border-transparent px-3 py-2 text-[13px] leading-5 text-ink-soft transition-[background-color,border-color,color] duration-200 hover:bg-cream/70 hover:text-ink data-[active]:border-accent data-[active]:bg-accent-tint/50 data-[active]:font-medium data-[active]:text-accent-deep"
                >
                  <span className="mt-px font-mono text-[10px] tabular-nums text-ink-faint">
                    {String(article.sections.length + 1).padStart(2, '0')}
                  </span>
                  <span>Frequently asked questions</span>
                </a>
              </li>
            </ol>
          </nav>
        </aside>

        <article className="mx-auto w-full min-w-0 max-w-[68ch] lg:mx-0 lg:max-w-none">
          {article.sections.map((section, i) => (
            <Reveal
              key={headingId(section.heading, i)}
              className={i === article.sections.length - 1 ? '' : 'mb-12'}
            >
              <section>
                <h2
                  id={headingId(section.heading, i)}
                  className="font-serif text-2xl leading-[1.2] tracking-tight text-ink sm:text-3xl"
                >
                  {section.heading}
                </h2>
                {section.blocks.map((block, j) => (
                  <BlockRenderer key={j} block={block} />
                ))}
              </section>
            </Reveal>
          ))}

          {/* Sponsored */}
          <AdSlot className="mt-14" />

          {/* FAQ */}
          <Reveal className="mt-14">
            <section className="rounded-3xl border border-ink-line bg-cream p-6 sm:p-8">
              <h2
                id="faq"
                className="font-serif text-2xl leading-[1.2] tracking-tight text-ink sm:text-3xl"
              >
                Frequently asked questions
              </h2>
              <dl className="mt-6 divide-y divide-ink-line">
                {article.faq.map((f, i) => (
                  <div key={i} className="py-5 first:pt-0 last:pb-0">
                    <dt className="text-base font-semibold leading-6 text-ink">{f.q}</dt>
                    <dd className="mt-2 text-pretty text-[15px] leading-7 text-ink-soft">{f.a}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </Reveal>

          {/* CTA */}
          <Reveal className="mt-8">
            <div className="spot rounded-3xl border border-ink-line bg-canvas p-6 shadow-soft sm:p-8">
              <p className="text-pretty text-base leading-7 text-ink-soft">{article.cta.blurb}</p>
              <Link
                href={article.cta.href}
                className="group mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 py-3 text-[13px] font-medium text-canvas shadow-sm transition-[background-color,box-shadow] duration-200 hover:bg-ink/90 hover:shadow-soft"
              >
                {article.cta.label}
                <IconArrowRight
                  width={15}
                  height={15}
                  className="shrink-0 text-accent transition-transform duration-200 ease-out group-hover:translate-x-1"
                />
              </Link>
            </div>
          </Reveal>

          {/* Related */}
          {related.length > 0 && (
            <Reveal className="mt-14">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                Keep reading
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {related.map((r) => (
                  <Link
                    key={r.slug}
                    href={`/learn/${r.slug}`}
                    className="spot group flex h-full min-w-0 flex-col rounded-2xl border border-ink-line bg-canvas p-5 transition-[background-color,border-color,box-shadow] duration-200 ease-out hover:border-accent/30 hover:bg-cream/50 hover:shadow-soft focus-visible:border-accent/40"
                  >
                    <span className="eyebrow">{r.kicker}</span>
                    <span className="mt-3 text-balance font-serif text-lg leading-[1.25] tracking-tight text-ink">
                      {r.title}
                    </span>
                    <span className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-[12px] font-medium text-accent-deep">
                      Read
                      <IconArrowRight
                        width={14}
                        height={14}
                        className="shrink-0 transition-transform duration-200 ease-out group-hover:translate-x-1"
                      />
                    </span>
                  </Link>
                ))}
              </div>
            </Reveal>
          )}

          <Reveal className="mt-12">
            <Link
              href="/learn"
              className="inline-flex min-h-10 items-center gap-1.5 rounded text-sm text-ink-soft transition-colors duration-200 hover:text-ink"
            >
              <IconArrowRight width={14} height={14} className="rotate-180" />
              All guides
            </Link>
          </Reveal>
        </article>
      </div>

      <Footer />
    </div>
  )
}
