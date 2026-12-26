import { useState } from 'react'
import { updateMissingParts } from '../db'
import { availability, orderId, orderLists, parseRefusedIds, pickABrickUrl, refuse, withInventoryIds } from '../order'
import { fetchElementIds, fetchSetParts } from '../rebrickable'
import type { CopyRecord, MissingPart } from '../types'

const PARALLEL_LOOKUPS = 3

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`

async function savePerCopy(copies: CopyRecord[], change: (m: MissingPart) => MissingPart): Promise<MissingPart[]> {
  const changed: MissingPart[] = []
  for (const copy of copies) {
    changed.push(...copy.missingParts.map(change))
    if (copy.missingParts.some((m) => change(m) !== m)) await updateMissingParts(copy.id, (list) => list.map(change))
  }
  return changed
}

async function resolveNumbers(copies: CopyRecord[], onProgress: (done: number, total: number) => void): Promise<MissingPart[]> {
  const byId = new Map<string, MissingPart>()
  for (const setNum of new Set(copies.map((c) => c.setNum))) {
    const parts = copies.filter((c) => c.setNum === setNum).flatMap((c) => c.missingParts)
    const incomplete = parts.some((p) => p.source === 'inventory' && p.colorId === undefined)
    for (const p of incomplete ? withInventoryIds(parts, await fetchSetParts(setNum)) : parts) byId.set(p.id, p)
  }

  const lookups = new Map<string, { partNum: string; colorId: number }>()
  const lookupKey = (p: MissingPart) => `${p.partNum}|${p.colorId}`
  for (const p of byId.values())
    if (p.partNum && p.colorId !== undefined && !p.elementIds) lookups.set(lookupKey(p), { partNum: p.partNum, colorId: p.colorId })
  const found = new Map<string, string[]>()
  const queue = [...lookups]
  await Promise.all(
    Array.from({ length: PARALLEL_LOOKUPS }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        found.set(next[0], await fetchElementIds(next[1].partNum, next[1].colorId))
        onProgress(found.size, lookups.size)
      }
    })
  )

  return savePerCopy(copies, (m) => {
    const known = byId.get(m.id)
    if (!known) return m
    const elementIds = m.elementIds ?? found.get(lookupKey(known))
    if (known === m && elementIds === m.elementIds) return m
    return { ...m, colorId: known.colorId, elementId: known.elementId, imageUrl: known.imageUrl, elementIds }
  })
}

export function OrderParts({ copies, fileName }: { copies: CopyRecord[]; fileName: string }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const hasRefusals = copies.some((c) => c.missingParts.some((p) => p.refusedIds?.length))

  async function run(task: () => Promise<string>) {
    setBusy('Préparation…')
    setMessage(null)
    try {
      setMessage(await task())
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(null)
    }
  }

  function save(files: string[], name: string) {
    files.forEach((file, i) => download(`${name}${files.length > 1 ? `-${i + 1}` : ''}.csv`, file))
  }

  const exportList = () =>
    run(async () => {
      const parts = await resolveNumbers(copies, (done, total) => setBusy(`Numéros LEGO ${done}/${total}…`))
      const files = orderLists(parts)
      save(files, fileName)
      const excluded = parts.filter((p) => availability(p) !== 'orderable').length
      return [
        files.length === 0 ? 'Aucune pièce à commander chez LEGO.' : `${plural(files.length, 'liste téléchargée', 'listes téléchargées')}. Sur Pick a Brick, touche « Envoyer la liste » (l'icône ⤒ sur téléphone).`,
        excluded ? `⚠ ${plural(excluded, 'référence')} hors liste, à trouver ailleurs.` : '',
        files.length ? 'Si LEGO signale des « Pièces non disponibles », télécharge son fichier CSV et importe-le ici.' : ''
      ]
        .filter(Boolean)
        .join(' ')
    })

  const importRefused = (file: File) =>
    run(async () => {
      const refused = new Set(parseRefusedIds(await file.text()))
      const before = (await resolveNumbers(copies, () => undefined)).filter((p) => refused.has(orderId(p) ?? ''))
      if (before.length === 0) return 'Ce fichier ne contient aucune pièce de cette liste.'
      const concerned = new Set(before.map((p) => p.id))
      const fresh = copies.map((c) => ({ ...c, missingParts: before.filter((p) => c.missingParts.some((m) => m.id === p.id)) }))
      const after = (await savePerCopy(fresh, (m) => (concerned.has(m.id) ? refuse(m, refused) : m))).filter((p) => concerned.has(p.id))
      const retry = after.filter((p) => availability(p) === 'orderable')
      const lost = after.length - retry.length
      save(orderLists(retry), `${fileName}-rechange`)
      return [
        retry.length ? `${plural(retry.length, 'référence')} avec un autre numéro : envoie aussi la liste « rechange » à LEGO.` : '',
        lost ? `⚠ ${plural(lost, 'référence')} introuvable${lost > 1 ? 's' : ''} chez LEGO.` : ''
      ]
        .filter(Boolean)
        .join(' ')
    })

  const forgetRefusals = () =>
    run(async () => {
      await savePerCopy(copies, (m) => (m.refusedIds ? { ...m, refusedIds: undefined } : m))
      return 'Toutes les pièces seront de nouveau proposées à LEGO.'
    })

  return (
    <div className="order">
      <div className="actions">
        <button type="button" className="btn small" disabled={busy !== null || copies.length === 0} onClick={() => void exportList()}>
          {busy ?? 'Télécharger la liste LEGO'}
        </button>
        <a className="btn small" href={pickABrickUrl()} target="_blank" rel="noreferrer">
          Ouvrir Pick a Brick ↗
        </a>
        <label className="btn small filebtn">
          Importer les refus LEGO
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={busy !== null || copies.length === 0}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void importRefused(file)
            }}
          />
        </label>
        {hasRefusals ? (
          <button type="button" className="btn small" disabled={busy !== null} onClick={() => void forgetRefusals()}>
            Oublier les refus
          </button>
        ) : null}
      </div>
      <p className="muted small">LEGO ne vend pas toutes les pièces. Celles qu'il refuse sont signalées ici après import de son fichier.</p>
      {message ? (
        <p className="small" role="status">
          {message}
        </p>
      ) : null}
    </div>
  )
}
