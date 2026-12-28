/* Stalls' own signs, on the same 24 grid and with the same line as the parts' icons */
import { sign } from "@/components/icons"
import { cn } from "@/lib/utils"

export const SeatIcon = sign(<path d="M6 20V9.500C6 6 8 4 12 4s6 2 6 5.500V20zM3.500 13v7M20.500 13v7" />)
export const TicketIcon = sign(<path d="M4 6.500h16v3.500a2 2 0 0 0 0 4v3.500H4V14a2 2 0 0 0 0-4zM14.500 6.500v11" />)
export const CalendarIcon = sign(<path d="M4.500 6h15v14h-15zM4.500 10.500h15M8.500 3.500V6M15.500 3.500V6" />)
export const DoorIcon = sign(<path d="M6 20V4h9v16M3.500 20h17M15 6.500h3V20M11.500 12v.8" />)
export const BackIcon = sign(<path d="M19 12H5M11 6l-6 6 6 6" />)
export const ArrowIcon = sign(<path d="M5 12h14M13 6l6 6-6 6" />)
export const FilmIcon = sign(<path d="M3.500 5h17v11h-17zM8 20h8M12 16v4" />)
export const ClockIcon = sign(<><circle cx="12" cy="12" r="8.500" /><path d="M12 7v5l3.500 2" /></>)

/* Someone in a seat, from behind */
export function Logo({ className }: { className?: string }) {
  return (
    <svg data-slot="logo" viewBox="0 0 36 36" aria-hidden="true" className={cn("w-8.5 shrink-0", className)}>
      <circle cx="18" cy="10.500" r="7.500" className="fill-ticket" />
      <path d="M5 34V21c0-4.500 2.500-7 7-7h12c4.500 0 7 2.500 7 7v13z" className="fill-primary" />
    </svg>
  )
}
