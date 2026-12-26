import { useState } from 'react'
import { englishToFrench } from '../i18n'
import { newId } from '../db'
import { searchParts, type PartHit } from '../rebrickable'
import type { MissingPart, MissingPartSource } from '../types'
import { PartsChecklist } from './PartsChecklist'

interface Props {
  setNum: string
  missing: MissingPart[]
  onChange: (change: (missing: MissingPart[]) => MissingPart[]) => void
  onClose: () => void
}

function PartGrid({ parts, onPick }: { parts: PartHit[]; onPick: (p: PartHit) => void }) {
  return (
    <ul className="partgrid">
      {parts.map((p, i) => (
        <li key={`${p.partNum}-${p.colorName}-${i}`}>
          <button type="button" onClick={() => onPick(p)}>
            {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" /> : <span className="noimg">?</span>}
            <span className="pname">{englishToFrench(p.name)}</span>
            <small>
              {[p.partNum, p.colorName, p.quantity ? `×${p.quantity}` : null].filter(Boolean).join(' · ')}
            </small>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function MissingPartsDialog({ setNum, missing, onChange, onClose }: Props) {
  const [tab, setTab] = useState<MissingPartSource>('inventory')
  const [catalogQ, setCatalogQ] = useState('')
  const [catalog, setCatalog] = useState<PartHit[] | null>(null)
  const [text, setText] = useState('')
  const [qty, setQty] = useState(1)
  const [error, setError] = useState<string | null>(null)

  const add = (part: MissingPart) => {
    onChange((list) => [...list, part])
    onClose()
  }

  return (
    <div className="dialog" role="dialog" aria-modal onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row">
          <h3>Pièces manquantes</h3>
          <button className="btn small" onClick={onClose}>
            Fermer
          </button>
        </div>
        <div className="seg">
          <button className={tab === 'inventory' ? 'on' : ''} onClick={() => setTab('inventory')}>
            Inventaire du set
          </button>
          <button className={tab === 'catalog' ? 'on' : ''} onClick={() => setTab('catalog')}>
            Autre pièce
          </button>
          <button className={tab === 'text' ? 'on' : ''} onClick={() => setTab('text')}>
            Texte libre
          </button>
        </div>
        {tab !== 'inventory' ? (
          <label className="inline">
            Quantité manquante
            <input type="number" min="1" className="qty" value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
          </label>
        ) : null}
        {error ? <p className="error">{error}</p> : null}

        {tab === 'inventory' ? <PartsChecklist setNum={setNum} missing={missing} onChange={onChange} /> : null}

        {tab === 'catalog' ? (
          <>
            <form
              className="toolbar"
              onSubmit={(e) => {
                e.preventDefault()
                setCatalog(null)
                searchParts(catalogQ)
                  .then(setCatalog)
                  .catch((err) => setError(String(err)))
              }}
            >
              <input type="search" placeholder="Nom ou référence (ex. plaque 2 x 4, 3004)" value={catalogQ} onChange={(e) => setCatalogQ(e.target.value)} />
              <button className="btn primary">Chercher</button>
            </form>
            {catalog ? <PartGrid parts={catalog} onPick={(p) => add({ id: newId(), source: 'catalog', name: p.name, partNum: p.partNum, imageUrl: p.imageUrl, quantity: qty })} /> : null}
          </>
        ) : null}

        {tab === 'text' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (text.trim()) add({ id: newId(), source: 'text', name: text.trim(), quantity: qty })
            }}
          >
            <textarea rows={3} placeholder="ex. 2 tuiles grises 1x2" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn primary">Ajouter</button>
          </form>
        ) : null}
      </div>
    </div>
  )
}
