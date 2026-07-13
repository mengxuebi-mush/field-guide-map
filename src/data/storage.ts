import type { Store } from './types'
import { DEMO_STORES } from './stores'

const KEY = 'coldbrewmap_stores'
const VERSION_KEY = 'coldbrewmap_stores_version'

// Cheap content hash so a new deploy's demo data replaces a visitor's stale
// localStorage cache instead of being shadowed by it forever.
function hashString(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0
  }
  return hash.toString(36)
}

const DATA_VERSION = hashString(JSON.stringify(DEMO_STORES))

export function loadStores(_isAdmin = false): Store[] {
  const raw = localStorage.getItem(KEY)
  const storedVersion = localStorage.getItem(VERSION_KEY)
  if (!raw || storedVersion !== DATA_VERSION) {
    // Refresh the local cache only — must not hit /api/save-stores here,
    // or a stale in-memory bundle would overwrite stores.json on disk.
    try {
      localStorage.setItem(KEY, JSON.stringify(DEMO_STORES))
      localStorage.setItem(VERSION_KEY, DATA_VERSION)
    } catch {
      console.warn('localStorage quota exceeded — data not persisted locally')
    }
    return DEMO_STORES
  }
  try {
    return JSON.parse(raw) as Store[]
  } catch {
    return DEMO_STORES
  }
}

export function saveStores(stores: Store[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(stores))
    localStorage.setItem(VERSION_KEY, DATA_VERSION)
  } catch {
    console.warn('localStorage quota exceeded — data not persisted locally')
  }
  // Dev-server middleware writes to src/data/stores.json so the change is committable.
  // Tree-shaken out of production builds.
  if (import.meta.env.DEV) {
    fetch('/api/save-stores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stores),
    }).catch(() => {})
  }
}

export function exportJSON(stores: Store[]): void {
  download(
    new Blob([JSON.stringify(stores, null, 2)], { type: 'application/json' }),
    'coldbrewmap.json',
  )
}

export function exportCSV(stores: Store[]): void {
  const header = ['Map Number', 'Name', 'Address', 'Neighborhood', 'Bitter', 'Sweet', 'Power', 'Review']
  const rows = stores
    .slice()
    .sort((a, b) => a.mapNumber - b.mapNumber)
    .map(s => [
      s.mapNumber,
      s.name,
      s.address,
      s.neighborhood,
      s.ratings.bitter,
      s.ratings.sweetness,
      s.ratings.power,
      s.shortReview,
    ])
  const csv = [header, ...rows]
    .map(row => row.map(cell => {
      const str = String(cell ?? '')
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
    }).join(','))
    .join('\n')
  download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'coldbrewmap.csv')
}

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
