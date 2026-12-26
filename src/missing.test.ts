import { describe, expect, it } from 'vitest'
import { changeMissing, countMissing, mergeParts, missingOf } from './missing'
import { NO_FILTER, filterGallery } from './gallery'
import { blankCopy } from './db'
import type { PartHit } from './rebrickable'
import type { MissingPart } from './types'

const plate: PartHit = { partNum: '3024', name: 'Plate 1 x 1', colorName: 'Noir', quantity: 2 }
const sparePlate: PartHit = { ...plate, quantity: 1, isSpare: true }
const text: MissingPart = { id: 't', source: 'text', name: 'un truc gris', quantity: 1 }

describe('pointage des pièces', () => {
  it('ajoute puis retire une pièce sans toucher aux autres', () => {
    const one = changeMissing([text], plate, 1)
    expect(missingOf(one, plate)).toBe(1)
    expect(changeMissing(one, plate, -1)).toEqual([text])
  })
  it('ne dépasse ni la quantité du set ni zéro', () => {
    const many = [1, 1, 1].reduce((list, d) => changeMissing(list, plate, d), [] as MissingPart[])
    expect(missingOf(many, plate)).toBe(2)
    expect(changeMissing([], plate, -1)).toEqual([])
  })
  it('garde la même ligne quand la quantité change', () => {
    const one = changeMissing([], plate, 1)
    const two = changeMissing(one, plate, 1)
    expect(two).toHaveLength(1)
    expect(two[0].id).toBe(one[0].id)
  })
  it('regroupe les doublons saisis avant', () => {
    const old = (id: string): MissingPart => ({ id, source: 'inventory', name: plate.name, partNum: '3024', colorName: 'Noir', quantity: 1 })
    expect(changeMissing([old('a'), text, old('b')], plate, -1)).toEqual([old('a'), text])
  })
  it('sépare la pièce du set et la même en supplément', () => {
    const list = changeMissing([], sparePlate, 1)
    expect(missingOf(list, plate)).toBe(0)
    expect(missingOf(list, sparePlate)).toBe(1)
  })
  it('laisse complet un set à qui il ne manque que des pièces supplémentaires', () => {
    const copy = { ...blankCopy('1-1'), missingParts: changeMissing([], sparePlate, 1) }
    expect(countMissing(copy)).toEqual({ needed: 0, spare: 1 })
    const entries = [{ set: { setNum: '1-1', name: 'x', year: 2000, minifigs: [], updatedAt: 1 }, copies: [copy] }]
    expect(filterGallery(entries, { ...NO_FILTER, parts: 'complete' })).toHaveLength(1)
  })
  it('additionne les lignes identiques de l’inventaire', () => {
    expect(mergeParts([plate, plate, sparePlate]).map((p) => p.quantity)).toEqual([4, 1])
  })
})
