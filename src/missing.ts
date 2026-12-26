import { newId } from './db'
import { englishToFrench } from './i18n'
import type { PartHit } from './rebrickable'
import type { CopyRecord, MissingPart } from './types'

type PartIdentity = Pick<PartHit, 'partNum' | 'colorName' | 'isSpare'>

export const partKey = (p: PartIdentity) => `${p.partNum}|${p.colorName ?? ''}|${p.isSpare ? 'spare' : ''}`

const sameList = (m: MissingPart, key: string) => m.partNum !== undefined && partKey({ ...m, partNum: m.partNum }) === key

export function mergeParts(parts: PartHit[]): PartHit[] {
  const merged = new Map<string, PartHit>()
  for (const p of parts) {
    const key = partKey(p)
    merged.set(key, { ...p, quantity: (merged.get(key)?.quantity ?? 0) + (p.quantity ?? 1) })
  }
  return [...merged.values()]
}

export function spareParts(parts: PartHit[]): PartHit[] {
  return mergeParts(parts.filter((p) => p.isSpare)).sort((a, b) =>
    englishToFrench(a.name).localeCompare(englishToFrench(b.name), 'fr', { numeric: true })
  )
}

export function missingOf(missing: MissingPart[], part: PartIdentity): number {
  const key = partKey(part)
  return missing.reduce((n, m) => (sameList(m, key) ? n + m.quantity : n), 0)
}

export function changeMissing(missing: MissingPart[], part: PartHit, delta: number): MissingPart[] {
  const key = partKey(part)
  const quantity = Math.max(0, Math.min(part.quantity ?? 1, missingOf(missing, part) + delta))
  const at = missing.findIndex((m) => sameList(m, key))
  const others = missing.filter((m, i) => i === at || !sameList(m, key))
  if (at === -1) return quantity === 0 ? missing : [...missing, toMissing(part, quantity)]
  return quantity === 0 ? others.filter((m) => !sameList(m, key)) : others.map((m) => (sameList(m, key) ? { ...m, quantity } : m))
}

function toMissing(part: PartHit, quantity: number): MissingPart {
  return {
    id: newId(),
    source: 'inventory',
    name: part.name,
    partNum: part.partNum,
    colorName: part.colorName,
    imageUrl: part.imageUrl,
    quantity,
    ...(part.isSpare ? { isSpare: true } : {})
  }
}

export function countMissing(copy: CopyRecord): { needed: number; spare: number } {
  const sum = (list: MissingPart[]) => list.reduce((n, p) => n + p.quantity, 0)
  return { needed: sum(copy.missingParts.filter((p) => !p.isSpare)), spare: sum(copy.missingParts.filter((p) => p.isSpare)) }
}
