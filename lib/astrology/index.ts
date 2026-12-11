import { DateTime } from 'luxon'
import { buildChart, type BirthInput, type ChartData } from './chart'
import {
  currentDasha,
  dashaTimeline,
  mahadashas,
  DASHA_YEAR_DAYS,
  type CurrentDasha,
  type DashaPeriod,
} from './dasha'
import { currentTransits, transitHouses, type TransitInfo } from './transits'
import { detectYogas, type Yoga } from './yogas'
import { buildIndicators, type KeyIndicators } from './indicators'
import {
  lahiriAyanamsa,
  julianDay,
  tropicalLongitude,
  nodeLongitudes,
} from './ephemeris'
import { RASHIS, NAKSHATRAS, PLANETS, type PlanetKey } from './constants'

export interface KundaliResult {
  birthDetails: {
    dateOfBirth: string
    timeOfBirth: string
    place: string
    latitude: number
    longitude: number
    timezone: string
    utc: string
    gender?: 'male' | 'female'
  }
  lagna: ChartData['lagna']
  planets: ChartData['planets']
  houses: ChartData['houses']
  nakshatra: {
    name: string
    devanagari: string
    number: number
    pada: number
    lord: string
  }
  aspects: ChartData['aspects']
  grahaDrishti: ChartData['grahaDrishti']
  dashas: {
    mahadashas: Array<{ lord: string; start: string; end: string }>
    current: CurrentDasha | null
    upcoming: DashaPeriod[]
  }
  transits: {
    current: TransitInfo[]
    houses: ReturnType<typeof transitHouses>
  }
  yogas: Yoga[]
  indicators: KeyIndicators
  ayanamsa: number
  /** Section 13 diagnostics — UTC, Julian Day, ayanamsa and raw longitudes. */
  diagnostics: {
    utc: string
    julianDay: number
    ayanamsa: number
    dashaYearDays: number
    rawLongitudes: Record<string, { tropical: number; sidereal: number }>
  }
}

export function calculateKundali(input: BirthInput): KundaliResult {
  const [y, m, d] = input.dateOfBirth.split('-').map(Number)
  const [hh, mm] = input.timeOfBirth.split(':').map(Number)

  if ([y, m, d, hh, mm].some((n) => Number.isNaN(n))) {
    throw new Error(`Invalid birth date/time: ${input.dateOfBirth} ${input.timeOfBirth}`)
  }

  const dt = DateTime.fromObject(
    { year: y, month: m, day: d, hour: hh, minute: mm },
    { zone: input.timezone }
  )
  if (!dt.isValid) throw new Error(`Invalid birth date/time: ${dt.invalidReason}`)

  // UTC = local - offset. Luxon handles day/month/year rollover across midnight.
  const utc = dt.toUTC().toJSDate()
  const jd = julianDay(utc)
  const ayanamsa = lahiriAyanamsa(jd)

  const chart = buildChart(input, utc, input.latitude, input.longitude, ayanamsa)

  const moon = chart.planets.find((p) => p.key === 'Moon')!
  const nakshatra = {
    name: moon.nakshatra,
    devanagari: moon.nakshatraDevanagari,
    number: moon.nakshatraNumber,
    pada: moon.pada,
    lord: NAKSHATRAS[moon.nakshatraNumber - 1].lord,
  }

  const maha = mahadashas(moon.longitude, utc)
  const current = currentDasha(moon.longitude, utc)
  const upcoming = dashaTimeline(moon.longitude, utc, 12)

  const transits = {
    current: currentTransits(new Date()),
    houses: transitHouses(chart.lagna.rashiNumber, new Date()),
  }

  const yogas = detectYogas(chart, new Date())
  const indicators = buildIndicators(chart, current, input.gender, new Date())

  const diagnostics = {
    utc: utc.toISOString(),
    julianDay: jd,
    ayanamsa,
    dashaYearDays: DASHA_YEAR_DAYS,
    rawLongitudes: buildRawLongitudes(chart, utc),
  }

  // Section 13: log UTC, JD, ayanamsa and raw longitudes for every run.
  console.log(
    `[kundali] utc=${diagnostics.utc} jd=${jd.toFixed(5)} ayanamsa=${ayanamsa.toFixed(4)}° ` +
      `lagna=${chart.lagna.rashi} moon=${moon.rashi}/${moon.nakshatra}`
  )

  return {
    birthDetails: {
      dateOfBirth: input.dateOfBirth,
      timeOfBirth: input.timeOfBirth,
      place: input.place,
      latitude: input.latitude,
      longitude: input.longitude,
      timezone: input.timezone,
      utc: utc.toISOString(),
      gender: input.gender,
    },
    lagna: chart.lagna,
    planets: chart.planets,
    houses: chart.houses,
    nakshatra,
    aspects: chart.aspects,
    grahaDrishti: chart.grahaDrishti,
    dashas: {
      mahadashas: maha.map((p) => ({
        lord: p.lord,
        start: p.start.toISOString(),
        end: p.end.toISOString(),
      })),
      current,
      upcoming,
    },
    transits,
    yogas,
    indicators,
    ayanamsa,
    diagnostics,
  }
}

function buildRawLongitudes(chart: ChartData, utc: Date): Record<string, { tropical: number; sidereal: number }> {
  const out: Record<string, { tropical: number; sidereal: number }> = {}
  PLANETS.forEach((key: PlanetKey) => {
    const sidereal = chart.planets.find((p) => p.key === key)!.longitude
    let tropical: number
    if (key === 'Rahu' || key === 'Ketu') {
      const n = nodeLongitudes(utc)
      tropical = key === 'Rahu' ? n.rahu + chart.ayanamsa : n.ketu + chart.ayanamsa
    } else {
      tropical = tropicalLongitude(key, utc)
    }
    out[key] = { tropical, sidereal }
  })
  return out
}

export { RASHIS, NAKSHATRAS }
export type { BirthInput } from './chart'
