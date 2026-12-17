import {
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  drawEnemy,
  getEnemyPresentation,
} from '../enemyRenderer'

function createContext() {
  return {
    arc: vi.fn(),
    beginPath: vi.fn(),
    clearRect: vi.fn(),
    fill: vi.fn(),
    fillRect: vi.fn(),
    lineTo: vi.fn(),
    moveTo: vi.fn(),
    restore: vi.fn(),
    save: vi.fn(),
    stroke: vi.fn(),
  }
}

describe('enemy renderer', () => {
  it('exposes an attack telegraph only for an undodged attack', () => {
    expect(
      getEnemyPresentation('attack', {
        dodged: false,
      }).attackActive
    ).toBe(true)
    expect(
      getEnemyPresentation('attack', {
        dodged: true,
      }).attackActive
    ).toBe(false)
  })

  it('draws a state-driven opponent onto the canvas', () => {
    const context = createContext()

    drawEnemy(
      context,
      1280,
      720,
      'windup',
      null
    )

    expect(context.clearRect).toHaveBeenCalledWith(
      0,
      0,
      1280,
      720
    )
    expect(context.arc).toHaveBeenCalled()
    expect(context.fillRect).toHaveBeenCalled()
    expect(context.stroke).toHaveBeenCalledTimes(2)
  })
})
