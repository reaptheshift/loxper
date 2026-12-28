"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"

/* Sonner puts its own CSS on the page when it starts, and that one wins over Tailwind's layers.
   Its variables take most of the look; what it has written down for itself needs the "!" */
/* Where they stand is part of the look */
const place = () => ({ right: "bottom-right", top: "top-center" } as const)[document.documentElement.dataset.place ?? ""] ?? "bottom-center"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      position={place()}
      offset="var(--toast-away)"
      mobileOffset={{ bottom: "var(--toast-away)" }}
      toastOptions={{
        classNames: {
          /* As wide as its words, in the middle */
          toast: "inset-x-0! mx-auto! w-fit! max-w-full font-sans! text-base! font-medium shadow-none! border-0! p-4! gap-5!",
          title: "font-medium!",
          actionButton: "h-7! bg-transparent! p-0! text-(--toast-ink)! text-base! font-bold! underline underline-offset-3",
        },
      }}
      style={
        {
          "--normal-bg": "var(--toast-bg)",
          "--normal-text": "var(--toast-ink)",
          "--normal-border": "var(--toast-bg)",
          "--border-radius": "var(--radius-row)",
          "--width": "var(--toast)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
