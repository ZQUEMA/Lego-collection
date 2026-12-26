import { describe, expect, it } from 'vitest'
import { countPieces, splitSpares } from './missing'
import type { PartHit } from './rebrickable'

const part = (partNum: string, name: string, more: Partial<PartHit> = {}): PartHit => ({ partNum, name, colorName: 'Noir', quantity: 1, isSpare: true, ...more })

const spareParts = (parts: PartHit[]) => splitSpares(parts).spares

describe('splitSpares', () => {
  it('ne garde que les pièces de rechange', () => {
    expect(spareParts([part('1', 'Tile'), part('2', 'Tile', { isSpare: false })]).map((p) => p.partNum)).toEqual(['1'])
  })
  it('additionne une même pièce de même couleur et sépare les couleurs', () => {
    const list = spareParts([part('1', 'Tile'), part('1', 'Tile', { quantity: 2 }), part('1', 'Tile', { colorName: 'Blanc' })])
    expect(list.map((p) => [p.colorName, p.quantity])).toEqual([
      ['Noir', 3],
      ['Blanc', 1]
    ])
  })
  it('range par nom français', () => {
    expect(spareParts([part('1', 'Tile 1 x 1'), part('2', 'Brick 1 x 1')]).map((p) => p.partNum)).toEqual(['2', '1'])
  })
  it('met à part le surplus d’un sachet d’outils, même si une partie sert dans le set', () => {
    const pack = [
      part('50018c', 'Tool Socket Wrench', { quantity: 2, isSpare: false }),
      part('50018c', 'Tool Socket Wrench', { quantity: 2 }),
      part('50018e', 'Tool Connector', { quantity: 4 }),
      part('50018f', 'Tool Crank', { quantity: 4, isSpare: false })
    ]
    const { spares, packSurplus } = splitSpares([...pack, part('3024', 'Plate 1 x 1')])
    expect(spares.map((p) => p.partNum)).toEqual(['3024'])
    expect(packSurplus.map((p) => p.partNum)).toEqual(['50018e', '50018c'])
    expect(countPieces(packSurplus)).toBe(6)
  })
  it('ne prend pas deux variantes d’une même pièce pour un sachet', () => {
    expect(spareParts([part('48729a', 'Bar'), part('48729b', 'Bar')])).toHaveLength(2)
  })
})
