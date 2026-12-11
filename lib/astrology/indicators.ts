import { RASHIS, type PlanetKey } from './constants'
import type { ChartData, PlanetPosition } from './chart'
import { rashiOf, wrapLongitude } from './chart'
import { planetLongitude } from './ephemeris'
import type { CurrentDasha } from './dasha'

const KENDRA_TRIKONA = [1, 4, 5, 7, 9, 10]

export interface PlanetStrength {
  planet: PlanetKey
  score: number
  reasons: string[]
}

export interface KeyIndicators {
  marriage: {
    seventhHouseRashi: string
    seventhLord: string
    seventhLordPlacement: { house: number; rashi: string; dignity: string; combust: boolean }
    karaka: 'Venus' | 'Jupiter'
    karakaCondition: { rashi: string; house: number; dignity: string; combust: boolean; retrograde: boolean }
    d9SeventhHouseRashi: string
    d9SeventhPlanets: string[]
    planetsInSeventh: string[]
    planetsAspectingSeventh: string[]
    dashaLink: { mahadasha: string; antardasha: string; links: string[] }
    transitSupport: { jupiterTransitRashi: string; supportsSeventh: boolean; note: string }
  }
  career: {
    tenthHouseRashi: string
    tenthLord: string
    tenthLordPlacement: { house: number; rashi: string; dignity: string; combust: boolean }
    sun: { rashi: string; house: number; dignity: string; combust: boolean }
    saturn: { rashi: string; house: number; dignity: string; retrograde: boolean }
    mercury: { rashi: string; house: number; dignity: string; combust: boolean }
    d10LagnaRashi: string
    d10TenthRashi: string
    planetsInTenth: string[]
    dashaLink: { mahadasha: string; antardasha: string; links: string[] }
  }
  money: {
    lords: Array<{ house: number; lord: string; lordHouse: number; lordRashi: string; dignity: string }>
    planetsInHouse2: string[]
    planetsInHouse11: string[]
  }
  health: {
    lagnaLord: string
    lagnaLordStrength: { rashi: string; house: number; dignity: string; combust: boolean }
    sixthHouse: { rashi: string; lord: string; planets: string[] }
    eighthHouse: { rashi: string; lord: string; planets: string[] }
    twelfthHouse: { rashi: string; lord: string; planets: string[] }
    moonCondition: { rashi: string; house: number; dignity: string; combust: boolean }
    afflictingPlanets: string[]
  }
  planetStrength: PlanetStrength[]
  sadeSati: { active: boolean; phase: string | null; detail: string } | null
}

/**
 * Section 12 event rules: compute the raw factors the LLM will read. No
 * predictions are written here — only placements and transparent scores.
 */
