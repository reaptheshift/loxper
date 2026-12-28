/* Bisque's own signs, on the same 24 grid and with the same line as the parts' icons */
import { sign } from "@/components/icons"
import { cn } from "@/lib/utils"
import { AnimalPaint } from "./animals"

export const PotIcon = sign(<><path d="M5.500 6v10.500c0 2 1 3 2.500 3h5.500c1.500 0 2.500-1 2.500-3V6z" /><path d="M16 8.500h1.500a3 3 0 0 1 0 6H16" /></>)
export const WheelIcon = sign(<><path d="M3 12.500h18M12 12.500V20M7.500 20h9" /><path d="M8.500 12.500C6.500 9 8 5 9 4.500h6c1 .500 2.500 4.500.500 8" /></>)
export const KilnIcon = sign(<><path d="M5 8h14v11H5zM4 5h16v3H4zM7 19v2M17 19v2" /><path d="M12 11.500c1.800 1.600 1.800 4 0 5-1.800-1-1.800-3.400 0-5z" /></>)
export const MeIcon = sign(<><circle cx="12" cy="8" r="4" /><path d="M4.500 20.500c.500-4.500 3.500-6.500 7.500-6.500s7 2 7.500 6.500" /></>)
export const PeopleIcon = sign(<><circle cx="9" cy="8.500" r="3.500" /><path d="M2.500 20c.300-4 2.700-6 6.500-6s6.200 2 6.500 6M15.500 5.300a3.500 3.500 0 0 1 0 6.400M18 14.600c2.200.800 3.300 2.600 3.500 5.400" /></>)
export const ShelfIcon = sign(<><path d="M4 3.500v17M20 3.500v17M4 10.500h16M4 18.500h16" /><path d="M7.500 10.500V7h4v3.500M13 18.500V14h4v4.500" /></>)
export const BackIcon = sign(<path d="M19 12H5M11 6l-6 6 6 6" />)
export const ArrowIcon = sign(<path d="M5 12h14M13 6l6 6-6 6" />)
export const TurnIcon = sign(<><path d="M4.500 13.500A7.500 7.500 0 0 0 19 15M19.500 10.500A7.500 7.500 0 0 0 5 9" /><path d="M5 4.500V9h4.500M19 19.500V15h-4.500" /></>)
export const CameraIcon = sign(<><path d="M3.500 8h4L9 5h6l1.500 3h4v11.500h-17z" /><circle cx="12" cy="13.500" r="3.500" /></>)
export const ForkIcon = sign(<path d="M7 3.500v5a2.500 2.500 0 0 0 5 0v-5M9.500 3.500V20.500M17 20.500V3.500c-2 1-3 3.500-3 6.500s1 3.500 3 3.500" />)
export const NoFoodIcon = sign(<><path d="M9.500 14V20.500M7 3.500v5M17 20.500v-7c-1.200 0-2-.300-2.500-1M17 3.500v4" /><path d="M4 4l16 16" /></>)

/* The name, and the fox that's on the door */
export function Logo({ className }: { className?: string }) {
  return <svg data-slot="logo" viewBox="-6 -2 112 88" aria-hidden="true" className={cn("w-10 shrink-0 text-paint", className)}><AnimalPaint animal="fox" /></svg>
}
