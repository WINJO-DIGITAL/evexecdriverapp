'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Home, ClipboardList, CalendarDays, Megaphone, User } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const ACTIVE_STATUSES = ['En Route', 'en_route', 'Arrived', 'arrived', 'Passenger On Board', 'Active', 'active']

function useActiveJobsCount() {
  const [count, setCount] = useState(0)
  const supabase = createClient()

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null

    const fetchCount = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { count: c } = await supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('assigned_driver_id', user.id)
        .in('status', ACTIVE_STATUSES)
      setCount(c ?? 0)

      if (!channel) {
        channel = supabase
          .channel('nav-active-jobs')
          .on('postgres_changes', {
            event: '*', schema: 'public', table: 'bookings',
            filter: `assigned_driver_id=eq.${user.id}`,
          }, fetchCount)
          .subscribe()
      }
    }

    fetchCount()
    return () => { if (channel) supabase.removeChannel(channel) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return count
}

/** How many marketplace jobs this driver could take. The Available screen reports its own count. */
function useAvailableCount() {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const supabase = createClient()
    const load = async () => {
      if (document.visibilityState !== 'visible') return
      const { data } = await supabase.rpc('available_jobs')
      if (Array.isArray(data)) setCount(data.length)
    }
    const told = (e: Event) => setCount((e as CustomEvent<number>).detail)
    load()
    const t = setInterval(load, 60_000)
    document.addEventListener('visibilitychange', load)
    window.addEventListener('available-jobs', told)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', load)
      window.removeEventListener('available-jobs', told)
    }
  }, [])

  return count
}

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/available', label: 'Available', icon: Megaphone },
  { href: '/jobs', label: 'Jobs', icon: ClipboardList },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays },
  { href: '/profile', label: 'Me', icon: User },
]

export function BottomNav() {
  const pathname = usePathname()
  const activeJobs = useActiveJobsCount()
  const available = useAvailableCount()

  if (/^\/jobs\/[^/]+/.test(pathname)) return null

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-[#0B1525] border-t border-white/10 z-50 pb-[env(safe-area-inset-bottom)]">
      <div className="flex h-16 items-center justify-around px-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href
            || (href !== '/dashboard' && pathname.startsWith(href))
            || (href === '/jobs' && pathname === '/my-jobs')
          const isJobs = href === '/jobs'
          const resolvedHref = isJobs && activeJobs > 0 ? '/my-jobs' : href
          return (
            <Link
              key={href}
              href={resolvedHref}
              className={`relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 px-2 transition-colors ${
                active ? 'text-[#d5a538]' : 'text-white/35 hover:text-white/65'
              }`}
            >
              <Icon size={22} strokeWidth={active ? 2.25 : 1.75} />
              {isJobs && activeJobs > 0 && (
                <span className="absolute top-2.5 right-2 w-4 h-4 rounded-full bg-[#10b981] text-[#020813] text-[9px] font-bold flex items-center justify-center">
                  {activeJobs > 9 ? '9+' : activeJobs}
                </span>
              )}
              {href === '/available' && available > 0 && (
                <span aria-label={`${available} available`} className="absolute top-2.5 right-2 min-w-4 h-4 px-1 rounded-full bg-[#d5a538] text-[#020813] text-[9px] font-bold flex items-center justify-center">
                  {available > 9 ? '9+' : available}
                </span>
              )}
              <span className="text-[11px] font-medium">{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

