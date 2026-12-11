import {
  COMBUSTION_ORBS,
  DEBILITATION,
  EXALTATION,
  NAKSHATRAS,
  OWNERSHIP,
  PLANETS,
  RASHIS,
  naturalRelation,
  type PlanetKey,
} from './constants'
import {
  angularSeparation,
  isRetrograde,
  planetLongitude,
  siderealAscendant,
} from './ephemeris'

const NAKSHATRA_SPAN = 360 / 27 // 13.3333°
const PADA_SPAN = NAKSHATRA_SPAN / 4 // 3.3333°
const NAVAMSA_SPAN = 30 / 9 // 3.3333° (spec §6, D9)
const DASHAMSA_SPAN = 30 / 10 // 3° (spec §6, D10)

export type Dignity =
  | 'Exalted'
  | 'Debilitated'
  | 'Own sign'
  | 'Friendly'
  | 'Neutral'
  | 'Enemy'

export interface PlanetPosition {
  key: PlanetKey
  name: string
  longitude: number // sidereal degrees 0-360
  rashiNumber: number // 1-12
  rashi: string
  rashiDevanagari: string
  degreeInRashi: number // degrees within rashi
  nakshatra: string
  nakshatraDevanagari: string
  nakshatraNumber: number // 1-27
  nakshatraLord: string
  pada: number // 1-4
  house: number // 1-12 (whole sign)
  houseLord: string
  dignity: Dignity
  retrograde: boolean
  combust: boolean
  // Divisional charts (spec §6/§7)
  navamsaSign: number // D9 rashi number 1-12
  navamsaRashi: string
  dashamsaSign: number // D10 rashi number 1-12
  dashamsaRashi: string
  vargottama: boolean // D1 sign === D9 sign
}

export interface HouseInfo {
  number: number
  rashiNumber: number
  rashi: string
  lord: string
  planets: string[] // planet keys in this house
  aspectedBy: string[] // planet keys casting drishti on this house
}

export interface GrahaDrishti {
  planet: PlanetKey
  houses: number[] // houses this planet aspects (its own house + extras)
}

export interface ChartData {
  planets: PlanetPosition[]
  houses: HouseInfo[]
  lagna: {
    rashiNumber: number
    rashi: string
    rashiDevanagari: string
    longitude: number
    degreeInRashi: number
    navamsaSign: number // D9 lagna rashi number
    navamsaRashi: string
    dashamsaSign: number // D10 lagna rashi number
    dashamsaRashi: string
  }
  aspects: Array<{
    from: string
    to: string
    type: 'Seventh' | 'Special'
    houses: number
  }>
  grahaDrishti: GrahaDrishti[]
  ayanamsa: number
}

export interface BirthInput {
  dateOfBirth: string // YYYY-MM-DD (adapted from spec's DD-MM-YYYY for the ISO form input)
  timeOfBirth: string // HH:mm
  place: string
  latitude: number
  longitude: number
  timezone: string
  gender?: 'male' | 'female'
}

function wrapLongitude(lon: number): number {
  return ((lon % 360) + 360) % 360
}

function rashiOf(lon: number): number {
  return Math.floor(wrapLongitude(lon) / 30) + 1
}

function nakshatraOf(lon: number) {
  const l = wrapLongitude(lon)
  const index = Math.floor(l / NAKSHATRA_SPAN)
  const within = l - index * NAKSHATRA_SPAN
  const pada = Math.floor(within / PADA_SPAN) + 1
  return { index, pada, nakshatra: NAKSHATRAS[index], within }
}

/** Navamsa D9 sign (1-12). Spec §6: one formula valid for every sign. */
export function navamsaSignNumber(lon: number): number {
  return (Math.floor(wrapLongitude(lon) / NAVAMSA_SPAN) % 12) + 1
}

/**
 * Dashamsha D10 sign (1-12). Spec §6 (0-based): odd signs start from themselves,
 * even signs start from the 9th sign.
 */
export function dashamsaSignNumber(lon: number): number {
  const l = wrapLongitude(lon)
  const signIndex = Math.floor(l / 30) // 0-based
  const part = Math.floor((l % 30) / DASHAMSA_SPAN)
  const start = signIndex % 2 === 0 ? signIndex : (signIndex + 8) % 12
  return ((start + part) % 12) + 1
}

function dignityOf(key: PlanetKey, rashiNumber: number): Dignity {
  if (EXALTATION[key] === rashiNumber) return 'Exalted'
  if (DEBILITATION[key] === rashiNumber) return 'Debilitated'
  if (OWNERSHIP[key]?.includes(rashiNumber)) return 'Own sign'
  const lord = RASHIS[rashiNumber - 1].lord
  const rel = naturalRelation(key, lord)
  if (rel === 'friendly') return 'Friendly'
  if (rel === 'enemy') return 'Enemy'
  return 'Neutral'
}

/**
 * Build the full sidereal birth chart. Whole-sign houses.
 * Deterministic — no LLM involvement.
 */
