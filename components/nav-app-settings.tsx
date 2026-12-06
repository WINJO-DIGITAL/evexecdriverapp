'use client'

import { useEffect, useState } from 'react'
import { Navigation2 } from 'lucide-react'
import {
  NAV_APP_OPTIONS,
  getNavAppChoice,
  isIOS,
  setNavAppChoice,
  type NavAppChoice,
} from '@/lib/navigation'

export function NavAppSettings() {
  const [choice, setChoice] = useState<NavAppChoice>('default')
  const [ios, setIos] = useState(false)

  // Read the saved choice after mount so server and client render match.
  useEffect(() => {
    setChoice(getNavAppChoice())
    setIos(isIOS())
  }, [])

  const options = NAV_APP_OPTIONS.filter((o) => !o.iosOnly || ios)

  return (
    <div className="bg-white border border-[#c4d4e4] rounded-2xl p-4 mb-4">
      <div className="flex items-center gap-2 mb-3">
        <Navigation2 size={14} className="text-[#d5a538]" />
        <p className="text-[#4a6a8a] text-xs font-semibold uppercase tracking-widest">Navigation app</p>
      </div>
      <p className="text-[#7a9ab8] text-xs mb-3">
        Go and Maps buttons open this app for directions.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => {
          const selected = choice === o.value
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setNavAppChoice(o.value)
                setChoice(o.value)
              }}
              className={`px-3 py-2.5 rounded-xl text-sm font-medium border active:opacity-70 ${
                selected
                  ? 'border-[#d5a538] bg-[#d5a538]/10 text-[#060C1A]'
                  : 'border-[#c4d4e4] text-[#4a6a8a]'
              }`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
