import { NextResponse } from 'next/server'
import { runSelfCheck } from '../../../../lib/astrology/validate'

export const runtime = 'nodejs'
export const maxDuration = 30

/**
 * Section 13 validation harness. GET returns the engine self-check:
 * UTC/JD/ayanamsa log, the spec's worked example, and internal consistency
 * assertions. Reference charts verified in Jagannatha Hora / AstroSage can be
 * added to lib/astrology/validate.ts.
 */
export async function GET() {
  const result = runSelfCheck()
  return NextResponse.json(result, { status: result.ok ? 200 : 500 })
}
