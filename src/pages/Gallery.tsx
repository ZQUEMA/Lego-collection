import { useMemo, useState } from 'react'
import { SetCard, copiesBadge } from '../components/SetCard'
import {
  NO_FILTER,
  SORTS,
  activeFilterCount,
  collectionLabel,
  distinctValues,
  filterGallery,
  restoreFilter,
  restoreSort,
  sortGallery,
  type GalleryFilter,
  type SortKey
} from '../gallery'
import { useOwned, useStored } from '../hooks'
import { href } from '../router'
import { displayName } from '../search'

const YES_NO = (yes: string, no: string): [string, string][] => [
  ['yes', yes],
  ['no', no]
]

const CHOICES: { key: keyof GalleryFilter; label: string; options: [string, string][] }[] = [
  { key: 'built', label: 'Construction', options: YES_NO('Monté', 'Non monté') },
  { key: 'parts', label: 'Complétion', options: [['complete', 'Complet'], ['missing', 'Pièces manquantes']] },
  { key: 'box', label: 'Boîte', options: YES_NO('Avec boîte', 'Sans boîte') },
  { key: 'instructions', label: 'Notice', options: YES_NO('Avec notice', 'Sans notice') },
  { key: 'copies', label: 'Exemplaires', options: [['single', 'Un seul'], ['multiple', 'En double']] }
]

export function Gallery() {
  const owned = useOwned()
  const [sort, setSort] = useStored('gallery-sort', localStorage, restoreSort)
  const [filter, setFilter] = useStored('gallery-filter', sessionStorage, restoreFilter)
  const active = activeFilterCount(filter)
  const [open, setOpen] = useState(active > 0)
  const list = useMemo(() => sortGallery(filterGallery(owned ?? [], filter), sort), [owned, filter, sort])
  if (!owned) return null
  if (owned.length === 0)
    return (
      <section className="empty">
        <p>Ta galerie est vide.</p>
        <a className="btn primary" href={href({ name: 'add' })}>
          Ajouter un premier set
        </a>
      </section>
    )

  const copies = list.reduce((n, e) => n + e.copies.length, 0)
  const toOrder = owned.flatMap((e) => e.copies).flatMap((c) => c.missingParts).reduce((n, p) => n + p.quantity, 0)
  const narrowed = active > 0 || filter.text.trim() !== ''
  const ascending = sort.direction === 'asc'
  const patch = (p: Partial<GalleryFilter>) => setFilter({ ...filter, ...p })
  const fromSets = (values: string[]) => values.map((v): [string, string] => [v, v])
  const choices = [
    ...CHOICES,
    { key: 'collection' as const, label: 'Collection ou thème', options: fromSets(distinctValues(owned, collectionLabel, filter.collection)) },
    { key: 'episode' as const, label: 'Épisode / film', options: fromSets(distinctValues(owned, (s) => s.episode, filter.episode)) }
  ].filter((c) => c.options.length > 0)

  return (
    <section>
      <div className="toolbar">
        <input
          type="search"
          aria-label="Filtrer ma galerie"
          placeholder="Filtrer ma galerie…"
          value={filter.text}
          onChange={(e) => patch({ text: e.target.value })}
        />
        <div className="sortbar">
          <select
            aria-label="Trier par"
            value={sort.key}
            onChange={(e) => {
              const key = e.target.value as SortKey
              setSort({ key, direction: SORTS[key].direction })
            }}
          >
            {Object.entries(SORTS).map(([key, { label }]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn"
            aria-label={ascending ? 'Ordre croissant, inverser' : 'Ordre décroissant, inverser'}
            title="Inverser l’ordre"
            onClick={() => setSort({ ...sort, direction: ascending ? 'desc' : 'asc' })}
          >
            {ascending ? '↑' : '↓'}
          </button>
          <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            Filtres{active ? ` (${active})` : ''}
          </button>
        </div>
      </div>
      {toOrder ? (
        <a className="btn small orderlink" href={href({ name: 'order' })}>
          Commander les pièces manquantes ({toOrder})
        </a>
      ) : null}
      {open ? (
        <div className="panel gallery-filters">
          {choices.map(({ key, label, options }) => (
            <label key={key}>
              {label}
              <select value={filter[key]} onChange={(e) => patch({ [key]: e.target.value })}>
                <option value="">Tous</option>
                {options.map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : null}
      <div className="summary muted small">
        <span>
          {narrowed ? `${list.length} sur ${owned.length}` : owned.length} set{owned.length > 1 ? 's' : ''} · {copies} exemplaire
          {copies > 1 ? 's' : ''}
        </span>
        {narrowed ? (
          <button type="button" className="btn small" onClick={() => setFilter(NO_FILTER)}>
            Tout effacer
          </button>
        ) : null}
      </div>
      {list.length === 0 ? <p className="empty muted">Aucun set ne correspond à ces filtres.</p> : null}
      <div className="grid">
        {list.map(({ set, copies }) => (
          <SetCard
            key={set.setNum}
            setNum={set.setNum}
            name={displayName(set)}
            year={set.year}
            imageUrl={set.imageUrl}
            subtitle={collectionLabel(set)}
            badge={copiesBadge(copies.length)}
          />
        ))}
      </div>
    </section>
  )
}
