import type { Store } from '../../data/types'
import { AxisRow, StickerPlaceholder } from './CardA'

interface Props {
  store: Store
}

// Mobile field-note entry: two columns at a 2:3 ratio.
// Left  (2) — rating callout pinned to the top, sticker to the bottom.
// Right (3) — number + name, location, and the full (never truncated) review.
export default function MobileCard({ store }: Props) {
  return (
    <div className="flex gap-4 py-5">
      {/* left column (2) */}
      <div className="basis-2/5 shrink-0 flex flex-col justify-between gap-4">
        <div className="border border-ink/40 px-3 py-2.5">
          <div className="space-y-1.5">
            <AxisRow label="Bitter" value={store.ratings.bitter} />
            <AxisRow label="Sweet" value={store.ratings.sweetness} />
            <AxisRow label="Power" value={store.ratings.power} />
          </div>
          <div className="flex justify-between mt-2">
            <span className="font-mono text-[8px] text-ink/40 tracking-wider">Low</span>
            <span className="font-mono text-[8px] text-ink/40 tracking-wider">Strong</span>
          </div>
        </div>

        <div className="h-24 flex items-center justify-center">
          {store.photo ? (
            <img src={store.photo} alt={store.name} className="max-w-full max-h-full object-contain" />
          ) : (
            <StickerPlaceholder />
          )}
        </div>
      </div>

      {/* right column (3) */}
      <div className="basis-3/5 min-w-0">
        <div className="flex items-start gap-2 mb-1">
          <div className="relative shrink-0 w-6 h-6 mt-0.5">
            {store.isChain && (
              <>
                <div className="absolute inset-0 rounded-full bg-terracotta/35 translate-x-1 translate-y-1" />
                <div className="absolute inset-0 rounded-full bg-terracotta/60 translate-x-0.5 translate-y-0.5" />
              </>
            )}
            <div className="relative w-6 h-6 rounded-full bg-terracotta flex items-center justify-center">
              <span className="font-mono text-[9px] font-bold text-paper">{store.mapNumber}</span>
            </div>
          </div>
          <h3 className="font-display text-lg font-bold text-ink leading-tight">{store.name}</h3>
        </div>

        <p className="font-mono text-[9px] tracking-widest uppercase text-sepia mb-1.5">
          {store.neighborhood} · {store.address}
        </p>
        <p className="font-serif italic text-xs text-ink/70 leading-relaxed">
          {store.shortReview}
        </p>
      </div>
    </div>
  )
}
