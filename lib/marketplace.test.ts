import { describe, it, expect } from 'vitest'
import { acceptError, cashToCollect, jobAmount, money, partyLine, totalAmount } from './marketplace'

const a = { id: 'a', quoted_price: 90 }, b = { id: 'b', quoted_price: 120 }, leg = { id: 'leg', quoted_price: 0 }

describe('what a job is worth to the driver', () => {
  it('is their pay on a marketplace job and the price on one the office assigned', () => {
    expect(jobAmount(a, { a: 55 })).toEqual({ amount: 55, isPay: true })
    expect(jobAmount(b, { a: 55 })).toEqual({ amount: 120, isPay: false })
  })
  it('shows pay on a £0 return leg, and nothing when there is neither', () => {
    expect(jobAmount(leg, { leg: 50 })).toEqual({ amount: 50, isPay: true })
    expect(jobAmount(leg, {})).toBeNull()
  })
  it('shows nothing while pay is loading, so the customer\'s price never flashes up', () => {
    expect(jobAmount(a, null)).toBeNull()
  })
  it('adds up the same way', () => { expect(totalAmount([a, b, leg], { a: 55, leg: 50 })).toBe(225) })
})

describe('wording', () => {
  it('money', () => { expect(money(55)).toBe('£55'); expect(money(55.5)).toBe('£55.50') })
  it('party', () => {
    expect(partyLine({ passengers: 1, luggage: '1 bag', stops: 0 })).toBe('1 passenger · 1 suitcase')
    expect(partyLine({ passengers: 3, luggage: '0', stops: 2 })).toBe('3 passengers · no suitcases · 2 extra stops')
    expect(partyLine({ passengers: null, luggage: null, stops: 0 })).toBe('1 passenger')
  })
  it('cash is collected only for an unpaid cash job', () => {
    const job = { quoted_price: 90, payment_method: 'Cash', payment_status: 'Unpaid' }
    expect(cashToCollect(job)).toBe(90)
    expect(cashToCollect({ ...job, payment_status: 'Paid' })).toBeNull()
    expect(cashToCollect({ ...job, payment_method: 'Card' })).toBeNull()
  })
  it('the database\'s refusals reach the driver; other errors stay plain', () => {
    expect(acceptError({ code: 'P0001', message: 'Sorry, this job has gone.' })).toBe('Sorry, this job has gone.')
    expect(acceptError({ code: '42P01', message: 'relation "x" does not exist' })).toMatch(/Check your connection/)
    expect(acceptError(null)).toMatch(/not accepted/)
  })
})
