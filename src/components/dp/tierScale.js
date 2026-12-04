// The shared top-12 / 13–24 / 25+ position-tier colour scale (pop-up Overview polish). Keys are
// utils/overviewPerformance.js finishBand's bands. Used by dp/FactStrip.jsx (track fill, rank text)
// and dp/OverviewPerformance.jsx (by-week bars, legend). Class names are literal so Tailwind sees them.
export const TIER_BANDS = ['top12', 'top24', 'rest']
export const TIER_LABEL = { top12: 'top 12', top24: '13–24', rest: '25+' }
export const TIER_BAR = { top12: 'bg-dp-up', top24: 'bg-dp-up/45', rest: 'bg-dp-slate-2' }
export const TIER_TEXT = { top12: 'text-dp-up-text', top24: 'text-dp-up-text/65', rest: 'text-dp-muted' }