export function buildIndicators(
  chart: ChartData,
  dasha: CurrentDasha | null,
  gender: 'male' | 'female' | undefined,
  at: Date = new Date()
): KeyIndicators {
  const byKey = new Map<PlanetKey, PlanetPosition>(chart.planets.map((p) => [p.key, p]))
  const get = (k: string) => byKey.get(k as PlanetKey)!
  const housesRuledBy = (k: string) =>
    chart.houses.filter((h) => h.lord === k).map((h) => h.number)
  const rashiName = (n: number) => RASHIS[n - 1].name

  const seventh = chart.houses[6]
  const seventhLord = seventh.lord
  const seventhLordP = get(seventhLord)
  const inSeventh = seventh.planets
  const aspectingSeventh = seventh.aspectedBy

  // D9 7th house = 7th sign counted from the D9 lagna.
  const d9Lagna = chart.lagna.navamsaSign
  const d9SeventhSign = ((d9Lagna - 1 + 6) % 12) + 1
  const d9SeventhPlanets = chart.planets.filter((p) => p.navamsaSign === d9SeventhSign).map((p) => p.key)

  // Marriage karaka: Venus for men, Jupiter for women (spec §12).
  const karaka: 'Venus' | 'Jupiter' = gender === 'female' ? 'Jupiter' : 'Venus'
  const karakaP = get(karaka)

  // Marriage dasha link: current maha/antar lord tied to 7th lord / karaka / 2nd / 11th.
  const marriageLinks: string[] = []
  const marriagRelatedLords = new Set([seventhLord, karaka, chart.houses[1].lord, chart.houses[10].lord])
  ;[dasha?.mahadasha, dasha?.antardasha].filter(Boolean).forEach((lord) => {
    if (!lord) return
    const ruled = housesRuledBy(lord)
    if (marriagRelatedLords.has(lord)) marriageLinks.push(`${lord} is one of the 7th lord / ${karaka} / 2nd lord / 11th lord`)
    if (ruled.length) marriageLinks.push(`${lord} (current dasha lord) rules house ${ruled.join(', ')}`)
    const p = byKey.get(lord as PlanetKey)
    if (p && [2, 7, 11].includes(p.house)) marriageLinks.push(`${lord} sits in house ${p.house}`)
  })

  // Transit support: does transit Jupiter occupy or aspect the 7th sign/lord?
  const jupTransitLon = wrapLongitude(planetLongitude('Jupiter', at))
  const jupTransitSign = rashiOf(jupTransitLon)
  const distToSeventh = ((jupTransitSign - seventh.rashiNumber + 12) % 12) + 1
  const supportsSeventh = distToSeventh === 1 || [5, 7, 9].includes(distToSeventh)

  // Career
  const tenth = chart.houses[9]
  const tenthLordP = get(tenth.lord)
  const d10Lagna = chart.lagna.dashamsaSign
  const d10TenthSign = ((d10Lagna - 1 + 9) % 12) + 1
  const careerLinks: string[] = []
  ;[dasha?.mahadasha, dasha?.antardasha].filter(Boolean).forEach((lord) => {
    if (!lord) return
    const ruled = housesRuledBy(lord)
    const related = ruled.filter((h) => [6, 10, 11].includes(h))
    if (related.length) careerLinks.push(`${lord} (current dasha lord) rules house ${related.join(', ')}`)
    const p = byKey.get(lord as PlanetKey)
    if (p && [6, 10, 11].includes(p.house)) careerLinks.push(`${lord} sits in house ${p.house}`)
  })

  // Money
  const moneyLords = [2, 5, 9, 11].map((h) => {
    const lord = chart.houses[h - 1].lord
    const p = get(lord)
    return { house: h, lord, lordHouse: p.house, lordRashi: rashiName(p.rashiNumber), dignity: p.dignity }
  })

  // Health
  const lagnaLord = chart.houses[0].lord
  const lagnaLordP = get(lagnaLord)
  const sixth = chart.houses[5]
  const eighth = chart.houses[7]
  const twelfth = chart.houses[11]
  const moonP = get('Moon')
  const afflicting = chart.planets
    .filter((p) => (p.dignity === 'Debilitated' || p.combust) && p.house !== 1)
    .map((p) => `${p.key} (${p.dignity === 'Debilitated' ? 'debilitated' : ''}${p.combust ? (p.dignity === 'Debilitated' ? ', ' : '') + 'combust' : ''})`)

  // Sade Sati (transit Saturn in 12/1/2 from natal Moon sign)
  const moonSign = moonP.rashiNumber
  const satTransitSign = rashiOf(wrapLongitude(planetLongitude('Saturn', at)))
  const ssDist = ((satTransitSign - moonSign + 12) % 12) + 1
  const sadeSati =
    [12, 1, 2].includes(ssDist)
      ? {
          active: true,
          phase: ssDist === 12 ? 'rising' : ssDist === 1 ? 'peak' : 'setting',
          detail: `Transit Saturn in ${rashiName(satTransitSign)} is ${ssDist}th from natal Moon in ${rashiName(moonSign)}`,
        }
      : { active: false, phase: null, detail: `Transit Saturn in ${rashiName(satTransitSign)} is ${ssDist}th from natal Moon — not Sade Sati` }

  return {
    marriage: {
      seventhHouseRashi: seventh.rashi,
      seventhLord,
      seventhLordPlacement: {
        house: seventhLordP.house,
        rashi: seventhLordP.rashi,
        dignity: seventhLordP.dignity,
        combust: seventhLordP.combust,
      },
      karaka,
      karakaCondition: {
        rashi: karakaP.rashi,
        house: karakaP.house,
        dignity: karakaP.dignity,
        combust: karakaP.combust,
        retrograde: karakaP.retrograde,
      },
      d9SeventhHouseRashi: rashiName(d9SeventhSign),
      d9SeventhPlanets,
      planetsInSeventh: inSeventh,
      planetsAspectingSeventh: aspectingSeventh.filter((k) => k !== seventhLord),
      dashaLink: {
        mahadasha: dasha?.mahadasha ?? '—',
        antardasha: dasha?.antardasha ?? '—',
        links: marriageLinks,
      },
      transitSupport: {
        jupiterTransitRashi: rashiName(jupTransitSign),
        supportsSeventh,
        note: supportsSeventh
          ? `Transit Jupiter in ${rashiName(jupTransitSign)} supports the 7th (${seventh.rashi})`
          : `Transit Jupiter in ${rashiName(jupTransitSign)} does not currently reinforce the 7th house`,
      },
    },
    career: {
      tenthHouseRashi: tenth.rashi,
      tenthLord: tenth.lord,
      tenthLordPlacement: {
        house: tenthLordP.house,
        rashi: tenthLordP.rashi,
        dignity: tenthLordP.dignity,
        combust: tenthLordP.combust,
      },
      sun: { rashi: get('Sun').rashi, house: get('Sun').house, dignity: get('Sun').dignity, combust: false },
      saturn: { rashi: get('Saturn').rashi, house: get('Saturn').house, dignity: get('Saturn').dignity, retrograde: get('Saturn').retrograde },
      mercury: { rashi: get('Mercury').rashi, house: get('Mercury').house, dignity: get('Mercury').dignity, combust: get('Mercury').combust },
      d10LagnaRashi: chart.lagna.dashamsaRashi,
      d10TenthRashi: rashiName(d10TenthSign),
      planetsInTenth: tenth.planets,
      dashaLink: { mahadasha: dasha?.mahadasha ?? '—', antardasha: dasha?.antardasha ?? '—', links: careerLinks },
    },
    money: {
      lords: moneyLords,
      planetsInHouse2: chart.houses[1].planets,
      planetsInHouse11: chart.houses[10].planets,
    },
    health: {
      lagnaLord,
      lagnaLordStrength: {
        rashi: lagnaLordP.rashi,
        house: lagnaLordP.house,
        dignity: lagnaLordP.dignity,
        combust: lagnaLordP.combust,
      },
      sixthHouse: { rashi: sixth.rashi, lord: sixth.lord, planets: sixth.planets },
      eighthHouse: { rashi: eighth.rashi, lord: eighth.lord, planets: eighth.planets },
      twelfthHouse: { rashi: twelfth.rashi, lord: twelfth.lord, planets: twelfth.planets },
      moonCondition: { rashi: moonP.rashi, house: moonP.house, dignity: moonP.dignity, combust: moonP.combust },
      afflictingPlanets: afflicting,
    },
    planetStrength: chart.planets.map(scorePlanet),
    sadeSati,
  }
}

/** Transparent per-planet strength score (spec §12). */
function scorePlanet(p: PlanetPosition): PlanetStrength {
  let score = 0
  const reasons: string[] = []
  if (p.dignity === 'Own sign' || p.dignity === 'Exalted') {
    score += 2
    reasons.push(`${p.dignity} (+2)`)
  } else if (p.dignity === 'Friendly') {
    score += 1
    reasons.push('Friendly sign (+1)')
  } else if (p.dignity === 'Enemy') {
    score -= 1
    reasons.push('Enemy sign (-1)')
  } else if (p.dignity === 'Debilitated') {
    score -= 2
    reasons.push('Debilitated (-2)')
  } else {
    reasons.push('Neutral sign (0)')
  }
  if (p.combust) {
    score -= 1
    reasons.push('Combust (-1)')
  }
  if (p.vargottama) {
    score += 1
    reasons.push('Vargottama (+1)')
  }
  if (KENDRA_TRIKONA.includes(p.house)) {
    score += 1
    reasons.push(`In kendra/trikona house ${p.house} (+1)`)
  }
  return { planet: p.key, score, reasons }
}
