import { describe, it, expect } from 'vitest'
import { espnHeadshotUrl } from './espnImages'

describe('espnHeadshotUrl', () => {
  it('builds a URL only from an all-digit id', () => {
    const url = 'https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/4373825.png&w=96&h=70'
    expect(espnHeadshotUrl('4373825')).toBe(url)
    expect(espnHeadshotUrl(4373825)).toBe(url)
    for (const bad of [null, undefined, '', 'abc', '12a', ' 12']) {
      expect(espnHeadshotUrl(bad)).toBeNull()
    }
  })
})
