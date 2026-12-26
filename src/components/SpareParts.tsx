import { useState } from 'react'
import { englishToFrench } from '../i18n'
import { spareParts } from '../missing'
import { fetchSetParts, type PartHit } from '../rebrickable'

export function SpareParts({ setNum }: { setNum: string }) {
  const [parts, setParts] = useState<PartHit[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const total = parts?.reduce((n, p) => n + (p.quantity ?? 1), 0)

  async function load() {
    if (parts || loading) return
    setLoading(true)
    setError(null)
    try {
      setParts(spareParts(await fetchSetParts(setNum)))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <details
      className="panel spares"
      onToggle={(e) => {
        if (e.currentTarget.open) void load()
      }}
    >
      <summary>Pièces supplémentaires{total === undefined ? '' : ` (${total})`}</summary>
      {loading ? <p className="muted small">Chargement…</p> : null}
      {error ? (
        <div className="row">
          <span className="error">{error}</span>
          <button type="button" className="btn small" onClick={() => void load()}>
            Réessayer
          </button>
        </div>
      ) : null}
      {parts?.length === 0 ? <p className="muted small">Rebrickable n’en indique aucune pour ce set.</p> : null}
      {parts?.length ? (
        <ul className="parts">
          {parts.map((p) => (
            <li key={`${p.partNum}-${p.colorName}`}>
              {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" /> : <span className="noimg">?</span>}
              <span className="pname">
                {englishToFrench(p.name)}
                <small>{[p.partNum, p.colorName].filter(Boolean).join(' · ')}</small>
              </span>
              <strong>×{p.quantity ?? 1}</strong>
            </li>
          ))}
        </ul>
      ) : null}
    </details>
  )
}
