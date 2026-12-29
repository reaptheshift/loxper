/* The end of the way: the pot has left the studio. It lands next to what it took to make it, and under it stands everything somebody
   ever took home */
import * as React from "react"
import { PlusIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { nameOf, type Pot as PotData } from "@/data/pots"
import { madeIn } from "@/data/story"
import { dateOf } from "@/data/when"
import { Pot } from "@/drawings/pot"
import { to } from "@/lib/studio"
import { Board, drawn } from "@/pieces/board"
import { BackLink, MemberPage, PageHead } from "@/pieces/frame"
import { TagName } from "@/pieces/tag"
import { mine, now, potOf, step, useApp } from "@/state"

/* As many as stand well on one board */
const rows = (pots: PotData[], n: number) => Array.from({ length: Math.ceil(pots.length / n) }, (_, i) => pots.slice(i * n, i * n + n))
export function AtHome({ args: [id] }: { args: string[] }) {
  /* Opened by its address, so the pot is taken here if nobody has pressed the button before */
  React.useState(() => { const s = potOf(now(), id); if (s?.stage === "out") step(s.id, "home") })
  const app = useApp(), fresh = id ? potOf(app, id) : undefined, home = mine(app).filter((p) => p.stage === "home" && p !== fresh).sort((a, b) => +new Date(b.on.home!) - +new Date(a.on.home!))
  const cupboard = (n: number, scale: number, className: string) => <div className={className}>{rows(home, n).map((row, i) => <Board key={i} pots={row} scale={scale} words={(p) => dateOf(p.on.home!)} />)}</div>
  return (
    <MemberPage at="shelf">
      <PageHead over={<BackLink to="shelf">My pots</BackLink>} title={fresh ? `${nameOf(fresh.tag)} is yours` : "At home"} note={fresh ? `It was a lump of mud on ${dateOf(fresh.on.drying!)}. Wash it once before you use it.` : `${home.length} pots have left the studio with you.`}>
        <Button {...to("new-pot")}>Make the next one<PlusIcon /></Button>
      </PageHead>
      {fresh && <WhatItTook pot={fresh} />}
      <h2 className="mb-2 text-h4">{fresh ? "And the ones before it" : "All of them"}</h2>
      {cupboard(5, 1.15, "max-lg:hidden")}
      {cupboard(2, 1.1, "grid gap-9 lg:hidden")}
    </MemberPage>
  )
}
/* The numbers stand on the board like the letters of the shelves do */
function WhatItTook({ pot }: { pot: PotData }) {
  const took = [[madeIn(pot), "days"], [2, "fires"], [4, "shelves"]] as const
  return (
    <section data-slot="hero" data-name="What it took" className="mb-16 grid grid-cols-[auto_repeat(3,auto)] grid-rows-[auto_14px_auto] items-end justify-between gap-x-6 max-md:mb-12 max-md:grid-cols-[auto_auto_auto] max-md:grid-rows-[auto_14px_auto_auto_14px_auto]">
      <span className="plank col-span-full row-start-2" />
      <span className="plank col-span-full row-start-5 md:hidden" />
      <span data-ui-check="slow-motion" className="lands row-start-1 pr-8 max-md:col-span-full max-md:justify-self-center max-md:pr-0"><Pot {...drawn(pot)} scale={2.6} className="-mb-2 max-md:-mb-1.5 max-md:[--pot:.72]" /></span>
      <span className="row-start-3 self-start pt-4 max-md:col-span-full max-md:pb-9"><TagName tag={pot.tag} size="mid" /></span>
      {took.map(([n, what], i) => (
        <React.Fragment key={what}>
          <b style={{ "--at": i + 1 } as React.CSSProperties} className="relative bottom-[.055em] -left-[.03em] col-start-[calc(var(--at)+1)] row-start-1 font-head text-[calc(var(--size-huge)*1.9)] max-lg:text-[calc(var(--size-huge)*1.55)] leading-[.74] font-heading text-paint max-md:col-start-(--at) max-md:row-start-4 max-md:text-[calc(var(--size-huge)*1.15)]">{n}</b>
          <span style={{ "--at": i + 1 } as React.CSSProperties} className="col-start-[calc(var(--at)+1)] row-start-3 self-start pt-4 pl-1.5 text-h4 font-medium max-md:col-start-(--at) max-md:row-start-6 max-md:pt-3 max-md:pl-0.5 max-md:text-base">{what}</span>
        </React.Fragment>
      ))}
    </section>
  )
}
