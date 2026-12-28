/* The icons the parts themselves need, on one 24 grid. The line comes from the look. An app draws its own with the same sign() */
import * as React from "react"
import { cn } from "@/lib/utils"

export const sign = (children: React.ReactNode) =>
  function Icon({ className, ...props }: React.ComponentProps<"svg">) {
    return (
      <svg data-slot="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="var(--icon-line)" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("pointer-events-none size-icon shrink-0", className)} {...props}>
        {children}
      </svg>
    )
  }

export const CheckIcon = sign(<path d="M5 12.500l4.500 4.500L19 7.500" strokeWidth="2.6" />)
export const ChevronDownIcon = sign(<path d="M7 10l5 5 5-5" />)
export const ChevronUpIcon = sign(<path d="M7 14l5-5 5 5" />)
export const DownloadIcon = sign(<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14" />)
export const UploadIcon = sign(<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M5 20h14" />)
export const PlusIcon = sign(<path d="M12 5v14M5 12h14" />)
export const XIcon = sign(<path d="M6 6l12 12M18 6 6 18" />)
export const EyeIcon = sign(<><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="2.800" /></>)
export const EyeOffIcon = sign(<><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="2.800" /><path d="M4.500 20 19.500 4" /></>)
