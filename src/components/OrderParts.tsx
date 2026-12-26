import { useState } from 'react'
import { updateMissingParts } from '../db'
import { orderLists, pickABrickUrl, withElementIds } from '../order'
import { fetchSetParts } from '../rebrickable'
import { shortNumber } from '../search'
import type { CopyRecord } from '../types'

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function OrderParts({ copy }: { copy: CopyRecord }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function exportList() {
    setBusy(true)
    setMessage(null)
    try {
      let parts = copy.missingParts
      if (parts.some((p) => p.source === 'inventory' && !p.elementId)) {
        const inventory = await fetchSetParts(copy.setNum)
        parts = withElementIds(parts, inventory)
        await updateMissingParts(copy.id, (list) => withElementIds(list, inventory))
      }
      const { files, skipped } = orderLists(parts)
      files.forEach((file, i) => download(`pieces-${shortNumber(copy.setNum)}${files.length > 1 ? `-${i + 1}` : ''}.csv`, file))
      const done = files.length ? 'Liste téléchargée. Sur Pick a Brick, touche « Envoyer la liste » et choisis ce fichier.' : 'Aucune pièce avec un numéro LEGO.'
      setMessage(skipped ? `${done} ${skipped} pièce${skipped > 1 ? 's' : ''} sans numéro LEGO à chercher à la main.` : done)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="order">
      <div className="actions">
        <button type="button" className="btn small" disabled={busy} onClick={() => void exportList()}>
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
