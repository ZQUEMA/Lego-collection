import { useEffect, useMemo, useState } from 'react'
import { englishToFrench, fold } from '../i18n'
import { changeMissing, mergeParts, missingOf, partKey, splitSpares } from '../missing'
import { fetchSetParts, type PartHit } from '../rebrickable'
import type { MissingPart } from '../types'

type View = 'all' | 'missing' | 'spare' | 'surplus'

interface Props {
  setNum: string
  missing: MissingPart[]
  onChange: (change: (missing: MissingPart[]) => MissingPart[]) => void
}

export function PartsChecklist({ setNum, missing, onChange }: Props) {
  const [inventory, setInventory] = useState<PartHit[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<View>('all')
  const [filter, setFilter] = useState('')

  useEffect(() => {
    fetchSetParts(setNum)
      .then((parts) => setInventory(mergeParts(parts)))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
  }, [setNum])

  const found = useMemo(() => {
    const words = fold(filter).split(/\s+/).filter(Boolean)
    return (inventory ?? []).filter((p) => {
      const hay = fold(`${p.name} ${englishToFrench(p.name)} ${p.partNum} ${p.colorName ?? ''}`)
      return words.every((w) => hay.includes(w))
    })
  }, [inventory, filter])

  const surplusKeys = useMemo(() => new Set(splitSpares(inventory ?? []).packSurplus.map(partKey)), [inventory])

  if (error) return <p className="error">{error}</p>
  if (!inventory) return <p className="muted">Chargement de l'inventaire…</p>

  const views: Record<View, { label: string; parts: PartHit[] }> = {
    all: { label: 'Toutes', parts: found },
    missing: { label: 'Manquantes', parts: found.filter((p) => missingOf(missing, p) > 0) },
    spare: { label: 'Supplémentaires', parts: found.filter((p) => p.isSpare && !surplusKeys.has(partKey(p))) },
    surplus: { label: 'Surplus', parts: found.filter((p) => surplusKeys.has(partKey(p))) }
  }
  const shown = views[view].parts

  return (
    <>
      <div className="seg">
        {(Object.keys(views) as View[]).filter((v) => v !== 'surplus' || surplusKeys.size > 0).map((v) => (
          <button key={v} type="button" className={view === v ? 'on' : ''} aria-pressed={view === v} onClick={() => setView(v)}>
            {views[v].label} ({views[v].parts.length})
          </button>
        ))}
      </div>
      <input
        type="search"
        aria-label="Filtrer les pièces"
        placeholder="Filtrer (ex. plaque, 3004, noir)…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      {shown.length === 0 ? <p className="muted small">Aucune pièce ici.</p> : null}
      <ul className="parts checklist">
        {shown.map((p) => {
          const total = p.quantity ?? 1
          const lacking = missingOf(missing, p)
          const name = englishToFrench(p.name)
          return (
            <li key={partKey(p)} className={lacking ? 'lacking' : ''}>
              {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" /> : <span className="noimg">?</span>}
              <span className="pname">
                {name}
                <small>{[p.partNum, p.colorName, `×${total}`, surplusKeys.has(partKey(p)) ? 'en surplus' : p.isSpare ? 'supplémentaire' : null].filter(Boolean).join(' · ')}</small>
              </span>
              <span className="stepper">
                <button
                  type="button"
                  className="btn small"
                  disabled={lacking === 0}
                  aria-label={`Une de moins manquante : ${name}`}
                  onClick={() => onChange((list) => changeMissing(list, p, -1))}
                >
                  −
                </button>
                <strong>{lacking}</strong>
                <button
                  type="button"
                  className="btn small"
                  disabled={lacking >= total}
                  aria-label={`Une de plus manquante : ${name}`}
                  onClick={() => onChange((list) => changeMissing(list, p, 1))}
                >
                  +
                </button>
              </span>
            </li>
          )
        })}
      </ul>
    </>
  )
}