export function buildChart(birth: BirthInput, dateUTC: Date, lat: number, lon: number, ayanamsa: number): ChartData {
  const lagnaLon = siderealAscendant(dateUTC, lat, lon)
  const lagnaRashi = rashiOf(lagnaLon)

  const planets: PlanetPosition[] = PLANETS.map((key) => {
    const lon = planetLongitude(key, dateUTC)
    const rNum = rashiOf(lon)
    const rashi = RASHIS[rNum - 1]
    const withinRashi = wrapLongitude(lon) - (rNum - 1) * 30
    const { nakshatra, pada, index } = nakshatraOf(lon)
    const house = ((rNum - lagnaRashi + 12) % 12) + 1
    const retro = isRetrograde(key, dateUTC)
    const combust = isCombust(key, lon, retro, dateUTC)
    const d9 = navamsaSignNumber(lon)
    const d10 = dashamsaSignNumber(lon)
    return {
      key,
      name: key,
      longitude: lon,
      rashiNumber: rNum,
      rashi: rashi.name,
      rashiDevanagari: rashi.devanagari,
      degreeInRashi: withinRashi,
      nakshatra: nakshatra.name,
      nakshatraDevanagari: nakshatra.devanagari,
      nakshatraNumber: index + 1,
      nakshatraLord: nakshatra.lord,
      pada,
      house,
      houseLord: rashi.lord,
      dignity: dignityOf(key, rNum),
      retrograde: retro,
      combust,
      navamsaSign: d9,
      navamsaRashi: RASHIS[d9 - 1].name,
      dashamsaSign: d10,
      dashamsaRashi: RASHIS[d10 - 1].name,
      vargottama: d9 === rNum,
    }
  })

  // House-centric drishti map for indicators (spec §9 "record which planets
  // aspect which houses").
  const grahaDrishti = computeGrahaDrishti(planets)
  const aspectedByHouse = new Map<number, string[]>()
  grahaDrishti.forEach(({ planet, houses }) => {
    houses.forEach((h) => {
      const arr = aspectedByHouse.get(h) ?? []
      arr.push(planet)
      aspectedByHouse.set(h, arr)
    })
  })

  const houses: HouseInfo[] = Array.from({ length: 12 }, (_, i) => {
    const rNum = ((lagnaRashi - 1 + i) % 12) + 1
    const rashi = RASHIS[rNum - 1]
    return {
      number: i + 1,
      rashiNumber: rNum,
      rashi: rashi.name,
      lord: rashi.lord,
      planets: planets.filter((p) => p.house === i + 1).map((p) => p.key),
      aspectedBy: aspectedByHouse.get(i + 1) ?? [],
    }
  })

  const aspects = computeAspects(planets)

  const d9Lagna = navamsaSignNumber(lagnaLon)
  const d10Lagna = dashamsaSignNumber(lagnaLon)

  return {
    planets,
    houses,
    lagna: {
      rashiNumber: lagnaRashi,
      rashi: RASHIS[lagnaRashi - 1].name,
      rashiDevanagari: RASHIS[lagnaRashi - 1].devanagari,
      longitude: lagnaLon,
      degreeInRashi: wrapLongitude(lagnaLon) - (lagnaRashi - 1) * 30,
      navamsaSign: d9Lagna,
      navamsaRashi: RASHIS[d9Lagna - 1].name,
      dashamsaSign: d10Lagna,
      dashamsaRashi: RASHIS[d10Lagna - 1].name,
    },
    aspects,
    grahaDrishti,
    ayanamsa,
  }
}

/** Combust if the shortest arc to the Sun is below the orb (spec §8). */
export function isCombust(
  key: PlanetKey,
  lon: number,
  retro: boolean,
  dateUTC: Date
): boolean {
  if (key === 'Sun' || key === 'Rahu' || key === 'Ketu') return false
  const def = COMBUSTION_ORBS[key]
  if (!def) return false
  const orb = retro && def.retro !== undefined ? def.retro : def.direct
  const sunLon = planetLongitude('Sun', dateUTC)
  return angularSeparation(lon, sunLon) <= orb
}

/** Houses a planet aspects from its own house (spec §9). Nodes: 7th only. */
function aspectOffsets(key: PlanetKey): number[] {
  const special: Partial<Record<PlanetKey, number[]>> = {
    Mars: [4, 8],
    Jupiter: [5, 9],
    Saturn: [3, 10],
  }
  return [7, ...(special[key] ?? [])]
}

function computeGrahaDrishti(planets: PlanetPosition[]): GrahaDrishti[] {
  return planets.map((p) => ({
    planet: p.key,
    houses: aspectOffsets(p.key).map((n) => ((p.house - 1 + n - 1) % 12) + 1),
  }))
}

/**
 * Vedic aspects (drishti), whole-sign:
 * - All planets cast the 7th-house aspect.
 * - Mars: also 4th & 8th; Jupiter: also 5th & 9th; Saturn: also 3rd & 10th.
 */
function computeAspects(planets: PlanetPosition[]) {
  const aspects: ChartData['aspects'] = []
  const byHouse = new Map<number, PlanetPosition[]>()
  planets.forEach((p) => {
    const arr = byHouse.get(p.house) ?? []
    arr.push(p)
    byHouse.set(p.house, arr)
  })

  planets.forEach((from) => {
    aspectOffsets(from.key).forEach((n) => {
      const targetHouse = ((from.house - 1 + n - 1) % 12) + 1
      const residents = byHouse.get(targetHouse) ?? []
      residents.forEach((to) => {
        if (to.key === from.key) return
        aspects.push({
          from: from.key,
          to: to.key,
          type: n === 7 ? 'Seventh' : 'Special',
          houses: n,
        })
      })
    })
  })
  return aspects
}

export { rashiOf, nakshatraOf, wrapLongitude, NAKSHATRA_SPAN, PADA_SPAN }
