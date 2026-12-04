// ESPN headshot CDN URL builder (popup-fixes-c). Pure. Used only for offensive linemen whose
// nflverse/oline id has no Sleeper match (teams/OffenceFormation.jsx); every other headshot is
// Sleeper's (utils/sleeperImages.js). The id is nflverse's espn_id (CR-35 `espnId`).
const ESPN = 'https://a.espncdn.com'

// '4373825' → …/combiner/i?img=/i/headshots/nfl/players/full/4373825.png&w=96&h=70; anything not all-digits → null.
export function espnHeadshotUrl(espnId) {
  if (typeof espnId !== 'string' && typeof espnId !== 'number') return null
  const id = String(espnId)
  return /^\d+$/.test(id) ? `${ESPN}/combiner/i?img=/i/headshots/nfl/players/full/${id}.png&w=96&h=70` : null
}
