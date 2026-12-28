/* A page that isn't there: an empty shelf, and the only one who's still on it */
import { Button } from "@/components/ui/button"
import { Animal } from "@/drawings/animals"
import { to } from "@/lib/studio"
import { MemberPage } from "@/pieces/frame"

export function NotHere() {
  return (
    <MemberPage>
      <div className="mt-10 max-md:mt-6">
        <span className="flex items-end justify-end pr-[8%]"><Animal animal="snail" className="-mb-1 h-44 max-md:h-28" /></span>
        <span className="plank block" />
        <h1 className="mt-8">Nothing on this shelf</h1>
        <p className="mt-3 text-muted-foreground">The page was moved, or it never was here.</p>
        <Button className="mt-7 max-md:w-full" {...to("shelf")}>Go to my pots</Button>
      </div>
    </MemberPage>
  )
}
