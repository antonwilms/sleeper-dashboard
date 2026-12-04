// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import * as jestDomMatchers from '@testing-library/jest-dom/matchers'
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react'
import { OffenceFormation } from './OffenceFormation'
import { espnHeadshotUrl } from '../../utils/espnImages'

expect.extend(jestDomMatchers)
afterEach(cleanup)

const ol = {
  slots: {
    LT: [{ name: 'Al Left Jr.', rank: 1, slot: 'LT', sleeperId: null, espnId: '4373825' }],
    LG: [{ name: 'No Id', rank: 1, slot: 'LG', sleeperId: null, espnId: null }],
    C: [], RG: [],
    RT: [{ name: 'Ray Right', rank: 1, slot: 'RT', sleeperId: '9001', espnId: '555' }],
  },
  other: [],
}

const renderFormation = (chart = { slots: {} }) =>
  render(<OffenceFormation chart={chart} ol={ol} olStatus={null} facts={new Map()} owners={new Map()} ownersKnown={false} />)

describe('OffenceFormation — offensive-line cards', () => {
  it('an unmapped lineman with an espnId shows the ESPN photo by that id', () => {
    renderFormation()
    const slot = screen.getByTestId('dc-slot-LT')
    const imgs = slot.querySelectorAll('img[data-testid="headshot"]')
    expect(imgs).toHaveLength(1)
    expect(imgs[0].getAttribute('src')).toBe(espnHeadshotUrl('4373825'))
    for (const img of slot.querySelectorAll('img')) expect(img.getAttribute('src')).not.toContain('sleepercdn.com')
    expect(within(slot).queryByTestId('headshot-fallback')).toBeNull()
  })

  it('a mapped lineman keeps the Sleeper photo', () => {
    renderFormation()
    const rt = within(screen.getByTestId('dc-slot-RT'))
    const src = rt.getByTestId('headshot').getAttribute('src')
    expect(src).toMatch(/\/9001\.jpg$/)
    expect(src).toContain('sleepercdn.com')
    expect(src).not.toContain('espncdn')
    expect(rt.getByTestId('dc-ol-9001').tagName).toBe('BUTTON')
  })

  it('an ESPN image error shows the placeholder', () => {
    renderFormation()
    const slot = screen.getByTestId('dc-slot-LT')
    fireEvent.error(within(slot).getByTestId('headshot'))
    expect(within(slot).getByTestId('headshot-fallback')).toBeInTheDocument()
    expect(slot.querySelector('img')).toBeNull()
  })

  it('an unmapped lineman name is not a button', () => {
    renderFormation()
    const slot = screen.getByTestId('dc-slot-LT')
    const name = within(slot).getByTestId('dc-ol-unmapped')
    expect(name.textContent).toBe('Left')
    expect(name.closest('button')).toBeNull()
    expect(slot.querySelector('button')).toBeNull()
  })

  it('unmapped without an espnId keeps the placeholder', () => {
    renderFormation()
    const slot = screen.getByTestId('dc-slot-LG')
    expect(within(slot).getByTestId('headshot-fallback')).toBeInTheDocument()
    expect(slot.querySelector('img')).toBeNull()
  })

  it('the photo hover text says where the photo comes from', () => {
    renderFormation()
    const wrapper = (slotName) => {
      const slot = within(screen.getByTestId(`dc-slot-${slotName}`))
      return (slot.queryByTestId('headshot') ?? slot.getByTestId('headshot-fallback')).parentElement
    }
    expect(wrapper('LT')).toHaveAttribute('title', 'Photo from ESPN. No Sleeper match, so the name opens no profile')
    expect(wrapper('LG')).toHaveAttribute('title', "No photo: this lineman's id has no Sleeper match")
    expect(wrapper('RT')).not.toHaveAttribute('title')
    expect(wrapper('C')).not.toHaveAttribute('title')
  })
})

describe('OffenceFormation — starter names', () => {
  it('a long starter name keeps its title and is clipped inside the card', () => {
    renderFormation({ slots: { LWR: [{ id: '77', name: 'Olamide Zaccheaus', position: 'WR', code: 'LWR', order: 1 }] } })
    const button = screen.getByTestId('dc-player-77')
    expect(button).toHaveAttribute('title', 'Olamide Zaccheaus')
    expect(button.textContent).toBe('Olamide Zaccheaus')
    const span = button.querySelector('span')
    expect(span.className).toContain('overflow-hidden')
    expect(span.className).toContain('text-ellipsis')
    const card = screen.getByTestId('dc-card-77')
    for (let el = button.parentElement; el && el !== card.parentElement; el = el.parentElement) {
      expect(el.className).not.toContain('break-words')
    }
  })
})
