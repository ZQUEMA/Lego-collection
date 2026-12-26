import { partKey } from './missing'
import type { PartHit } from './rebrickable'
import type { MissingPart } from './types'

const PICK_A_BRICK = 'https://www.lego.com/fr-fr/pick-and-build/pick-a-brick'
const MAX_LINES = 200
const MAX_QUANTITY = 999

export const pickABrickUrl = (query?: string) => (query ? `${PICK_A_BRICK}?query=${encodeURIComponent(query)}` : PICK_A_BRICK)

export const designNumber = (partNum?: string) => /^\d+/.exec(partNum ?? '')?.[0]

export function withElementIds(missing: MissingPart[], inventory: PartHit[]): MissingPart[] {
  const known = new Map(inventory.flatMap((p) => (p.elementId ? [[partKey(p), p.elementId] as const] : [])))
  return missing.map((m) => {
    const elementId = m.elementId ?? (m.partNum ? known.get(partKey({ ...m, partNum: m.partNum })) : undefined)
    return elementId && !m.elementId ? { ...m, elementId } : m
  })
}

export function combineMissing(missing: MissingPart[]): MissingPart[] {
  const combined = new Map<string, MissingPart>()
  for (const m of missing) {
    const key = m.elementId ?? (m.partNum ? partKey({ partNum: m.partNum, colorName: m.colorName }) : m.id)
    const seen = combined.get(key)
    combined.set(key, seen ? { ...seen, quantity: seen.quantity + m.quantity } : m)
  }
  return [...combined.values()]
}

export function orderLists(missing: MissingPart[]): { files: string[]; skipped: number } {
  const quantities = new Map<string, number>()
  for (const m of missing) if (m.elementId) quantities.set(m.elementId, (quantities.get(m.elementId) ?? 0) + m.quantity)
  const lines = [...quantities].map(([id, quantity]) => `${id},${Math.min(quantity, MAX_QUANTITY)}`)
  const files: string[] = []
  for (let i = 0; i < lines.length; i += MAX_LINES) files.push(['elementId,quantity', ...lines.slice(i, i + MAX_LINES)].join('\r\n'))
  return { files, skipped: missing.filter((m) => !m.elementId).length }
}
