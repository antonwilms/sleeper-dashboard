import { useState } from 'react'
import { playerHeadshotUrl, teamLogoUrl } from '../../utils/sleeperImages'
import { espnHeadshotUrl } from '../../utils/espnImages'

// Sleeper CDN images plus the ESPN lineman headshot, with a graceful fallback (in-season notes P7 —
// sleeper-images.md; popup-fixes-c). PlayerHeadshot renders a player's Sleeper photo; EspnHeadshot an
// offensive lineman's ESPN photo; TeamLogo a team's Sleeper logo. URLs come only from
// src/utils/sleeperImages.js and src/utils/espnImages.js — no surface builds an image URL itself.
//
// Fallback rule (D4): a headshot with no usable src (a non-numeric id, or a CDN 403/404 firing
// onError) renders the `fallback` prop when given, else a same-size neutral placeholder so row
// alignment never shifts. A TeamLogo with no usable src renders nothing — every logo sits beside
// the team code text, which stays.
//
// `<img>` rules, all required: referrerPolicy="no-referrer" (the app's origin is not sent to the
// CDN); no `crossOrigin` (the CDN sends no access-control-allow-origin header, so a CORS-mode
// request would fail and fire onError for every image); alt="" (decorative — the adjacent text
// carries the name/team); loading="lazy" + decoding="async" (long tables must not fetch or decode
// every row up front). Failure is tracked as `failedSrc === src`, not a boolean, so a re-render
// with a different player/team retries instead of staying on the fallback.
// `sizeClass` lets a caller size a headshot responsively; an inline style would beat its classes (W2b-2).

function HeadshotImage({ src, size, shapeClass, fallback, badge, sizeClass }) {
  const [failedSrc, setFailedSrc] = useState(null)

  if (src == null || failedSrc === src) {
    if (fallback !== undefined) return fallback
    return (
      <span
        aria-hidden="true"
        data-testid="headshot-fallback"
        className={`${shapeClass} bg-dp-chip shrink-0 inline-block${sizeClass ? ` ${sizeClass}` : ''}`}
        style={sizeClass ? undefined : { width: size, height: size }}
      />
    )
  }

  const img = (
    <img
      data-testid="headshot"
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setFailedSrc(src)}
      style={sizeClass ? undefined : { width: size, height: size }}
      className={`${shapeClass} object-cover bg-dp-chip shrink-0${sizeClass ? ` ${sizeClass}` : ''}`}
    />
  )
  if (badge == null) return img
  return (
    <span className="relative inline-block shrink-0">
      {img}
      {badge}
    </span>
  )
}

export function PlayerHeadshot({ playerId, size = 28, shapeClass = 'rounded-full', fallback, badge, sizeClass }) {
  return <HeadshotImage src={playerHeadshotUrl(playerId)} size={size} shapeClass={shapeClass} fallback={fallback} badge={badge} sizeClass={sizeClass} />
}

export function EspnHeadshot({ espnId, size = 28, shapeClass = 'rounded-full', fallback, sizeClass }) {
  return <HeadshotImage src={espnHeadshotUrl(espnId)} size={size} shapeClass={shapeClass} fallback={fallback} sizeClass={sizeClass} />
}

export function TeamLogo({ team, size = 16, className = '' }) {
  const src = teamLogoUrl(team)
  const [failedSrc, setFailedSrc] = useState(null)

  if (src == null || failedSrc === src) return null

  return (
    <img
      data-testid="team-logo"
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setFailedSrc(src)}
      style={{ width: size, height: size }}
      className={`object-contain shrink-0 ${className}`}
    />
  )
}
