import { availability, candidateIds, designNumber, pickABrickUrl } from '../order'
import type { MissingPart } from '../types'

export function LegoLinks({ part }: { part: MissingPart }) {
  const design = designNumber(part.partNum)
  const status = availability(part)
  return (
    <span className="legolinks">
      {status === 'refused' ? <strong className="warn">⚠ Introuvable chez LEGO</strong> : null}
      {status === 'unnumbered' ? <strong className="warn">⚠ Sans numéro LEGO</strong> : null}
      {status === 'orderable' ? (
        <a href={pickABrickUrl(candidateIds(part).join(' '))} target="_blank" rel="noreferrer">
          Commander ↗
        </a>
      ) : null}
      {design ? (
        <a href={pickABrickUrl(design)} target="_blank" rel="noreferrer">
          Toutes couleurs ↗
        </a>
      ) : null}
    </span>
  )
}
