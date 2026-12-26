import { describe, expect, it } from 'vitest'
import { availability, candidateIds, combineMissing, designNumber, orderId, orderLists, parseRefusedIds, pickABrickUrl, refuse, withInventoryIds } from './order'
import type { PartHit } from './rebrickable'
import type { MissingPart } from './types'

const missing = (more: Partial<MissingPart>): MissingPart => ({ id: 'a', source: 'inventory', name: 'Fez', quantity: 1, ...more })
const bar = missing({
  elementId: '6185316',
  elementIds: ['4566275', '4653208', '6093525', '6185316'],
  imageUrl: 'https://cdn.rebrickable.com/media/parts/elements/6093525.jpg'
})

describe('commande LEGO', () => {
  it('pointe vers la boutique française, avec plusieurs numéros au besoin', () => {
    expect(pickABrickUrl('6185316 6093525')).toBe('https://www.lego.com/fr-fr/pick-and-build/pick-a-brick?query=6185316%206093525')
  })
  it('retire la variante Rebrickable, inconnue de LEGO', () => {
    expect(designNumber('3070b')).toBe('3070')
    expect(designNumber('30372pr0001')).toBe('30372')
    expect(designNumber(undefined)).toBeUndefined()
  })
  it('essaie le numéro du set, puis celui de la photo, puis les plus récents', () => {
    expect(candidateIds(bar)).toEqual(['6185316', '6093525', '4653208', '4566275'])
  })
  it('ignore le numéro de la photo s’il n’est pas confirmé pour cette couleur', () => {
    expect(candidateIds({ ...bar, elementIds: ['6185316'] })).toEqual(['6185316'])
  })
  it('écrit la liste au format du modèle LEGO', () => {
    const list = [missing({ elementId: '300321', quantity: 18 }), missing({ elementId: '300121', quantity: 2 })]
    expect(orderLists(list)).toEqual(['elementId,quantity\r\n300321,18\r\n300121,2'])
  })
  it('additionne une pièce et son supplément, sans les pièces sans numéro', () => {
    const list = [missing({ elementId: '1', quantity: 2 }), missing({ elementId: '1', isSpare: true }), missing({ source: 'text' })]
    expect(orderLists(list)).toEqual(['elementId,quantity\r\n1,3'])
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
    const files = orderLists(Array.from({ length: 201 }, (_, i) => missing({ elementId: String(i + 1) })))
    expect(files.map((f) => f.split('\r\n').length - 1)).toEqual([200, 1])
  })
  it('complète les pièces déjà saisies avec l’inventaire, dans la bonne couleur', () => {
    const inventory: PartHit[] = [
      { partNum: '3024', name: 'Plate', colorName: 'Noir', colorId: 0, elementId: '10' },
      { partNum: '3024', name: 'Plate', colorName: 'Blanc', colorId: 15, elementId: '20' }
    ]
    const list = withInventoryIds([missing({ partNum: '3024', colorName: 'Blanc' }), missing({ source: 'text' })], inventory)
    expect(list.map((m) => [m.elementId, m.colorId])).toEqual([['20', 15], [undefined, undefined]])
  })
})

describe('pièces refusées par LEGO', () => {
  it('lit le fichier des pièces non disponibles', () => {
    const csv = 'elementId,quantity,error\r\n6185316,4,L’ID de l’élément est actuellement indisponible sur Pick a Brick\r\n"6073031","1","indisponible"\r\n'
    expect(parseRefusedIds(csv)).toEqual(['6185316', '6073031'])
  })
  it('passe au numéro suivant puis déclare la pièce introuvable', () => {
    const second = refuse(bar, new Set(['6185316']))
    expect(orderId(second)).toBe('6093525')
    expect(availability(second)).toBe('orderable')
    const none = ['6093525', '4653208', '4566275'].reduce((m, id) => refuse(m, new Set([id])), second)
    expect(availability(none)).toBe('refused')
    expect(orderLists([none])).toEqual([])
  })
  it('ne touche pas aux pièces acceptées', () => expect(refuse(bar, new Set(['1']))).toBe(bar))
  it('distingue une pièce sans numéro LEGO d’une pièce pas encore vérifiée', () => {
    expect(availability(missing({ source: 'text' }))).toBe('unnumbered')
    expect(availability(missing({ partNum: '3024' }))).toBe('unchecked')
    expect(availability(missing({ partNum: '3024', elementIds: [] }))).toBe('unnumbered')
  })
})
