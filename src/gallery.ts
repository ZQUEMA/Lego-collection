import { characterNames, displayName, matchesFilter, type OwnedEntry } from './search'
import { countMissing } from './missing'
import type { CopyRecord, SetRecord } from './types'

export type SortKey = 'number' | 'name' | 'release' | 'completion' | 'parts' | 'characters' | 'added' | 'purchaseDate' | 'price'
export type Direction = 'asc' | 'desc'

export interface GallerySort {
  key: SortKey
  direction: Direction
}

export interface GalleryFilter {
  text: string
  built: '' | 'yes' | 'no'
  parts: '' | 'complete' | 'missing'
  box: '' | 'yes' | 'no'
  instructions: '' | 'yes' | 'no'
  copies: '' | 'single' | 'multiple'
  collection: string
  episode: string
}

export const SORTS: Record<SortKey, { label: string; direction: Direction }> = {
  number: { label: 'Numéro', direction: 'asc' },
  name: { label: 'Nom', direction: 'asc' },
  release: { label: 'Date de sortie', direction: 'desc' },
  completion: { label: 'Complétion', direction: 'asc' },
  parts: { label: 'Nombre de pièces', direction: 'desc' },
  characters: { label: 'Nombre de personnages', direction: 'desc' },
  added: { label: 'Date d’ajout', direction: 'desc' },
  purchaseDate: { label: 'Date d’achat', direction: 'desc' },
  price: { label: 'Prix d’achat', direction: 'desc' }
}

export const DEFAULT_SORT: GallerySort = { key: 'number', direction: 'asc' }

export const NO_FILTER: GalleryFilter = {
  text: '',
  built: '',
  parts: '',
  box: '',
  instructions: '',
  copies: '',
  collection: '',
  episode: ''
}

export function collectionLabel(set: SetRecord): string | undefined {
  return set.collection?.trim() || set.themeName
}

const missingCount = (copy: CopyRecord) => countMissing(copy).needed

const incompleteness = (copy: CopyRecord) => missingCount(copy) * 10 + Number(!copy.hasBox) + Number(!copy.hasInstructions)

const agrees = (choice: '' | 'yes' | 'no', value: boolean) => choice === '' || (choice === 'yes') === value

function copyMatches(copy: CopyRecord, f: GalleryFilter): boolean {
  return (
    agrees(f.built, copy.built) &&
    agrees(f.box, copy.hasBox) &&
    agrees(f.instructions, copy.hasInstructions) &&
    (f.parts === '' || (f.parts === 'complete') === (missingCount(copy) === 0))
  )
}

export function filterGallery(entries: OwnedEntry[], f: GalleryFilter): OwnedEntry[] {
  return entries.filter(
    ({ set, copies }) =>
      matchesFilter(set, { text: f.text }) &&
      (f.copies === '' || (f.copies === 'multiple') === copies.length > 1) &&
      (f.collection === '' || collectionLabel(set) === f.collection) &&
      (f.episode === '' || set.episode?.trim() === f.episode) &&
      copies.some((c) => copyMatches(c, f))
  )
}

export function activeFilterCount(f: GalleryFilter): number {
  return Object.entries(f).filter(([key, value]) => key !== 'text' && value !== '').length
}

function sortValue({ set, copies }: OwnedEntry, key: SortKey): string | number | undefined {
  switch (key) {
    case 'number':
      return set.setNum
    case 'name':
      return displayName(set)
    case 'release':
      return set.launchDate?.slice(0, 7) || (set.year ? String(set.year) : undefined)
    case 'completion':
      return Math.min(...copies.map(incompleteness))
    case 'parts':
      return set.numParts
    case 'characters':
      return characterNames(set).length
    case 'added':
      return Math.max(...copies.map((c) => c.createdAt))
    case 'purchaseDate':
      return copies
        .flatMap((c) => c.purchaseDate ?? [])
        .sort()
        .at(-1)
    case 'price': {
      const prices = copies.flatMap((c) => c.purchasePrice ?? [])
      return prices.length ? prices.reduce((a, b) => a + b, 0) : undefined
    }
  }
}

const compare = (a: string | number, b: string | number) =>
  typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'fr', { numeric: true })

export function sortGallery(entries: OwnedEntry[], { key, direction }: GallerySort): OwnedEntry[] {
  const sign = direction === 'asc' ? 1 : -1
  return entries
    .map((entry) => ({ entry, value: sortValue(entry, key) }))
    .sort((a, b) => {
      const tie = compare(a.entry.set.setNum, b.entry.set.setNum)
      if (a.value === undefined || b.value === undefined) return Number(a.value === undefined) - Number(b.value === undefined) || tie
      return sign * compare(a.value, b.value) || tie
    })
    .map(({ entry }) => entry)
}

export function distinctValues(entries: OwnedEntry[], pick: (set: SetRecord) => string | undefined, current: string): string[] {
  const values = new Set(entries.flatMap(({ set }) => pick(set)?.trim() || []))
  if (current) values.add(current)
  return [...values].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }))
}

export function restoreSort(saved: unknown): GallerySort {
  const s = saved as Partial<GallerySort> | null
  if (!s?.key || !Object.hasOwn(SORTS, s.key)) return DEFAULT_SORT
  return { key: s.key, direction: s.direction === 'desc' ? 'desc' : 'asc' }
}

export function restoreFilter(saved: unknown): GalleryFilter {
  return { ...NO_FILTER, ...(saved as Partial<GalleryFilter> | null) }
}
