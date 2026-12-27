// Marketplace jobs: what a driver sees before accepting, and what a job is
// worth to them. Pure rules, no React. The database decides who can take what
// (evexec: driver_marketplace migration); this only shows it.
import type { Booking } from '@/lib/types'

/** One row of available_jobs(): no customer details, only areas. */
export interface AvailableJob {
  offer_id: string
  travel_date: string | null
  travel_time: string | null
  from_area: string | null
  to_area: string | null
  passengers: number | null
  luggage: string | null
  stops: number
  vehicle_class: 'executive' | 'standard' | null
  driver_pay: number
  note: string | null
  cash_to_collect: number | null
  clash: boolean
}

/** Pay for this driver's marketplace jobs, by booking id. Null until loaded. */
export type JobPay = Record<string, number> | null

/** £55, or £55.50 when there are pence. */
export const money = (n: number) => `£${Number.isInteger(n) ? n : n.toFixed(2)}`

type Priced = Pick<Booking, 'id' | 'quoted_price'>

/**
 * The amount to show on a job: the driver's pay for a marketplace job, the
 * booking's price for one the office assigned by hand. Null while loading, so
 * the customer's price never flashes up on a marketplace job.
 */
export function jobAmount(b: Priced, pay: JobPay): { amount: number; isPay: boolean } | null {
  if (!pay) return null
  if (pay[b.id] != null) return { amount: pay[b.id], isPay: true }
  return b.quoted_price ? { amount: b.quoted_price, isPay: false } : null
}

/** Adds up jobs the same way. */
export const totalAmount = (list: Priced[], pay: JobPay) => list.reduce((s, b) => s + (jobAmount(b, pay)?.amount ?? 0), 0)

/** What to collect in cash, or null when there is nothing to collect. */
export function cashToCollect(b: Pick<Booking, 'quoted_price' | 'payment_method' | 'payment_status'>): number | null {
  const cash = (b.payment_method ?? '').toLowerCase() === 'cash'
  const settled = ['paid', 'invoiced'].includes((b.payment_status ?? '').toLowerCase())
  return cash && !settled && b.quoted_price ? b.quoted_price : null
}

/** "2 passengers · 3 suitcases · 1 extra stop" */
export function partyLine(j: Pick<AvailableJob, 'passengers' | 'luggage' | 'stops'>): string {
  const n = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
  const bags = parseInt(String(j.luggage ?? '').match(/\d+/)?.[0] ?? '', 10)
  return [
    n(j.passengers || 1, 'passenger'),
    Number.isNaN(bags) ? null : bags === 0 ? 'no suitcases' : n(bags, 'suitcase'),
    j.stops > 0 ? n(j.stops, 'extra stop') : null,
  ].filter(Boolean).join(' · ')
}

/** What to tell the driver when accepting fails. The database's own refusals are written for them. */
export function acceptError(error: { code?: string; message?: string } | null): string {
  return error?.code === 'P0001' && error.message
    ? error.message
    : 'The job was not accepted. Check your connection and try again.'
}
