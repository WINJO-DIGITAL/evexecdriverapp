// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const { rpc, push } = vi.hoisted(() => ({ rpc: vi.fn(), push: vi.fn() }))
vi.mock('@/lib/supabase/client', () => { const client = { rpc }; return { createClient: () => client } })
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

import AvailableJobsPage from './page'

const job = {
  offer_id: 'o1', travel_date: '2030-01-02', travel_time: '10:00', from_area: 'Blackpool (FY1)', to_area: 'Manchester Airport', passengers: 2,
  luggage: '2', stops: 1, vehicle_class: 'executive', driver_pay: 55, note: 'Child seat', cash_to_collect: 90, clash: false,
}
let list: unknown[]
let accepted: { data: string | null; error: { code: string; message: string } | null }

beforeEach(() => {
  list = [job]; accepted = { data: 'b1', error: null }
  rpc.mockReset().mockImplementation(async (fn: string) => {
    if (fn === 'available_jobs') return { data: list, error: null }
    if (fn === 'accept_job_offer') return accepted
    return { data: null, error: null }
  })
  push.mockReset()
})
afterEach(cleanup)
const calls = (fn: string) => rpc.mock.calls.filter((c) => c[0] === fn)

describe('Available Jobs', () => {
  it('shows the job, pay and cash to collect in the house style', async () => {
    render(<AvailableJobsPage />)
    await screen.findByText('£55')
    for (const t of ['10:00', '02/01/2030', 'Blackpool (FY1)', 'Manchester Airport', 'Child seat', 'Collect £90 in cash from the passenger', '2 passengers · 2 suitcases · 1 extra stop · EV Executive']) screen.getByText(t)
  })

  it('accepting asks first, and only the second tap takes the job', async () => {
    render(<AvailableJobsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }))
    screen.getByText(/Once you accept this job, it's your responsibility to get it covered/)
    expect(calls('accept_job_offer')).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Go Back' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    const yes = screen.getByRole('button', { name: 'Accept Job' })
    fireEvent.click(yes); fireEvent.click(yes)
    await waitFor(() => expect(push).toHaveBeenCalledWith('/jobs/b1'))
    expect(calls('accept_job_offer')).toEqual([['accept_job_offer', { p_offer_id: 'o1' }]])
  })

  it('says so when another driver got there first, and refreshes the list', async () => {
    accepted = { data: null, error: { code: 'P0001', message: 'Sorry, this job has gone.' } }
    render(<AvailableJobsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }))
    list = []
    fireEvent.click(screen.getByRole('button', { name: 'Accept Job' }))
    await screen.findByText('Sorry, this job has gone.')
    await screen.findByText('No jobs available right now')
    expect(push).not.toHaveBeenCalled()
  })

  it('Not for Me hides the job', async () => {
    render(<AvailableJobsPage />)
    const no = await screen.findByRole('button', { name: 'Not for Me' })
    list = []
    fireEvent.click(no)
    await screen.findByText('No jobs available right now')
    expect(calls('pass_job_offer')).toEqual([['pass_job_offer', { p_offer_id: 'o1' }]])
  })

  it('a clashing job cannot be accepted', async () => {
    list = [{ ...job, clash: true }]
    render(<AvailableJobsPage />)
    expect((await screen.findByRole<HTMLButtonElement>('button', { name: 'Accept' })).disabled).toBe(true)
    screen.getByText(/already have a job within 3 hours/)
  })

  it('says when jobs cannot be loaded', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'x' } })
    render(<AvailableJobsPage />)
    await screen.findByText(/could not be loaded/)
  })
})
