// The shared top-12 / 13–24 / 25+ position-tier colour scale (pop-up Overview polish).
// Steps of the league-starter percentile scale (`--color-dp-scale-*`, utils/percentileColour.js): each tier takes the stop nearest the middle of its percentile range; bars clear 3:1 on the track, rank text 4.5:1 on the card grounds.
// Keys are utils/overviewPerformance.js finishBand's bands. Used by dp/FactStrip.jsx (track fill, rank text)
// and dp/OverviewPerformance.jsx (by-week bars, legend). Class names are literal so Tailwind sees them.
export const TIER_BANDS = ['top12', 'top24', 'rest']
export const TIER_LABEL = { top12: 'top 12', top24: '13–24', rest: '25+' }
export const TIER_BAR = { top12: 'bg-dp-scale-5', top24: 'bg-dp-scale-4', rest: 'bg-dp-scale-2' }
export const TIER_TEXT = { top12: 'text-dp-scale-5', top24: 'text-dp-scale-4', rest: 'text-dp-muted' }
