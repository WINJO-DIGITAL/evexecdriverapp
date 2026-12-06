// Opens turn-by-turn navigation in a native navigation app.
//
// A plain https://www.google.com/maps link opens the web version when it is
// launched from the installed PWA, so these helpers use the app's own URL
// scheme first and fall back to the web link only if no app takes it.

export type NavAppChoice = 'default' | 'google' | 'apple' | 'waze'

export const NAV_APP_OPTIONS: { value: NavAppChoice; label: string; iosOnly?: boolean }[] = [
  { value: 'default', label: 'Phone default' },
  { value: 'google', label: 'Google Maps' },
  { value: 'apple', label: 'Apple Maps', iosOnly: true },
  { value: 'waze', label: 'Waze' },
]

const STORAGE_KEY = 'evexec.navApp'
const FALLBACK_DELAY_MS = 1500

export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function getNavAppChoice(): NavAppChoice {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
    if (v === 'google' || v === 'apple' || v === 'waze' || v === 'default') return v
  } catch {
    // storage unavailable (private mode): use the default
  }
  return 'default'
}

export function setNavAppChoice(choice: NavAppChoice): void {
  try {
    localStorage.setItem(STORAGE_KEY, choice)
  } catch {
    // ignore: the choice just won't persist
  }
}

/**
 * Returns the native app URL to try first and the web URL to fall back to.
 * `origin` is optional; when omitted the app starts from the driver's current location.
 */
export function navigationTargets(
  destination: string,
  origin?: string,
  choice: NavAppChoice = getNavAppChoice(),
): { app: string; web: string } {
  const d = encodeURIComponent(destination)
  const o = origin ? encodeURIComponent(origin) : ''
  const ios = isIOS()

  const googleWeb =
    `https://www.google.com/maps/dir/?api=1` +
    (o ? `&origin=${o}` : '') +
    `&destination=${d}&travelmode=driving`
  const appleWeb = `https://maps.apple.com/?daddr=${d}${o ? `&saddr=${o}` : ''}&dirflg=d`
  const wazeWeb = `https://waze.com/ul?q=${d}&navigate=yes`

  switch (choice) {
    case 'google':
      return {
        app: ios
          ? `comgooglemaps://?daddr=${d}${o ? `&saddr=${o}` : ''}&directionsmode=driving`
          : `google.navigation:q=${d}`,
        web: googleWeb,
      }
    case 'apple':
      return { app: `maps://?daddr=${d}${o ? `&saddr=${o}` : ''}&dirflg=d`, web: appleWeb }
    case 'waze':
      return { app: `waze://?q=${d}&navigate=yes`, web: wazeWeb }
    case 'default':
    default:
      // iOS: the system maps app. Android: geo: lets the phone show its own
      // chooser, or open the app the driver made their default.
      return ios
        ? { app: `maps://?daddr=${d}${o ? `&saddr=${o}` : ''}&dirflg=d`, web: appleWeb }
        : { app: `geo:0,0?q=${d}`, web: googleWeb }
  }
}

/**
 * Starts navigation to `destination` in the driver's chosen app. Call from a click handler.
 */
export function openNavigation(destination: string, origin?: string): void {
  if (typeof window === 'undefined' || !destination || destination === '—') return

  const { app, web } = navigationTargets(destination, origin)

  // If the app takes over, the page goes to the background. If it is still
  // visible after a short wait, no app handled the link, so use the web map.
  let handedOff = false
  const onVisibility = () => {
    if (document.hidden) handedOff = true
  }
  document.addEventListener('visibilitychange', onVisibility)

  window.location.href = app

  window.setTimeout(() => {
    document.removeEventListener('visibilitychange', onVisibility)
    if (!handedOff && !document.hidden) {
      window.location.href = web
    }
  }, FALLBACK_DELAY_MS)
}
