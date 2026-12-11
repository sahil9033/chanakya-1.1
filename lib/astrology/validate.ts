import { DateTime } from 'luxon'
import { calculateKundali } from './index'
import { mahadashas, DASHA_YEAR_DAYS } from './dasha'
import { navamsaSignNumber, dashamsaSignNumber, nakshatraOf, rashiOf } from './chart'
import { lahiriAyanamsa, julianDay } from './ephemeris'
import { NAKSHATRAS } from './constants'
import type { BirthInput } from './chart'

export interface SelfCheckResult {
  ok: boolean
  /** Mismatches in the spec's reporting order (time → ayanamsa → lagna → Moon → planets → dasha). */
  mismatches: string[]
  log: string[]
}

const DAY_MS = 86_400_000
const YEAR_MS = DASHA_YEAR_DAYS * DAY_MS

function approx(a: number, b: number, tol: number): boolean {
  return Math.abs(a - b) <= tol
}

/**
 * Section 13 self-check. Runs the spec's worked example and a set of internal
 * consistency assertions on a fixed chart, logging UTC / JD / ayanamsa / raw
 * longitudes. It does NOT invent reference charts — plug verified JHora/AstroSage
 * values into REFERENCE_CHARTS to assert against them.
 */
export function runSelfCheck(): SelfCheckResult {
  const mismatches: string[] = []
  const log: string[] = []
  const fail = (msg: string) => mismatches.push(msg)

  // ---- 1. TIME CONVERSION ----
  // 2000-01-01 00:30 IST => 1999-12-31 19:00 UTC (crosses midnight, minus 5:30).
  const ist = DateTime.fromObject(
    { year: 2000, month: 1, day: 1, hour: 0, minute: 30 },
    { zone: 'Asia/Kolkata' }
  )
  const utc = ist.toUTC()
  if (!(utc.year === 1999 && utc.month === 12 && utc.day === 31 && utc.hour === 19 && utc.minute === 0)) {
    fail(`[time] IST->UTC rollover wrong: got ${utc.toISO()}`)
  }
  log.push(`time: 2000-01-01 00:30 IST => ${utc.toISO()} (expected 1999-12-31T19:00Z)`)

  // ---- 2. AYANAMSA ----
  const jd2000 = julianDay(new Date(Date.UTC(2000, 0, 1, 12, 0, 0)))
  const ayan2000 = lahiriAyanamsa(jd2000)
  if (!approx(ayan2000, 23.853, 0.02)) fail(`[ayanamsa] J2000 Lahiri off: ${ayan2000.toFixed(4)}° (expect ~23.853)`)
  const jd2025 = julianDay(new Date(Date.UTC(2025, 0, 1, 0, 0, 0)))
  const ayan2025 = lahiriAyanamsa(jd2025)
  if (!approx(ayan2025, 24.204, 0.03)) fail(`[ayanamsa] 2025 Lahiri off: ${ayan2025.toFixed(4)}° (expect ~24.204)`)
  log.push(`ayanamsa: J2000=${ayan2000.toFixed(4)}° 2025=${ayan2025.toFixed(4)}°`)

  // ---- 3. LAGNA (formula consistency) ----
  const sample: BirthInput = {
    dateOfBirth: '1995-06-15',
    timeOfBirth: '10:30',
    place: 'Mumbai',
    latitude: 19.076,
    longitude: 72.8777,
    timezone: 'Asia/Kolkata',
    gender: 'male',
  }
  const chart = calculateKundali(sample)
  const lagnaRashi = rashiOf(chart.lagna.longitude)
  if (lagnaRashi !== chart.lagna.rashiNumber) {
    fail(`[lagna] rashi mismatch: formula=${lagnaRashi} reported=${chart.lagna.rashiNumber}`)
  }
  if (!(chart.lagna.degreeInRashi >= 0 && chart.lagna.degreeInRashi < 30)) {
    fail(`[lagna] degree out of range: ${chart.lagna.degreeInRashi}`)
  }
  log.push(
    `lagna: ${chart.lagna.rashi} ${chart.lagna.degreeInRashi.toFixed(4)}° (sidereal ${chart.lagna.longitude.toFixed(4)}°)`
  )

  // ---- 4. MOON (sign, nakshatra, pada) ----
  const moon = chart.planets.find((p) => p.key === 'Moon')!
  const refMoonNak = nakshatraOf(moon.longitude)
  if (refMoonNak.nakshatra.name !== moon.nakshatra || refMoonNak.pada !== moon.pada) {
    fail(`[moon] nakshatra/pada mismatch: ${moon.nakshatra} P${moon.pada}`)
  }
  if (moon.nakshatraNumber !== refMoonNak.index + 1) {
    fail(`[moon] nakshatra number mismatch`)
  }
  log.push(`moon: ${moon.rashi} ${moon.degreeInRashi.toFixed(4)}° ${moon.nakshatra} pada ${moon.pada}`)

  // ---- 5. OTHER PLANETS ----
  if (chart.planets.length !== 9) fail(`[planets] expected 9 bodies, got ${chart.planets.length}`)
  chart.planets.forEach((p) => {
    if (!(p.longitude >= 0 && p.longitude < 360)) fail(`[planets] ${p.key} longitude out of range`)
    if (!(p.house >= 1 && p.house <= 12)) fail(`[planets] ${p.key} house out of range`)
    if (!(p.navamsaSign >= 1 && p.navamsaSign <= 12)) fail(`[planets] ${p.key} D9 sign out of range`)
    if (!(p.dashamsaSign >= 1 && p.dashamsaSign <= 12)) fail(`[planets] ${p.key} D10 sign out of range`)
  })
  const ketu = chart.planets.find((p) => p.key === 'Ketu')!
  const rahu = chart.planets.find((p) => p.key === 'Rahu')!
  if (!approx((rahu.longitude + 180) % 360, ketu.longitude, 0.0001)) fail('[planets] Ketu is not Rahu+180')

  // Varga formula spot-checks (spec §6 single D9 formula; even-sign D10 rule).
  if (navamsaSignNumber(0) !== 1) fail('[varga] D9 of 0° Aries should be Aries (1)')
  if (navamsaSignNumber(30) !== 10) fail('[varga] D9 of 0° Taurus should be Capricorn (10)')
  if (dashamsaSignNumber(30) !== 10) fail('[varga] D10 of 0° Taurus should be Capricorn (10)')
  log.push(`planets: ${chart.planets.map((p) => `${p.key}=${p.rashi}${p.combust ? '(c)' : ''}${p.retrograde ? '(R)' : ''}`).join(' ')}`)

  // ---- 6. DASHA ----
  // Worked example (spec §10): Moon at 100.0° => Pushya (7), Saturn, 0.5 elapsed, 9.5 balance.
  const birth = new Date(Date.UTC(2020, 0, 1))
  const mahaList = mahadashas(100.0, birth)
  if (mahaList[0].lord !== 'Saturn') fail(`[dasha] Moon 100° should start Saturn, got ${mahaList[0].lord}`)
  const firstEndYears = (mahaList[0].end.getTime() - birth.getTime()) / YEAR_MS
  if (!approx(firstEndYears, 9.5, 0.001)) fail(`[dasha] balance for Moon 100° should be 9.5y, got ${firstEndYears.toFixed(4)}y`)
  const nakIndex = Math.floor(100 / (360 / 27))
  if (NAKSHATRAS[nakIndex].name !== 'Pushya') fail(`[dasha] Moon 100° nakshatra should be Pushya`)
  log.push(`dasha: Moon 100° => ${mahaList[0].lord}, balance ${firstEndYears.toFixed(3)}y (expect Saturn 9.5y)`)

  const total = mahaList.reduce((s, p) => s + (p.end.getTime() - p.start.getTime()) / YEAR_MS, 0)
  if (!approx(total, 120, 1e-6)) fail(`[dasha] mahadasha cycle should total 120y, got ${total.toFixed(4)}y`)
  if (chart.dashas.current == null) fail('[dasha] no current dasha for a 1995 birth')

  log.push(`diagnostics: jd=${chart.diagnostics.julianDay.toFixed(5)} ayanamsa=${chart.diagnostics.ayanamsa.toFixed(4)}°`)
  log.push(`raw longitudes: ${Object.entries(chart.diagnostics.rawLongitudes).map(([k, v]) => `${k} ${v.sidereal.toFixed(3)}°`).join(', ')}`)

  return { ok: mismatches.length === 0, mismatches, log }
}
