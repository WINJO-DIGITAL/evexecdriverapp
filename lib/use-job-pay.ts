'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { JobPay } from '@/lib/marketplace'

/**
 * This driver's pay for the marketplace jobs they hold, by booking id.
 * Reloads when the jobs on screen change.
 */
export function useJobPay(jobs: { id: string }[]): JobPay {
  const [pay, setPay] = useState<JobPay>(null)
  const key = jobs.map((j) => j.id).join()

  useEffect(() => {
    let live = true
    createClient().from('job_offers').select('booking_id, driver_pay').eq('status', 'taken').then(({ data }) => {
      // A failed read shows prices as before rather than nothing at all.
      if (live) setPay((old) => (data ? Object.fromEntries(data.map((r) => [r.booking_id, Number(r.driver_pay)])) : old ?? {}))
    })
    return () => { live = false }
  }, [key])

  return pay
}
