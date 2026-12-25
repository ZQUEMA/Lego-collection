import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { ownedEntries, type OwnedEntry } from './search'

export function useOwned(): OwnedEntry[] | undefined {
  return useLiveQuery(async () => {
    const [sets, copies] = await Promise.all([db.sets.toArray(), db.copies.toArray()])
    return ownedEntries(sets, copies)
  }, [])
}

export function useOwnedCounts(): Map<string, number> {
  const owned = useOwned()
  return new Map((owned ?? []).map((e) => [e.set.setNum, e.copies.length]))
}

export function useStored<T>(key: string, storage: Storage, restore: (saved: unknown) => T): [T, (value: T) => void] {
  const [value, setValue] = useState(() => {
    try {
      return restore(JSON.parse(storage.getItem(key) ?? 'null'))
    } catch {
      return restore(null)
    }
  })
  return [
    value,
    (next) => {
      setValue(next)
      storage.setItem(key, JSON.stringify(next))
    }
  ]
}
