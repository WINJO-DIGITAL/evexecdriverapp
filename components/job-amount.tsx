import { jobAmount, money, type JobPay } from '@/lib/marketplace'

/** The driver's pay (marketplace jobs, labelled) or the booking's price. */
export function JobAmount({ booking, pay, className = '' }: { booking: { id: string; quoted_price: number | null }; pay: JobPay; className?: string }) {
  const a = jobAmount(booking, pay)
  if (!a) return null
  return (
    <span className={`text-[#7a5c14] ${className}`}>
      {a.isPay && <span className="font-medium text-xs">Your pay </span>}
      {money(a.amount)}
    </span>
  )
}
