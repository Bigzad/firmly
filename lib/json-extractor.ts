/**
 * 3-tier JSON extraction for Claude responses.
 * Claude occasionally wraps JSON in markdown fences or adds prose before/after.
 * This utility handles all known output formats.
 */

export function extractJsonString(raw: string): string {
  const trimmed = raw.trim()

  // Tier 1: Already clean JSON
  try {
    JSON.parse(trimmed)
    return trimmed
  } catch {
    // continue to tier 2
  }

  // Tier 2: Strip markdown code fences
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenceMatch) {
    const inner = fenceMatch[1].trim()
    try {
      JSON.parse(inner)
      return inner
    } catch {
      // continue to tier 3
    }
  }

  // Tier 3: Balanced-brace extraction — find first { and match to closing }
  const start = trimmed.indexOf('{')
  if (start === -1) {
    throw new Error('No JSON object found in Claude response')
  }

  let depth = 0
  let inString = false
  let escape = false

  for (let i = start; i < trimmed.length; i++) {
    const ch = trimmed[i]

    if (escape) {
      escape = false
      continue
    }

    if (ch === '\\' && inString) {
      escape = true
      continue
    }

    if (ch === '"') {
      inString = !inString
      continue
    }

    if (inString) continue

    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) {
        const candidate = trimmed.slice(start, i + 1)
        try {
          JSON.parse(candidate)
          return candidate
        } catch {
          throw new Error('Extracted JSON object failed to parse')
        }
      }
    }
  }

  throw new Error('Unbalanced braces in Claude response')
}
