import { DefinitionPopover } from './DefinitionPopover'

// The pop-up header's five-stat strip (items from utils/factStrip.js). Props-only; reads no context.
export function FactStrip({ items, position }) {
  if (items == null) return null
  return (
    <div data-testid="fact-strip" className="grid grid-cols-2 md:grid-cols-5 gap-x-6 gap-y-4 px-7 pb-5">
      {items.map(item => (
        <div key={item.id} data-testid={`fact-${item.id}`}>
          <div>
            <DefinitionPopover term={item.term} gloss={item.gloss}>
              <span className="text-[11px] text-dp-muted">{item.label}</span>
            </DefinitionPopover>
          </div>
          <div className="flex items-baseline gap-1.5">
            {/* PROVISIONAL(heuristic): fact-strip shares credit a traded player's weeks to his season team when a window season's gamelogs are not loaded · the pop-up requests no gamelogs · complete gamelogs for every window season */}
            <span data-testid={`fact-${item.id}-value`} className="font-dp-mono text-[21px] font-semibold text-dp-text">{item.value}</span>
            {item.rank && (
              <span
                data-testid={`fact-${item.id}-rank`}
                title={`#${item.rank.rank} of ${item.rank.of} ${position}s`}
                className="font-dp-mono text-xs font-semibold text-dp-up-text"
              >
                {position}{item.rank.rank}
              </span>
            )}
          </div>
          {item.rank && (
            <div data-testid={`fact-${item.id}-track`} data-fill={item.fill.toFixed(4)} className="relative h-1 mt-1.5 rounded-full bg-dp-border-row">
              <div className="bg-dp-up h-1 rounded-full" style={{ width: `${item.fill * 100}%` }} />
              {item.ticks.map(t => (
                <div
                  key={t.k}
                  data-testid={`fact-${item.id}-tick-${t.k}`}
                  className="absolute top-[-2px] w-px h-2 bg-dp-muted-2"
                  style={{ left: `${t.at * 100}%` }}
                />
              ))}
            </div>
          )}
          {/* PROVISIONAL(heuristic): an FP/G median can rest on ratio-scaled weekly points · the row has no served weeklyStats, or they did not sum to the season · weeklyStats on every played row (D-47) */}
          {item.note != null && <div className="text-[11px] text-dp-muted mt-1.5">{item.note}</div>}
        </div>
      ))}
    </div>
  )
}
