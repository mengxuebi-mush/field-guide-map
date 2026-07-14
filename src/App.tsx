import { useEffect, useRef, useState, type ReactNode } from 'react'
import { loadStores, saveStores } from './data/storage'
import { SITE_CONFIG } from './data/config'
import type { Store } from './data/types'
import CoverPage from './components/CoverPage/CoverPage'
import CardA from './components/CardVariants/CardA'
import MobileCard from './components/CardVariants/MobileCard'
import AdminPanel from './components/AdminPanel/AdminPanel'
import Demo from './components/Demo/Demo'
import Book, { type BookHandle, type BookPage, type BookBackdrop } from './components/Book/Book'

const params = new URLSearchParams(window.location.search)
const CARDS_PER_PAGE = 6
const MOBILE_QUERY = '(max-width: 767px)'
// The offline miniapp build runs in a sandbox that blocks outbound navigation
// (window.open / target="_blank" / external hrefs), so those links are inert there.
const IS_MINIAPP = import.meta.env.VITE_MINIAPP === 'true'
const backdropParam = params.get('backdrop')
const BACKDROP: BookBackdrop = backdropParam === 'desk' || backdropParam === 'cream' ? backdropParam : 'dark'

export default function App() {
  if (params.get('demo') === 'true') return <Demo />

  // Admin mode is intentionally dev-only: production builds tree-shake this to `false`,
  // so the deployed bundle contains no admin code. To edit content, run `npm run dev` locally.
  const isAdmin = import.meta.env.DEV && params.get('admin') === 'true'

  const [stores, setStores] = useState<Store[]>(() => loadStores(isAdmin))
  const [editingStore, setEditingStore] = useState<Store | null>(null)
  const [placingStore, setPlacingStore] = useState<Store | null>(null)
  const bookRef = useRef<BookHandle>(null)

  // Render only one Book at a time so its keyboard/swipe listeners and flip
  // state don't run twice. `hidden md:block` alone would mount both.
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches
  )
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY)
    const onChange = () => setIsMobile(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  function handleSave(updated: Store) {
    const exists = stores.some(s => s.id === updated.id)
    const next = exists
      ? stores.map(s => s.id === updated.id ? updated : s)
      : [...stores, updated]
    setStores(next)
    saveStores(next)
    setEditingStore(null)
  }

  function handleDelete(id: string) {
    const next = stores.filter(s => s.id !== id)
    setStores(next)
    saveStores(next)
    setEditingStore(null)
  }

  function handleStartPlace(store: Store) {
    setPlacingStore(store)
    setEditingStore(null)
    if (isMobile) {
      document.getElementById('map-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      bookRef.current?.goToPage(`map-${store.region === 'south' ? 'south' : 'north'}`)
    }
  }

  function handlePlace(id: string, coords: { x: number; y: number }) {
    const next = stores.map(s => s.id === id ? { ...s, mapCoords: coords } : s)
    setStores(next)
    saveStores(next)
    setPlacingStore(null)
  }

  function handleClearPin(id: string) {
    const next = stores.map(s => {
      if (s.id !== id) return s
      const { mapCoords: _, ...rest } = s
      return rest
    })
    setStores(next)
    saveStores(next)
    setPlacingStore(null)
  }

  function handleNew() {
    const nextMapNumber = stores.length > 0 ? Math.max(...stores.map(s => s.mapNumber)) + 1 : 1
    setEditingStore({
      id: crypto.randomUUID(),
      name: '',
      address: '',
      neighborhood: '',
      shortReview: '',
      ratings: { bitter: 3, sweetness: 3, power: 3 },
      photo: '',
      mapNumber: nextMapNumber,
    })
  }

  // Paginate stores for the book layout — sorted by map number
  const sortedStores = [...stores].sort((a, b) => a.mapNumber - b.mapNumber)
  const storePages: Store[][] = []
  for (let i = 0; i < sortedStores.length; i += CARDS_PER_PAGE) {
    storePages.push(sortedStores.slice(i, i + CARDS_PER_PAGE))
  }
  if (storePages.length === 0) storePages.push([])

  const fieldNotesPages: BookPage[] = storePages.map((pageStores, idx) => ({
    id: `field-notes-${idx}`,
    content: (
      <FieldNotesPage
        stores={pageStores}
        pageIndex={idx}
        pageCount={storePages.length}
        isAdmin={isAdmin}
        onCardClick={s => setEditingStore(s)}
      />
    ),
  }))

  const bookPages: BookPage[] = [
    { id: 'cover', content: <CoverPage /> },
    ...fieldNotesPages,
    {
      id: 'map-north',
      content: (
        <RegionalMapPage
          region="north"
          mapSrc="./map_north.png"
          stores={stores}
          isAdmin={isAdmin}
          placingStore={placingStore}
          onPlace={handlePlace}
          onStartPlace={handleStartPlace}
          onCancelPlace={() => setPlacingStore(null)}
        />
      ),
    },
    {
      id: 'map-south',
      content: (
        <RegionalMapPage
          region="south"
          mapSrc="./map_south.png"
          stores={stores}
          isAdmin={isAdmin}
          placingStore={placingStore}
          onPlace={handlePlace}
          onStartPlace={handleStartPlace}
          onCancelPlace={() => setPlacingStore(null)}
        />
      ),
    },
    { id: 'colophon', content: <ColophonPage /> },
  ]

  const adminToolbar = isAdmin ? (
    <button
      onClick={handleNew}
      className="font-mono text-[10px] tracking-widest uppercase bg-ink text-paper px-4 py-2 rounded-sm hover:bg-ink transition-colors shadow-md"
    >
      + New Entry
    </button>
  ) : null

  return (
    <>
      {isMobile ? (
        // Mobile: a paper-roll cover overlay that opens to reveal the scrolling guide.
        <MobileGuide>
          <section className="px-5 pt-14 pb-12">
            <div className="flex items-end justify-between mb-6">
              <div>
                <h2 className="font-display text-5xl font-bold text-ink mb-1 leading-none">Field Notes</h2>
                <p className="font-mono text-xs text-sepia tracking-widest uppercase">— Ranked by Mushroom</p>
              </div>
              {isAdmin && (
                <button
                  onClick={handleNew}
                  className="font-mono text-[10px] tracking-widest uppercase bg-ink text-paper px-3 py-2 rounded-sm hover:bg-ink transition-colors shrink-0"
                >
                  + New
                </button>
              )}
            </div>
            <div className="flex flex-col divide-y divide-dashed divide-ink/20">
              {sortedStores.map(store => (
                <div
                  key={store.id}
                  className={isAdmin ? 'cursor-pointer hover:bg-ink/5 transition-colors' : undefined}
                  onClick={isAdmin ? () => setEditingStore(store) : undefined}
                >
                  <MobileCard store={store} />
                </div>
              ))}
            </div>
          </section>

          <section id="map-section" className="px-5 py-12 border-t border-dashed border-ink/15">
            <div className="flex items-end justify-between mb-6">
              <div>
                <h2 className="font-display text-5xl font-bold text-ink mb-1 leading-none">The Map</h2>
                <p className="font-mono text-xs text-sepia tracking-widest uppercase">— San Diego, CA</p>
              </div>
              {SITE_CONFIG.googleMapsUrl && !IS_MINIAPP && (
                <a href={SITE_CONFIG.googleMapsUrl} target="_blank" rel="noopener noreferrer"
                  className="font-mono text-[10px] tracking-widest uppercase text-terracotta hover:text-ink transition-colors underline underline-offset-4 shrink-0">
                  Google Maps ↗
                </a>
              )}
            </div>

            <div className="mb-10">
              <MobileRegionalMap
                region="north"
                mapSrc="./map_north.png"
                stores={stores}
                isAdmin={isAdmin}
                placingStore={placingStore}
                onPlace={handlePlace}
                onStartPlace={handleStartPlace}
              />
            </div>
            <div>
              <MobileRegionalMap
                region="south"
                mapSrc="./map_south.png"
                stores={stores}
                isAdmin={isAdmin}
                placingStore={placingStore}
                onPlace={handlePlace}
                onStartPlace={handleStartPlace}
              />
            </div>
          </section>
        </MobileGuide>
      ) : (
        // Desktop: the landscape magazine book.
        <Book ref={bookRef} pages={bookPages} adminToolbar={adminToolbar} backdrop={BACKDROP} />
      )}

      {isAdmin && editingStore && (
        <AdminPanel
          store={editingStore}
          isNew={!stores.some(s => s.id === editingStore.id)}
          onSave={handleSave}
          onDelete={handleDelete}
          onClose={() => setEditingStore(null)}
          onPlaceOnMap={handleStartPlace}
          onClearPin={handleClearPin}
          allStores={stores}
          onStoresChange={next => { setStores(next); saveStores(next) }}
        />
      )}
    </>
  )
}

function FieldNotesPage({
  stores,
  pageIndex,
  pageCount,
  isAdmin,
  onCardClick,
}: {
  stores: Store[]
  pageIndex: number
  pageCount: number
  isAdmin: boolean
  onCardClick: (s: Store) => void
}) {
  return (
    <div className="min-h-full w-full bg-paper bg-texture font-serif text-ink flex flex-col">
      {/* top banner */}
      <div className="bg-[#4A2D1A] shrink-0 px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="font-display text-xl font-bold text-paper leading-none tracking-wide">San Diego Cold Brew Map</span>
        </div>
        {pageCount > 1 && (
          <span className="font-mono text-[9px] tracking-widest uppercase text-paper/70">
            {pageIndex + 1} / {pageCount}
          </span>
        )}
      </div>

      {/* cards */}
      <div className="flex-1 px-6 py-5 flex flex-col justify-start min-h-0">
        <div className="grid grid-cols-3 border-l border-t border-dashed border-ink/15 flex-1">
          {stores.map(store => (
            <div
              key={store.id}
              className={`border-r border-b border-dashed border-ink/15 ${isAdmin ? 'cursor-pointer hover:bg-ink/5 transition-colors' : ''}`}
              onClick={isAdmin ? () => onCardClick(store) : undefined}
            >
              <CardA store={store} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function RegionalMapPage({
  region,
  mapSrc,
  stores,
  isAdmin,
  placingStore,
  onPlace,
  onStartPlace,
  onCancelPlace,
}: {
  region: 'north' | 'south'
  mapSrc: string
  stores: Store[]
  isAdmin: boolean
  placingStore: Store | null
  onPlace: (id: string, coords: { x: number; y: number }) => void
  onStartPlace: (store: Store) => void
  onCancelPlace: () => void
}) {
  const mapRef = useRef<HTMLDivElement>(null)
  const regionStores = stores.filter(s => s.region === region).sort((a, b) => a.mapNumber - b.mapNumber)
  const isPlacingHere = placingStore?.region === region

  function handleMapClick(e: React.MouseEvent) {
    if (!isPlacingHere || !mapRef.current || !onPlace) return
    const rect = mapRef.current.getBoundingClientRect()
    onPlace(placingStore!.id, {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    })
  }

  const title = region === 'north' ? 'North San Diego' : 'South San Diego'

  return (
    <div className="h-full w-full bg-paper bg-texture font-serif text-ink flex flex-col">
      {/* banner */}
      <div className="bg-[#4A2D1A] shrink-0 px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="font-display text-xl font-bold text-paper leading-none tracking-wide">San Diego Cold Brew Map</span>
        </div>
        {SITE_CONFIG.googleMapsUrl && !IS_MINIAPP && (
          <a href={SITE_CONFIG.googleMapsUrl} target="_blank" rel="noopener noreferrer"
            className="font-mono text-[9px] tracking-widest uppercase text-paper/70 hover:text-paper transition-colors">
            Google Maps ↗
          </a>
        )}
      </div>

      {/* placing banner */}
      {isAdmin && isPlacingHere && (
        <div className="shrink-0 flex items-center justify-between gap-4 px-6 py-2 bg-terracotta/10 border-b border-terracotta/30">
          <span className="font-mono text-[11px] tracking-wider uppercase text-terracotta">
            Placing № {placingStore!.mapNumber} · {placingStore!.name || '(unnamed)'} — click map
          </span>
          <button onClick={onCancelPlace} className="font-mono text-[10px] tracking-widest uppercase text-terracotta/70 hover:text-terracotta">Cancel</button>
        </div>
      )}

      <MapAndLegend
        title={title}
        mapSrc={mapSrc}
        mapRef={mapRef}
        onMapClick={handleMapClick}
        isPlacingHere={isPlacingHere}
        regionStores={regionStores}
        isAdmin={isAdmin}
        onStartPlace={onStartPlace}
      />
    </div>
  )
}

// Mobile book page: a full portrait spread of field-note cards, single
// column, matching the desktop book's banner + paper feel.
// Mobile scroll layout's map section: same map + legend as the desktop book
// page, minus the page banner chrome, with the legend stacked below the map.
function MobileRegionalMap({
  region,
  mapSrc,
  stores,
  isAdmin,
  placingStore,
  onPlace,
  onStartPlace,
}: {
  region: 'north' | 'south'
  mapSrc: string
  stores: Store[]
  isAdmin: boolean
  placingStore: Store | null
  onPlace: (id: string, coords: { x: number; y: number }) => void
  onStartPlace: (store: Store) => void
}) {
  const mapRef = useRef<HTMLDivElement>(null)
  const regionStores = stores.filter(s => s.region === region).sort((a, b) => a.mapNumber - b.mapNumber)
  const isPlacingHere = placingStore?.region === region

  function handleMapClick(e: React.MouseEvent) {
    if (!isPlacingHere || !mapRef.current || !onPlace) return
    const rect = mapRef.current.getBoundingClientRect()
    onPlace(placingStore!.id, {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    })
  }

  const title = region === 'north' ? 'North San Diego' : 'South San Diego'

  return (
    <MapAndLegend
      title={title}
      mapSrc={mapSrc}
      mapRef={mapRef}
      onMapClick={handleMapClick}
      isPlacingHere={isPlacingHere}
      regionStores={regionStores}
      isAdmin={isAdmin}
      onStartPlace={onStartPlace}
    />
  )
}

function MapAndLegend({
  title,
  mapSrc,
  mapRef,
  onMapClick,
  isPlacingHere,
  regionStores,
  isAdmin,
  onStartPlace,
}: {
  title: string
  mapSrc: string
  mapRef: React.RefObject<HTMLDivElement | null>
  onMapClick: (e: React.MouseEvent) => void
  isPlacingHere: boolean
  regionStores: Store[]
  isAdmin: boolean
  onStartPlace: (store: Store) => void
}) {
  return (
    <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-0">
      {/* map column (~65% on desktop) */}
      <div className="md:flex-[65] min-w-0 py-2 md:p-6 flex flex-col justify-center">
        <p className="font-mono text-[10px] tracking-widest uppercase text-sepia mb-3">— {title}</p>
        <div
          ref={mapRef}
          onClick={onMapClick}
          className={`relative w-full border border-dashed border-sepia/40 overflow-hidden ${isPlacingHere ? 'cursor-crosshair' : ''}`}
          style={{ aspectRatio: '4/3' }}
        >
          <img src={mapSrc} alt={title} className="absolute inset-0 w-full h-full object-cover" />
          {regionStores.filter(s => s.mapCoords).map(store => {
            const { x = 0, y = 0 } = store.mapCoords!
            return (
              <button
                key={store.id}
                type="button"
                onClick={e => { if (!isAdmin) return; e.stopPropagation(); onStartPlace(store) }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${isAdmin ? 'hover:scale-110 cursor-pointer' : 'cursor-default'}`}
                style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
                title={`${store.mapNumber} · ${store.name}`}
              >
                <div className="relative w-7 h-7">
                  {store.isChain && (
                    <>
                      <div className="absolute inset-0 rounded-full bg-terracotta border-2 border-ink translate-x-[6px] translate-y-[6px] opacity-80" />
                      <div className="absolute inset-0 rounded-full bg-terracotta border-2 border-ink translate-x-[3px] translate-y-[3px] opacity-90" />
                    </>
                  )}
                  <div className="relative w-7 h-7 rounded-full bg-terracotta border-2 border-ink shadow-sm flex items-center justify-center">
                    <span className="font-mono text-[10px] font-bold text-paper leading-none">{store.mapNumber}</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* legend column — below the map on mobile, beside it (~35%) on desktop */}
      <div className="md:flex-[35] min-w-0 border-t md:border-t-0 md:border-l border-dashed border-ink/15 p-4 md:p-6 flex flex-col md:overflow-y-auto">
        {/* pin-type key */}
        <div className="pb-4 mb-4 border-b border-dashed border-ink/15">
          <p className="font-mono text-[10px] tracking-widest uppercase text-sepia mb-3">Key</p>
          <div className="flex items-center gap-5 flex-wrap">
            <div className="flex items-center gap-2">
              <div className="relative shrink-0 w-3 h-3 md:w-4 md:h-4">
                <div className="relative w-3 h-3 md:w-4 md:h-4 rounded-full bg-terracotta border border-ink" />
              </div>
              <span className="font-serif text-xs text-ink">Independent</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative shrink-0 w-3 h-3 md:w-4 md:h-4 mr-[5px]">
                <div className="absolute inset-0 rounded-full bg-terracotta border border-ink translate-x-[3px] translate-y-[3px] md:translate-x-[4px] md:translate-y-[4px] opacity-80" />
                <div className="absolute inset-0 rounded-full bg-terracotta border border-ink translate-x-[1.5px] translate-y-[1.5px] md:translate-x-[2px] md:translate-y-[2px] opacity-90" />
                <div className="relative w-3 h-3 md:w-4 md:h-4 rounded-full bg-terracotta border border-ink" />
              </div>
              <span className="font-serif text-xs text-ink">Chain</span>
            </div>
          </div>
        </div>
        <p className="font-mono text-[10px] tracking-widest uppercase text-sepia mb-4">Legend</p>
        {regionStores.length === 0 ? (
          <p className="font-serif italic text-xs text-ink/40">No stores assigned to this region yet.</p>
        ) : (
          <div className="space-y-3">
            {regionStores.map(store => (
              <div key={store.id} className="flex items-start gap-3">
                <div className="relative shrink-0 w-5 h-5 md:w-6 md:h-6 mt-0.5">
                  {store.isChain && (
                    <>
                      <div className="absolute inset-0 rounded-full bg-terracotta border border-ink translate-x-[3px] translate-y-[3px] md:translate-x-[4px] md:translate-y-[4px] opacity-80" />
                      <div className="absolute inset-0 rounded-full bg-terracotta border border-ink translate-x-[1.5px] translate-y-[1.5px] md:translate-x-[2px] md:translate-y-[2px] opacity-90" />
                    </>
                  )}
                  <div className="relative w-5 h-5 md:w-6 md:h-6 rounded-full bg-terracotta border border-ink flex items-center justify-center">
                    <span className="font-mono text-[9px] font-bold text-paper">{store.mapNumber}</span>
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-ink leading-tight truncate">{store.name}</p>
                  <p className="font-mono text-[9px] tracking-widest uppercase text-sepia">{store.neighborhood}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ColophonPage() {
  return (
    <div className="h-full w-full bg-ink text-paper flex flex-col items-center justify-center font-serif">
      <div className="text-center px-8 max-w-lg">
        <p className="font-mono text-xs tracking-[0.4em] uppercase text-sepia mb-6">Fin.</p>
        <h2 className="font-display text-7xl font-bold text-paper leading-none mb-6">Thanks for turning the pages.</h2>
        <p className="font-serif text-base text-paper leading-relaxed">
          Compiled with too much caffeine and strong opinions.
        </p>
        <p className="font-serif text-lg text-paper mt-6 tracking-wide">
          By{' '}
          {IS_MINIAPP ? (
            <span className="underline decoration-sepia/60 underline-offset-4">@MengxueBi</span>
          ) : (
            <a
              href="https://x.com/MengxueBi"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-sepia/60 underline-offset-4 hover:text-sepia transition-colors"
            >
              @MengxueBi
            </a>
          )}
          , San Diego
        </p>
      </div>
    </div>
  )
}

// Mobile shell: the guide scrolls underneath, with a full-screen 9:16 cover
// laid over it that unrolls (paper-roll) to reveal the guide. A "Cover" button
// rolls it back closed. Body scroll is locked while the cover is down.
function MobileGuide({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    document.body.style.overflow = open ? '' : 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [open])

  return (
    <div className="bg-paper bg-texture min-h-screen font-serif text-ink">
      {children}

      {open && (
        <button
          type="button"
          onClick={() => { window.scrollTo({ top: 0 }); setOpen(false) }}
          className="fixed top-3 left-3 z-40 font-mono text-[10px] tracking-widest uppercase bg-paper/90 text-ink border border-ink/25 px-3 py-2 rounded-sm shadow-sm backdrop-blur-sm hover:bg-paper transition-colors"
          aria-label="Back to cover"
        >
          ↩ Cover
        </button>
      )}

      <div className={`mobile-cover-wrap${open ? ' is-open' : ''}`} aria-hidden={open}>
        <button
          type="button"
          className="mobile-cover"
          onClick={() => setOpen(true)}
          tabIndex={open ? -1 : 0}
          aria-label="Open the guide"
        >
          <img
            src="./mobile_cover.png"
            alt="San Diego Cold Brew Map cover"
            className="w-full h-full object-cover"
          />
          <span className="mobile-cover__underside" aria-hidden="true" />
          {!open && <span className="mobile-cover__hint">Tap to open ↗</span>}
        </button>
      </div>
    </div>
  )
}
