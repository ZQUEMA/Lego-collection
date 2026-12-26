import { useState } from 'react'
import { updateMissingParts } from '../db'
import { orderLists, pickABrickUrl, withElementIds } from '../order'
import { fetchSetParts, type PartHit } from '../rebrickable'
import type { CopyRecord, MissingPart } from '../types'

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function instructions(fileCount: number): string {
  if (fileCount === 0) return 'Aucune pièce avec un numéro LEGO.'
  if (fileCount === 1) return 'Liste téléchargée. Sur Pick a Brick, touche « Envoyer la liste » et choisis ce fichier.'
  return `${fileCount} listes téléchargées (200 pièces différentes maximum chacune). Envoie-les une par une sur Pick a Brick.`
}

const lacksId = (copy: CopyRecord) => copy.missingParts.some((p) => p.source === 'inventory' && !p.elementId)

async function resolveParts(copies: CopyRecord[]): Promise<MissingPart[]> {
  const inventories = new Map<string, PartHit[]>()
  for (const { setNum } of copies.filter(lacksId)) if (!inventories.has(setNum)) inventories.set(setNum, await fetchSetParts(setNum))
  const resolved: MissingPart[] = []
  for (const copy of copies) {
    const inventory = lacksId(copy) ? inventories.get(copy.setNum) : undefined
    if (inventory) await updateMissingParts(copy.id, (list) => withElementIds(list, inventory))
    resolved.push(...(inventory ? withElementIds(copy.missingParts, inventory) : copy.missingParts))
  }
  return resolved
}

export function OrderParts({ copies, fileName }: { copies: CopyRecord[]; fileName: string }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function exportList() {
    setBusy(true)
    setMessage(null)
    try {
      const { files, skipped } = orderLists(await resolveParts(copies))
      files.forEach((file, i) => download(`${fileName}${files.length > 1 ? `-${i + 1}` : ''}.csv`, file))
      const done = instructions(files.length)
      setMessage(skipped ? `${done} ${skipped} référence${skipped > 1 ? 's' : ''} sans numéro LEGO à chercher à la main.` : done)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="order">
      <div className="actions">
        <button type="button" className="btn small" disabled={busy || copies.length === 0} onClick={() => void exportList()}>
          {busy ? 'Préparation…' : 'Télécharger la liste LEGO'}
        </button>
        <a className="btn small" href={pickABrickUrl()} target="_blank" rel="noreferrer">
          Ouvrir Pick a Brick ↗
        </a>
      </div>
      {message ? (
        <p className="muted small" role="status">
          {message}
        </p>
      ) : null}
    </div>
  )
}
