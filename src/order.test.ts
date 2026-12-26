import { describe, expect, it } from 'vitest'
import { combineMissing, designNumber, orderLists, pickABrickUrl, withElementIds } from './order'
import type { PartHit } from './rebrickable'
import type { MissingPart } from './types'

const missing = (more: Partial<MissingPart>): MissingPart => ({ id: 'a', source: 'inventory', name: 'Fez', quantity: 1, ...more })

describe('commande LEGO', () => {
  it('pointe vers la pièce dans la boutique française', () => {
    expect(pickABrickUrl('6431826')).toBe('https://www.lego.com/fr-fr/pick-and-build/pick-a-brick?query=6431826')
  })
  it('retire la variante Rebrickable, inconnue de LEGO', () => {
    expect(designNumber('3070b')).toBe('3070')
    expect(designNumber('30372pr0001')).toBe('30372')
    expect(designNumber(undefined)).toBeUndefined()
  })
  it('écrit la liste au format du modèle LEGO', () => {
    const list = [missing({ elementId: '300321', quantity: 18 }), missing({ elementId: '300121', quantity: 2 })]
    expect(orderLists(list)).toEqual({ files: ['elementId,quantity\r\n300321,18\r\n300121,2'], skipped: 0 })
  })
  it('additionne une pièce et son supplément, et compte celles sans numéro', () => {
    const list = [missing({ elementId: '1', quantity: 2 }), missing({ elementId: '1', isSpare: true }), missing({ source: 'text' })]
    expect(orderLists(list)).toEqual({ files: ['elementId,quantity\r\n1,3'], skipped: 1 })
  })
  it('regroupe la même pièce de plusieurs sets, sans mélanger couleurs ni textes libres', () => {
    const list = [
      missing({ id: 'a', elementId: '1', quantity: 2 }),
      missing({ id: 'b', elementId: '1', quantity: 3 }),
      missing({ id: 'c', elementId: '2' }),
      missing({ id: 'd', partNum: '3024', colorName: 'Noir' }),
      missing({ id: 'e', partNum: '3024', colorName: 'Blanc' }),
      missing({ id: 'f', source: 'text' }),
      missing({ id: 'g', source: 'text' })
    ]
    expect(combineMissing(list).map((m) => [m.id, m.quantity])).toEqual([['a', 5], ['c', 1], ['d', 1], ['e', 1], ['f', 1], ['g', 1]])
  })
  it('coupe au-delà de 200 pièces différentes', () => {
    const { files } = orderLists(Array.from({ length: 201 }, (_, i) => missing({ elementId: String(i + 1) })))
    expect(files.map((f) => f.split('\r\n').length - 1)).toEqual([200, 1])
  })
  it('ne produit aucun fichier sans numéro d’élément', () => {
    expect(orderLists([missing({})]).files).toEqual([])
  })
  it('complète les pièces déjà saisies avec l’inventaire, dans la bonne couleur', () => {
    const inventory: PartHit[] = [
      { partNum: '3024', name: 'Plate', colorName: 'Noir', elementId: '10' },
      { partNum: '3024', name: 'Plate', colorName: 'Blanc', elementId: '20' }
    ]
    const list = withElementIds([missing({ partNum: '3024', colorName: 'Blanc' }), missing({ source: 'text' })], inventory)
    expect(list.map((m) => m.elementId)).toEqual(['20', undefined])
  })
})
