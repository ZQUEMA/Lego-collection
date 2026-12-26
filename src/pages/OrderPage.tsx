import { useState } from 'react'
import { LegoLinks } from '../components/LegoLinks'
import { OrderParts } from '../components/OrderParts'
import { useOwned } from '../hooks'
import { englishToFrench } from '../i18n'
import { combineMissing, isElsewhere } from '../order'
import { displayName, shortNumber } from '../search'
import type { CopyRecord, MissingPart } from '../types'

const pieces = (parts: MissingPart[]) => parts.reduce((n, p) => n + p.quantity, 0)
const partsOf = (copies: CopyRecord[]) => copies.flatMap((c) => c.missingParts)

function PartList({ parts }: { parts: MissingPart[] }) {
  return (
    <ul className="parts">
      {parts.map((p) => (
        <li key={p.id}>
          {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" /> : <span className="noimg">✎</span>}
          <span className="pname">
            {englishToFrench(p.name)}
            <small>{[p.partNum, p.colorName].filter(Boolean).join(' · ')}</small>
            <LegoLinks part={p} />
          </span>
          <strong>×{p.quantity}</strong>
        </li>
      ))}
    </ul>
  )
}

export function OrderPage() {
  const owned = useOwned()
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set())
  if (!owned) return null

  const sets = owned
    .filter((e) => partsOf(e.copies).length > 0)
    .sort((a, b) => a.set.setNum.localeCompare(b.set.setNum, 'fr', { numeric: true }))
  if (sets.length === 0) return <p className="empty muted">Aucune pièce manquante dans ta collection.</p>

  const copies = sets.filter((e) => !excluded.has(e.set.setNum)).flatMap((e) => e.copies.filter((c) => c.missingParts.length > 0))
  const parts = combineMissing(partsOf(copies))
  const elsewhere = parts.filter(isElsewhere)
  const orderable = parts.filter((p) => !isElsewhere(p))
  const toggle = (setNum: string) => {
    const next = new Set(excluded)
    if (!next.delete(setNum)) next.add(setNum)
    setExcluded(next)
  }

  return (
    <section>
      <h1>Commander les pièces manquantes</h1>
      <div className="panel">
        <h2>Pour quels sets ?</h2>
        {sets.map(({ set, copies }) => (
          <label key={set.setNum} className="inline orderset">
            <input type="checkbox" checked={!excluded.has(set.setNum)} onChange={() => toggle(set.setNum)} />
            <span>
              {shortNumber(set.setNum)} · {displayName(set)} ({pieces(partsOf(copies))})
            </span>
          </label>
        ))}
        <OrderParts copies={copies} fileName="pieces-manquantes" />
      </div>
      {elsewhere.length ? (
        <div className="panel warnpanel">
          <h2>⚠ À trouver ailleurs ({pieces(elsewhere)})</h2>
          <PartList parts={elsewhere} />
        </div>
      ) : null}
      <div className="panel">
        <h2>À commander chez LEGO ({pieces(orderable)})</h2>
        <PartList parts={orderable} />
      </div>
    </section>
  )
}
