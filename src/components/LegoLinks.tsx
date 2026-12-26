import { designNumber, pickABrickUrl } from '../order'
import type { MissingPart } from '../types'

export function LegoLinks({ part }: { part: MissingPart }) {
  const design = designNumber(part.partNum)
  if (!part.elementId && !design) return null
  return (
    <span className="legolinks">
      {part.elementId ? (
        <a href={pickABrickUrl(part.elementId)} target="_blank" rel="noreferrer">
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
