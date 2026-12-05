// The shared top-12 / 13–24 / 25+ position-tier colour scale (pop-up Overview polish).
// Steps of the league-starter percentile scale (`--color-dp-scale-*`, utils/percentileColour.js): each tier takes the stop nearest the middle of its percentile range; bars clear 3:1 on the track, rank text 4.5:1 on the card grounds.
// Keys are utils/overviewPerformance.js finishBand's bands. Used by dp/FactStrip.jsx (track fill, rank text),
// dp/OverviewPerformance.jsx (by-week bars, legend, chart bands, chart rank labels) and
// dp/OverviewUsage.jsx (rank text, top-12 shading). Class names are literal so Tailwind sees them.
export const TIER_BANDS = ['top12', 'top24', 'rest']
export const TIER_LABEL = { top12: 'top 12', top24: '13–24', rest: '25+' }
export const TIER_BAR = { top12: 'bg-dp-scale-5', top24: 'bg-dp-scale-4', rest: 'bg-dp-scale-2' }
export const TIER_TEXT = { top12: 'text-dp-scale-5', top24: 'text-dp-scale-4', rest: 'text-dp-muted' }
// SVG forms for the season chart and the Usage minis. TIER_FILL: the chart's tier bands (top 12, 13–24,
// 25–36) behind the PPG line — the bar's stop at low alpha. TIER_INK: SVG text in TIER_TEXT's colours.
// CHART_TOTAL_BAR: the neutral total-points bar. Rules in tierScale.test.js (T-F4–T-F6).
export const TIER_FILL = { top12: 'fill-dp-scale-5/15', top24: 'fill-dp-scale-4/12', rest: 'fill-dp-scale-2/15' }
export const TIER_INK = { top12: 'fill-dp-scale-5', top24: 'fill-dp-scale-4', rest: 'fill-dp-muted' }
export const CHART_TOTAL_BAR = 'fill-dp-text/10'
