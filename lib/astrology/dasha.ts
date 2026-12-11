import { DASHA_SEQUENCE, type PlanetKey } from './constants'
import { wrapLongitude, NAKSHATRA_SPAN } from './chart'

/**
 * CONVENTION (spec §10h): Vimshottari dasha uses a 1-year length of exactly
 * 365.25 days (the Julian year). This matches Jagannatha Hora / AstroSage's
 * default. Using 360 days would push dates off by weeks. Keep this single
 * constant so every period (maha/antar/pratyantar) shares one definition.
 */
export const DASHA_YEAR_DAYS = 365.25
const DAY_MS = 86_400_000
const YEAR_MS = DASHA_YEAR_DAYS * DAY_MS

export interface DashaPeriod {
  mahadasha: PlanetKey
  antardasha: PlanetKey
  start: Date
  end: Date
}

export interface PratyantarPeriod {
  mahadasha: PlanetKey
  antardasha: PlanetKey
  pratyantardasha: PlanetKey
  start: Date
  end: Date
}

export interface CurrentDasha {
  mahadasha: PlanetKey
  antardasha: PlanetKey
  pratyantardasha: PlanetKey
  mahadashaStart: Date
  mahadashaEnd: Date
  antardashaStart: Date
  antardashaEnd: Date
  pratyantardashaStart: Date
  pratyantardashaEnd: Date
  remainingMahadashaYears: number
}

/**
 * Vimshottari dasha start at birth.
 * The mahadasha running at birth is set by the Moon's nakshatra lord (spec §10a).
 * Elapsed fraction = position of the Moon inside its nakshatra / nakshatra span.
 */
function birthDashaState(moonLongitude: number, birthDate: Date) {
  const moonLon = wrapLongitude(moonLongitude)
  const nakIndex = Math.floor(moonLon / NAKSHATRA_SPAN)
  const lordIndex = nakIndex % 9
  const nakshatraStart = nakIndex * NAKSHATRA_SPAN
  const withinNak = moonLon - nakshatraStart
  const fraction = withinNak / NAKSHATRA_SPAN

  const dasha = DASHA_SEQUENCE[lordIndex]
  const elapsedYears = fraction * dasha.years // spec §10d
  const dashaStart = new Date(birthDate.getTime() - elapsedYears * YEAR_MS)
  return { dashaStart, startIndex: lordIndex, balanceYears: (1 - fraction) * dasha.years }
}

/** All mahadasha periods from birth for the full 120-year cycle. */
export function mahadashas(moonLongitude: number, birthDate: Date) {
  const { dashaStart, startIndex } = birthDashaState(moonLongitude, birthDate)
  const periods: { lord: PlanetKey; start: Date; end: Date }[] = []
  let cursor = dashaStart
  for (let i = 0; i < 9; i++) {
    const d = DASHA_SEQUENCE[(startIndex + i) % 9]
    const end = new Date(cursor.getTime() + d.years * YEAR_MS)
    periods.push({ lord: d.lord, start: new Date(cursor), end })
    cursor = end
  }
  return periods
}

/** Antardasha list within a mahadasha (spec §10f). */
export function antardashas(mahaLord: PlanetKey, mahaStart: Date, mahaYears: number): DashaPeriod[] {
  const mahaIdx = DASHA_SEQUENCE.findIndex((d) => d.lord === mahaLord)
  const out: DashaPeriod[] = []
  let cursor = mahaStart
  for (let i = 0; i < 9; i++) {
    const sub = DASHA_SEQUENCE[(mahaIdx + i) % 9]
    const years = (sub.years / 120) * mahaYears
    const end = new Date(cursor.getTime() + years * YEAR_MS)
    out.push({
      mahadasha: mahaLord,
      antardasha: sub.lord,
      start: new Date(cursor),
      end,
    })
    cursor = end
  }
  return out
}

/** Pratyantardasha list inside an antardasha (spec §10g). */
export function pratyantardashas(
  mahaLord: PlanetKey,
  antarLord: PlanetKey,
  antarStart: Date,
  antarYears: number
): PratyantarPeriod[] {
  const antarIdx = DASHA_SEQUENCE.findIndex((d) => d.lord === antarLord)
  const out: PratyantarPeriod[] = []
  let cursor = antarStart
  for (let i = 0; i < 9; i++) {
    const sub = DASHA_SEQUENCE[(antarIdx + i) % 9]
    const years = (sub.years / 120) * antarYears
    const end = new Date(cursor.getTime() + years * YEAR_MS)
    out.push({
      mahadasha: mahaLord,
      antardasha: antarLord,
      pratyantardasha: sub.lord,
      start: new Date(cursor),
      end,
    })
    cursor = end
  }
  return out
}

export function currentDasha(
  moonLongitude: number,
  birthDate: Date,
  at: Date = new Date()
): CurrentDasha | null {
  const mahaList = mahadashas(moonLongitude, birthDate)
  const maha = mahaList.find((p) => at >= p.start && at < p.end)
  if (!maha) return null

  const mahaYears = DASHA_SEQUENCE.find((d) => d.lord === maha.lord)!.years
  const subs = antardashas(maha.lord, maha.start, mahaYears)
  const sub = subs.find((s) => at >= s.start && at < s.end)
  if (!sub) return null

  const antarYears = DASHA_SEQUENCE.find((d) => d.lord === sub.antardasha)!.years * (mahaYears / 120)
  const pratyas = pratyantardashas(maha.lord, sub.antardasha, sub.start, antarYears)
  const pratya = pratyas.find((p) => at >= p.start && at < p.end)

  return {
    mahadasha: maha.lord,
    antardasha: sub.antardasha,
    pratyantardasha: pratya?.pratyantardasha ?? sub.antardasha,
    mahadashaStart: maha.start,
    mahadashaEnd: maha.end,
    antardashaStart: sub.start,
    antardashaEnd: sub.end,
    pratyantardashaStart: pratya?.start ?? sub.start,
    pratyantardashaEnd: pratya?.end ?? sub.end,
    remainingMahadashaYears: (maha.end.getTime() - at.getTime()) / YEAR_MS,
  }
}

/** Full dasha timeline (antardashas) for a number of years ahead. */
export function dashaTimeline(moonLongitude: number, birthDate: Date, yearsAhead = 10) {
  const mahaList = mahadashas(moonLongitude, birthDate)
  const now = Date.now()
  const horizon = now + yearsAhead * YEAR_MS
  const periods: DashaPeriod[] = []
  mahaList.forEach((m) => {
    const mahaYears = DASHA_SEQUENCE.find((d) => d.lord === m.lord)!.years
    const subs = antardashas(m.lord, m.start, mahaYears)
    subs.forEach((s) => {
      if (s.end.getTime() >= now && s.start.getTime() <= horizon) periods.push(s)
    })
  })
  return periods
}
