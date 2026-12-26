import { partKey } from './missing'
import type { PartHit } from './rebrickable'
import type { MissingPart } from './types'

const PICK_A_BRICK = 'https://www.lego.com/fr-fr/pick-and-build/pick-a-brick'
const MAX_LINES = 200
const MAX_QUANTITY = 999

export const pickABrickUrl = (query?: string) => (query ? `${PICK_A_BRICK}?query=${encodeURIComponent(query)}` : PICK_A_BRICK)

export const designNumber = (partNum?: string) => /^\d+/.exec(partNum ?? '')?.[0]

const photoElementId = (imageUrl?: string) => /\/elements\/(\d+)\./.exec(imageUrl ?? '')?.[1]

export function candidateIds(m: MissingPart): string[] {
  const all = m.elementIds ?? []
  const photo = photoElementId(m.imageUrl)
  const newestFirst = [...all].sort((a, b) => Number(b) - Number(a))
  return [...new Set([...(m.elementId ? [m.elementId] : []), ...(photo && all.includes(photo) ? [photo] : []), ...newestFirst])]
}

export const orderId = (m: MissingPart) => candidateIds(m).find((id) => !m.refusedIds?.includes(id))

export type Availability = 'orderable' | 'refused' | 'unnumbered' | 'unchecked'

export function availability(m: MissingPart): Availability {
  if (orderId(m)) return 'orderable'
  if (candidateIds(m).length) return 'refused'
  return m.source === 'inventory' && m.elementIds === undefined ? 'unchecked' : 'unnumbered'
}

export const isElsewhere = (m: MissingPart) => ['refused', 'unnumbered'].includes(availability(m))

export function withInventoryIds(missing: MissingPart[], inventory: PartHit[]): MissingPart[] {
  const known = new Map(inventory.map((p) => [partKey(p), p]))
  return missing.map((m) => {
    const hit = m.partNum && m.colorId === undefined ? known.get(partKey({ ...m, partNum: m.partNum })) : undefined
    return hit ? { ...m, colorId: hit.colorId, elementId: m.elementId ?? hit.elementId, imageUrl: m.imageUrl ?? hit.imageUrl } : m
  })
}

export function combineMissing(missing: MissingPart[]): MissingPart[] {
  const combined = new Map<string, MissingPart>()
  for (const m of missing) {
    const key = orderId(m) ?? (m.partNum ? partKey({ partNum: m.partNum, colorName: m.colorName }) : m.id)
    const seen = combined.get(key)
    combined.set(key, seen ? { ...seen, quantity: seen.quantity + m.quantity } : m)
  }
  return [...combined.values()]
}

export function orderLists(missing: MissingPart[]): string[] {
  const quantities = new Map<string, number>()
  for (const m of missing) {
    const id = orderId(m)
    if (id) quantities.set(id, (quantities.get(id) ?? 0) + m.quantity)
  }
  const lines = [...quantities].map(([id, quantity]) => `${id},${Math.min(quantity, MAX_QUANTITY)}`)
  const files: string[] = []
  for (let i = 0; i < lines.length; i += MAX_LINES) files.push(['elementId,quantity', ...lines.slice(i, i + MAX_LINES)].join('\r\n'))
  return files
}

export function parseRefusedIds(csv: string): string[] {
  return csv.split(/\r?\n/).flatMap((line) => /^\uFEFF?"?(\d+)"?\s*[,;]/.exec(line)?.[1] ?? [])
}

export function refuse(m: MissingPart, refused: ReadonlySet<string>): MissingPart {
  const id = orderId(m)
  return id && refused.has(id) ? { ...m, refusedIds: [...(m.refusedIds ?? []), id] } : m
}
