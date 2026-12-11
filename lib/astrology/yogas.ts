import { EXALTATION, OWNERSHIP, RASHIS, type PlanetKey } from './constants'
import type { ChartData, PlanetPosition } from './chart'
import { rashiOf, wrapLongitude } from './chart'
import { planetLongitude } from './ephemeris'

export interface Yoga {
  name: string
  description: string
  strength: 'Strong' | 'Moderate' | 'Weak'
  /** Exact placements that prove the yoga (spec §11 — never output without proof). */
  placements: string[]
}

const KENDRA = [1, 4, 7, 10]
const TRIKONA = [1, 5, 9]

/** House distance (1-12) from one sign to another, forward. */
function houseDistance(fromRashi: number, toRashi: number): number {
  return ((toRashi - fromRashi + 12) % 12) + 1
}

/**
 * Detect the classical yogas/doshas from the calculated chart (spec §11).
 * Every yoga carries the exact placements that prove it — nothing is asserted
 * without a chart reason. `at` is used for transit-based checks (Sade Sati).
 */
export function detectYogas(chart: ChartData, at: Date = new Date()): Yoga[] {
  const yogas: Yoga[] = []
  const byKey = new Map<PlanetKey, PlanetPosition>(chart.planets.map((p) => [p.key, p]))
  const get = (k: string) => byKey.get(k as PlanetKey)
  const lordOf = (house: number) => get(chart.houses[house - 1].lord)
  const drishti = new Map(chart.planets.map((p) => [p.key, new Set(chart.grahaDrishti.find((g) => g.planet === p.key)?.houses ?? [])]))
  const aspectsHouse = (k: PlanetKey, house: number) => drishti.get(k)?.has(house) ?? false

  const moon = get('Moon')
  const sun = get('Sun')
  const mercury = get('Mercury')
  const mars = get('Mars')
  const jupiter = get('Jupiter')

  // ---- Gajakesari: Jupiter in a kendra (1,4,7,10) from the Moon ----
  if (moon && jupiter) {
    const d = houseDistance(moon.rashiNumber, jupiter.rashiNumber)
    if (KENDRA.includes(d)) {
      yogas.push({
        name: 'Gajakesari Yoga',
        description: `Jupiter stands in the ${d}th from the Moon — wisdom, reputation and steady fortune.`,
        strength: d === 1 ? 'Strong' : 'Moderate',
        placements: [
          `Moon in ${RASHIS[moon.rashiNumber - 1].name}`,
          `Jupiter in ${RASHIS[jupiter.rashiNumber - 1].name} — ${d}th from the Moon`,
        ],
      })
    }
  }

  // ---- Budha-Aditya: Sun and Mercury in the same sign ----
  if (sun && mercury && sun.rashiNumber === mercury.rashiNumber) {
    yogas.push({
      name: 'Budha-Aditya Yoga',
      description: `Sun and Mercury conjoin in ${RASHIS[sun.rashiNumber - 1].name} — sharp intellect and eloquence.${
        mercury.combust ? ' Mercury is combust, so the effect is diluted.' : ''
      }`,
      strength: mercury.combust ? 'Weak' : 'Moderate',
      placements: [
        `Sun in ${RASHIS[sun.rashiNumber - 1].name} (house ${sun.house})`,
        `Mercury in ${RASHIS[mercury.rashiNumber - 1].name} (house ${mercury.house})${mercury.combust ? ' — combust' : ''}`,
      ],
    })
  }

  // ---- Chandra-Mangala: Moon and Mars in the same sign ----
  if (moon && mars && moon.rashiNumber === mars.rashiNumber) {
    yogas.push({
      name: 'Chandra-Mangala Yoga',
      description: `Moon and Mars conjoin in ${RASHIS[moon.rashiNumber - 1].name} — emotional intensity and strong drive.`,
      strength: 'Moderate',
      placements: [
        `Moon in ${RASHIS[moon.rashiNumber - 1].name} (house ${moon.house})`,
        `Mars in ${RASHIS[mars.rashiNumber - 1].name} (house ${mars.house})`,
      ],
    })
  }

  // ---- Pancha Mahapurusha: own/exalted + kendra from lagna ----
  const mahapurusha: Array<[PlanetKey, string]> = [
    ['Mars', 'Ruchaka'],
    ['Mercury', 'Bhadra'],
    ['Jupiter', 'Hamsa'],
    ['Venus', 'Malavya'],
    ['Saturn', 'Sasa'],
  ]
  mahapurusha.forEach(([key, name]) => {
    const p = get(key)
    if (!p) return
    const strong = p.dignity === 'Own sign' || p.dignity === 'Exalted'
    if (strong && KENDRA.includes(p.house)) {
      yogas.push({
        name: `${name} Yoga (Pancha Mahapurusha)`,
        description: `${key} is ${p.dignity.toLowerCase()} in ${p.rashi} and placed in kendra house ${p.house} — a Mahapurusha yoga giving distinct, commanding character.`,
        strength: p.dignity === 'Exalted' ? 'Strong' : 'Moderate',
        placements: [
          `${key} in ${p.rashi} (${p.dignity})`,
          `${key} in house ${p.house} (kendra from lagna)`,
        ],
      })
    }
  })

  // ---- Raja yoga: kendra lord + trikona lord related ----
  const kendraLords = KENDRA.map((h) => ({ h, lord: chart.houses[h - 1].lord }))
  const trikonaLords = TRIKONA.map((h) => ({ h, lord: chart.houses[h - 1].lord }))
  const usedRaja = new Set<string>()
  kendraLords.forEach(({ h: kh, lord: kl }) => {
    trikonaLords.forEach(({ h: th, lord: tl }) => {
      if (kl === tl) return
      const kp = get(kl)
      const tp = get(tl)
      if (!kp || !tp) return
      const relation = relate(kp, tp, aspectsHouse)
      if (relation) {
        const id = [kh, th, kl, tl].join('-')
        if (usedRaja.has(id)) return
        usedRaja.add(id)
        yogas.push({
          name: 'Raja Yoga',
          description: `Kendra lord ${kl} (house ${kh}) and trikona lord ${tl} (house ${th}) are joined by ${relation} — a Raja yoga of rise and authority.`,
          strength: relation === 'conjunction' ? 'Strong' : 'Moderate',
          placements: [
            `${kl} rules house ${kh} (kendra), is in ${kp.rashi} (house ${kp.house})`,
            `${tl} rules house ${th} (trikona), is in ${tp.rashi} (house ${tp.house})`,
            `Relation: ${relation}`,
          ],
        })
      }
    })
  })

  // ---- Dhana yoga: link among lords of 2, 5, 9, 11 ----
  const dhanaHouses = [2, 5, 9, 11]
  const dhanaLords = dhanaHouses.map((h) => ({ h, lord: chart.houses[h - 1].lord, p: lordOf(h) }))
  for (let i = 0; i < dhanaLords.length; i++) {
    for (let j = i + 1; j < dhanaLords.length; j++) {
      const a = dhanaLords[i]
      const b = dhanaLords[j]
      if (a.lord === b.lord || !a.p || !b.p) continue
      const relation = relate(a.p, b.p, aspectsHouse)
      if (relation) {
        yogas.push({
          name: 'Dhana Yoga',
          description: `Wealth lords ${a.lord} (house ${a.h}) and ${b.lord} (house ${b.h}) are joined by ${relation} — a Dhana yoga for gains and money flow.`,
          strength: 'Moderate',
          placements: [
            `${a.lord} (lord of ${a.h}) in ${a.p.rashi} (house ${a.p.house})`,
            `${b.lord} (lord of ${b.h}) in ${b.p.rashi} (house ${b.p.house})`,
            `Relation: ${relation}`,
          ],
        })
      }
    }
  }

  // ---- Neecha Bhanga: debilitated planet rescued by relevant lord in kendra ----
  chart.planets.forEach((p) => {
    if (p.dignity !== 'Debilitated') return
    const signLord = RASHIS[p.rashiNumber - 1].lord
    const exaltSign = EXALTATION[p.key]
    const exaltLord = exaltSign ? RASHIS[exaltSign - 1].lord : null
    const candidates = [signLord, exaltLord].filter(Boolean) as string[]
    for (const l of candidates) {
      const lp = get(l)
      if (!lp) continue
      const kFromLagna = KENDRA.includes(lp.house) ? lp.house : null
      const kFromMoon = moon ? (KENDRA.includes(houseDistance(moon.rashiNumber, lp.rashiNumber)) ? houseDistance(moon.rashiNumber, lp.rashiNumber) : null) : null
      if (kFromLagna || kFromMoon) {
        yogas.push({
          name: 'Neecha Bhanga (cancellation)',
          description: `${p.key} is debilitated in ${p.rashi}, but its dispositor ${l} sits in a kendra (${kFromLagna ? `house ${kFromLagna} from lagna` : `${kFromMoon}th from the Moon`}) — the debilitation is partly cancelled.`,
          strength: 'Moderate',
          placements: [
            `${p.key} debilitated in ${p.rashi} (house ${p.house})`,
            `${l} (dispositor) in ${lp.rashi} (house ${lp.house})`,
            `${l} in kendra from ${kFromLagna ? 'lagna' : 'the Moon'}`,
          ],
        })
        break
      }
    }
  })

  // ---- Manglik (Mangal Dosha): Mars in 1, 2, 4, 7, 8, 12 from lagna ----
  if (mars && [1, 2, 4, 7, 8, 12].includes(mars.house)) {
    const ownOrExalted = mars.dignity === 'Own sign' || mars.dignity === 'Exalted'
    const jupiterAspects = jupiter ? aspectsHouse('Jupiter', mars.house) : false
    const cancels: string[] = []
    if (ownOrExalted) cancels.push(`Mars is ${mars.dignity.toLowerCase()} (self-cancelling)`)
    if (jupiterAspects) cancels.push('Mars is aspected by Jupiter (cancelling)')
    yogas.push({
      name: 'Manglik (Mangal Dosha)',
      description: `Mars occupies house ${mars.house} from the lagna — the classical Manglik placement affecting marriage timing and temperament.`,
      strength: cancels.length > 0 ? 'Weak' : 'Moderate',
      placements: [
        `Mars in ${mars.rashi}, house ${mars.house} from lagna`,
        ...(cancels.length ? [`Cancellation: ${cancels.join('; ')}`] : []),
      ],
    })
  }

  // ---- Kaal Sarp: all seven planets in one nodal hemisphere ----
  const rahu = get('Rahu')
  if (rahu) {
    const rahuLon = rahu.longitude
    const seven: PlanetPosition[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']
      .map((k) => get(k))
      .filter(Boolean) as PlanetPosition[]
    const arcs = seven.map((p) => ((wrapLongitude(p.longitude) - rahuLon + 360) % 360))
    const allRahuSide = arcs.every((a) => a > 0 && a < 180)
    const allKetuSide = arcs.every((a) => a > 180 && a < 360)
    if (allRahuSide || allKetuSide) {
      yogas.push({
        name: 'Kaal Sarp Yoga',
        description: `All seven planets lie on one side of the Rahu–Ketu axis (${allRahuSide ? 'Rahu to Ketu' : 'Ketu to Rahu'}) — a Kaal Sarp pattern of delayed-then-intense results.`,
        strength: 'Weak',
        placements: [
          `Rahu at ${rahuLon.toFixed(2)}°, Ketu at ${wrapLongitude(rahuLon + 180).toFixed(2)}°`,
          `Seven planets in the ${allRahuSide ? 'Rahu→Ketu' : 'Ketu→Rahu'} half`,
        ],
      })
    }
  }

  // ---- Sade Sati: transit Saturn in 12th/1st/2nd from natal Moon sign ----
  if (moon) {
    const transitSaturnLon = wrapLongitude(planetLongitude('Saturn', at))
    const transitSign = rashiOf(transitSaturnLon)
    const d = houseDistance(moon.rashiNumber, transitSign)
    if ([12, 1, 2].includes(d)) {
      const phase = d === 12 ? 'rising (first) phase' : d === 1 ? 'peak (middle) phase' : 'setting (final) phase'
      yogas.push({
        name: 'Sade Sati',
        description: `Transit Saturn is in the ${d}th from your natal Moon — the ${phase} of Sade Sati, a period of pressure and restructuring.`,
        strength: d === 1 ? 'Strong' : 'Moderate',
        placements: [
          `Natal Moon in ${RASHIS[moon.rashiNumber - 1].name}`,
          `Transit Saturn in ${RASHIS[transitSign - 1].name} (${d}th from the Moon), as of ${at.toISOString().slice(0, 10)}`,
        ],
      })
    }
  }

  return yogas
}

/**
 * Relationship between two planets for yoga linking: conjunction (same sign),
 * a sign exchange (Parivartana), or mutual aspect. Returns null if unrelated.
 */
function relate(
  a: PlanetPosition,
  b: PlanetPosition,
  aspectsHouse: (k: PlanetKey, house: number) => boolean
): 'conjunction' | 'sign exchange' | 'mutual aspect' | null {
  if (a.rashiNumber === b.rashiNumber) return 'conjunction'
  const ownA = OWNERSHIP[a.key] ?? []
  const ownB = OWNERSHIP[b.key] ?? []
  const exchange = ownB.includes(a.rashiNumber) && ownA.includes(b.rashiNumber)
  if (exchange) return 'sign exchange'
  if (aspectsHouse(a.key, b.house) && aspectsHouse(b.key, a.house)) return 'mutual aspect'
  return null
}
