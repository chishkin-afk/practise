import { describe, it, expect, vi } from 'vitest'
import { buildAuthHeaders } from '../app/utils/authHeaders'
import { sleepAction } from '../app/utils/sleep'

describe('buildAuthHeaders', () => {
  it('formats the Bearer header from a token', () => {
    expect(buildAuthHeaders('JWT123')).toEqual({ Authorization: 'Bearer JWT123' })
  })

  it('still produces a header for an empty (pre-init) token', () => {
    expect(buildAuthHeaders('')).toEqual({ Authorization: 'Bearer ' })
  })
})

describe('sleepAction', () => {
  it('resolves after the given delay', async () => {
    vi.useFakeTimers()
    try {
      let resolved = false
      const p = sleepAction(1000).then(() => { resolved = true })
      await vi.advanceTimersByTimeAsync(1000)
      await p
      expect(resolved).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})
