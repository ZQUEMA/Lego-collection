import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SORT,
  NO_FILTER,
  activeFilterCount,
  collectionLabel,
  distinctValues,
  filterGallery,
  restoreSort,
  sortGallery,
  type Direction,
  type GalleryFilter,
  type SortKey
} from './gallery'
import type { OwnedEntry } from './search'
import type { CopyRecord, MissingPart, SetRecord } from './types'

const set = (setNum: string, year: number, more: Partial<SetRecord> = {}): SetRecord => ({
  setNum,
  name: setNum,
  year,
  minifigs: [],
  updatedAt: 1,
  ...more
})

const copy = (more: Partial<CopyRecord> = {}): CopyRecord => ({
  id: 'x',
  setNum: 'x',
  hasBox: true,
  hasInstructions: true,
  hasSpareParts: true,
  missingParts: [],
  built: true,
  createdAt: 1,
  updatedAt: 1,
  ...more
})

const missing = (quantity: number): MissingPart => ({ id: 'p', source: 'text', name: 'Brique', quantity })

const deathStar: OwnedEntry = {
  set: set('10188-1', 2008, { nameFr: 'Étoile de la Mort', numParts: 3803, themeName: 'Star Wars' }),
  copies: [copy({ missingParts: [missing(3)], purchasePrice: 400, purchaseDate: '2015-03-01', createdAt: 5 })]
}
const xwing: OwnedEntry = {
  set: set('7140-1', 1999, { nameFr: 'Aile-X', numParts: 263, launchDate: '1999-05', episode: 'Épisode IV' }),
  copies: [copy({ hasBox: false, built: true, createdAt: 9 }), copy({ built: false, hasBox: true, hasInstructions: false })]
}
const executor: OwnedEntry = {
  set: set('75356-1', 2023, { nameFr: 'Zeta', collection: 'Starship Collection', launchDate: '2023-05-01' }),
  copies: [copy({ purchasePrice: 60, purchaseDate: '2023-06-01', createdAt: 2 })]
}
const all = [executor, deathStar, xwing]
const nums = (list: OwnedEntry[]) => list.map((e) => e.set.setNum.replace('-1', ''))

describe('sortGallery', () => {
  const by = (key: SortKey, direction: Direction) => nums(sortGallery(all, { key, direction }))

  it('range par numéro croissant par défaut, en valeur numérique', () => {
    expect(nums(sortGallery(all, DEFAULT_SORT))).toEqual(['7140', '10188', '75356'])
  })
  it('inverse le sens', () => expect(by('number', 'desc')).toEqual(['75356', '10188', '7140']))
  it('trie par nom français sans être gêné par les accents', () => expect(by('name', 'asc')).toEqual(['7140', '10188', '75356']))
  it('trie par sortie, avec l’année quand le mois manque', () => expect(by('release', 'desc')).toEqual(['75356', '10188', '7140']))
  it('met les plus complets d’abord et les pièces manquantes en dernier', () => {
    expect(by('completion', 'asc')).toEqual(['75356', '7140', '10188'])
  })
  it('laisse les valeurs inconnues à la fin dans les deux sens', () => {
    expect(by('price', 'desc')).toEqual(['10188', '75356', '7140'])
    expect(by('price', 'asc')).toEqual(['75356', '10188', '7140'])
    expect(by('parts', 'asc')).toEqual(['7140', '10188', '75356'])
    expect(by('purchaseDate', 'desc')).toEqual(['75356', '10188', '7140'])
  })
  it('trie par dernier ajout', () => expect(by('added', 'desc')).toEqual(['7140', '10188', '75356']))
})

describe('filterGallery', () => {
  const keep = (f: Partial<GalleryFilter>) => nums(filterGallery(all, { ...NO_FILTER, ...f }))

  it('garde tout sans filtre', () => expect(keep({})).toHaveLength(3))
  it('garde un set dont un seul exemplaire est démonté', () => {
    expect(keep({ built: 'no' })).toEqual(['7140'])
    expect(keep({ built: 'yes' })).toHaveLength(3)
  })
  it('exige qu’un même exemplaire remplisse tous les critères', () => {
    expect(keep({ box: 'no' })).toEqual(['7140'])
    expect(keep({ box: 'no', built: 'no' })).toEqual([])
  })
  it('sépare les sets complets des sets à compléter', () => {
    expect(keep({ parts: 'missing' })).toEqual(['10188'])
    expect(keep({ parts: 'complete' })).toEqual(['75356', '7140'])
  })
  it('filtre par notice, doublons, collection, épisode et texte', () => {
    expect(keep({ instructions: 'no' })).toEqual(['7140'])
    expect(keep({ copies: 'multiple' })).toEqual(['7140'])
    expect(keep({ collection: 'Star Wars' })).toEqual(['10188'])
    expect(keep({ episode: 'Épisode IV' })).toEqual(['7140'])
    expect(keep({ text: 'etoile' })).toEqual(['10188'])
  })
  it('ne compte pas le texte parmi les filtres actifs', () => {
    expect(activeFilterCount({ ...NO_FILTER, text: 'x', built: 'yes', box: 'no' })).toBe(2)
  })
})

describe('réglages', () => {
  it('propose les collections possédées et garde celle déjà choisie', () => {
    expect(distinctValues(all, collectionLabel, 'Disparue')).toEqual(['Disparue', 'Star Wars', 'Starship Collection'])
  })
  it('revient au numéro quand le tri enregistré est illisible', () => {
    expect(restoreSort(null)).toEqual(DEFAULT_SORT)
    expect(restoreSort({ key: 'inconnu', direction: 'asc' })).toEqual(DEFAULT_SORT)
    expect(restoreSort({ key: 'name', direction: 'desc' })).toEqual({ key: 'name', direction: 'desc' })
  })
})
