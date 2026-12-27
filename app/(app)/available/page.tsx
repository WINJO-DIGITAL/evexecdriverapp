'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, Loader2, Phone, RefreshCw } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { RouteDisplay } from '@/components/route-icons'
import { useBusiness } from '@/components/business'
import { useToast } from '@/components/toast'
import { formatDate, formatTime } from '@/lib/format'
import { vehicleClassLabel } from '@/lib/job'
import { acceptError, money, partyLine, type AvailableJob } from '@/lib/marketplace'

const REFRESH_MS = 20_000

function JobSummary({ job }: { job: AvailableJob }) {
  const vehicle = vehicleClassLabel(job.vehicle_class)
  return (
    <>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <p className="text-[#060C1A] font-bold text-base">{formatTime(job.travel_time)}</p>
          <p className="text-[#535B68] text-xs">{formatDate(job.travel_date)}</p>
        </div>
        <div className="text-right">
          <p className="text-[#7a5c14] font-bold text-xl leading-none">{money(Number(job.driver_pay))}</p>
          <p className="text-[#535B68] text-xs mt-1">Your pay</p>
        </div>
      </div>
      <RouteDisplay booking={{
        airport: /airport/i.test(`${job.from_area} ${job.to_area}`) ? 'yes' : null,
        pickup_location: job.from_area ?? 'Pickup area not given',
        dropoff_address: job.to_area ?? 'Drop-off area not given',
      }} />
      <p className="text-[#3A414C] text-xs mt-3">{partyLine(job)}{vehicle && ` · ${vehicle}`}</p>
      {job.cash_to_collect != null && (
        <p className="text-amber-800 text-xs font-semibold mt-1">Collect {money(Number(job.cash_to_collect))} in cash from the passenger</p>
      )}
      {job.note && <p className="mt-2 rounded-lg bg-[#F4F5F7] px-3 py-2 text-[#3A414C] text-xs">{job.note}</p>}
    </>
  )
}

export default function AvailableJobsPage() {
  const supabase = createClient()
  const router = useRouter()
  const { addToast } = useToast()
  const { phone } = useBusiness()
  const [jobs, setJobs] = useState<AvailableJob[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [asking, setAsking] = useState<AvailableJob | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('available_jobs')
    setFailed(!!error)
    if (!error) {
      setJobs((data ?? []) as AvailableJob[])
      window.dispatchEvent(new CustomEvent('available-jobs', { detail: (data ?? []).length }))
    }
  }, [supabase])

  // Another driver can take a job at any moment, so keep the list fresh.
  useEffect(() => {
    load()
    const refresh = () => { if (document.visibilityState === 'visible') load() }
    const t = setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', refresh) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const accept = async () => {
    if (!asking || busy) return
    setBusy(true)
    const { data: bookingId, error } = await supabase.rpc('accept_job_offer', { p_offer_id: asking.offer_id })
    if (error || !bookingId) {
      setNotice(acceptError(error))
      setBusy(false)
      setAsking(null)
      load()
      return
    }
    addToast({ title: 'Job Accepted', message: 'It is yours. Full details are on this screen.' })
    router.push(`/jobs/${bookingId}`)
  }

  const pass = async (job: AvailableJob) => {
    setJobs((list) => list?.filter((j) => j.offer_id !== job.offer_id) ?? null)
    const { error } = await supabase.rpc('pass_job_offer', { p_offer_id: job.offer_id })
    if (error) setNotice('That was not saved. Check your connection and try again.')
    load()
  }

  return (
    <div className="min-h-screen bg-[#F4F5F7] px-4 pt-12 pb-4">
      <div className="flex items-start justify-between mb-5">
        <div>
          <h1 className="text-[#060C1A] font-bold text-xl">Available Jobs</h1>
          <p className="text-[#535B68] text-xs mt-1">The first driver to accept gets the job</p>
        </div>
        <button onClick={load} aria-label="Refresh" className="w-11 h-11 rounded-xl bg-[#EEF0F3] border border-[#E2E5EA] flex items-center justify-center active:opacity-70">
          <RefreshCw size={16} className="text-[#A07D32]" />
        </button>
      </div>

      {notice && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800 text-sm">{notice}</p>}
      {failed && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800 text-sm">Jobs could not be loaded. Check your connection and try again.</p>}

      {!jobs ? (
        !failed && <div className="flex justify-center py-20"><div className="w-7 h-7 rounded-full border-2 border-[#d5a538] border-t-transparent animate-spin" /></div>
      ) : jobs.length === 0 ? (
        <div className="bg-white border border-[#E2E5EA] rounded-2xl px-6 py-12 text-center">
          <p className="text-[#060C1A] text-sm font-semibold">No jobs available right now</p>
          <p className="text-[#535B68] text-xs mt-1">You&apos;ll get a notification when one comes in.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <div key={job.offer_id} className="bg-white border border-[#E2E5EA] rounded-2xl p-4 shadow-sm">
              <JobSummary job={job} />
              {job.clash && <p className="mt-3 text-red-800 text-xs font-semibold">You already have a job within 3 hours of this one.</p>}
              <div className="flex gap-2 mt-4">
                <button onClick={() => pass(job)} className="flex-1 min-h-[48px] rounded-xl bg-[#EEF0F3] border border-[#E2E5EA] text-[#3A414C] text-sm font-semibold active:opacity-70">Not for Me</button>
                <button onClick={() => { setNotice(null); setAsking(job) }} disabled={job.clash} className="flex-1 min-h-[48px] rounded-xl bg-[#d5a538] text-[#020813] text-sm font-bold active:opacity-80 disabled:opacity-40">Accept</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {asking && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={() => !busy && setAsking(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="accept-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-2xl bg-white p-5">
            <h2 id="accept-title" className="text-[#060C1A] font-bold text-lg mb-4">Are you sure?</h2>
            <JobSummary job={asking} />
            <div className="mt-4 flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3">
              <AlertTriangle size={18} className="flex-shrink-0 mt-0.5 text-amber-800" />
              <div className="text-amber-900 text-sm">
                <p className="font-semibold">Once you accept this job, it&apos;s your responsibility to get it covered.</p>
                <p className="mt-1 text-xs">You can&apos;t hand it back or pass it on in the app. If you can&apos;t do it, call the office straight away.</p>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setAsking(null)} disabled={busy} className="flex-1 min-h-[48px] rounded-xl bg-[#EEF0F3] border border-[#E2E5EA] text-[#3A414C] text-sm font-semibold disabled:opacity-50">Go Back</button>
              <button onClick={accept} disabled={busy} className="flex-1 min-h-[48px] rounded-xl bg-[#d5a538] text-[#020813] text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60">
                {busy ? <><Loader2 size={16} className="animate-spin" /> Accepting…</> : 'Accept Job'}
              </button>
            </div>
            {phone && <a href={`tel:${phone}`} className="mt-3 flex min-h-[44px] items-center justify-center gap-2 text-[#7a5c14] text-xs font-semibold"><Phone size={13} /> Call the Office</a>}
          </div>
        </div>
      )}
    </div>
  )
}
