import { describe, expect, it } from 'vitest'
import { spareParts } from './missing'
import type { PartHit } from './rebrickable'

const part = (partNum: string, name: string, more: Partial<PartHit> = {}): PartHit => ({ partNum, name, colorName: 'Noir', quantity: 1, isSpare: true, ...more })

describe('spareParts', () => {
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
})
