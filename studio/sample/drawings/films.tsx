/* What's on the screen: one picture for each film, in the four film colors. All of them are 320 by 180 */
import type { FilmId } from "@/data/cinema"

const Bus = () => (
  <>
    <rect width="320" height="180" className="fill-film-dark" />
    <path d="M0 128V74h34V52h40v28h26V60h48v68zM214 128V66h38V46h30v34h38v48z" className="fill-film-mid" opacity=".34" />
    <g className="fill-film-lamp" opacity=".5"><path d="M44 62h7v9h-7zM112 72h7v9h-7zM260 58h7v9h-7zM228 80h7v9h-7z" /></g>
    <rect y="146" width="320" height="34" className="fill-film-mid" opacity=".5" />
    <path d="M250 122 320 104v52l-70-18z" className="fill-film-lamp" opacity=".45" />
    <path d="M64 70a10 10 0 0 1 10-10h166a12 12 0 0 1 12 10l4 40v36H64z" className="fill-film-mid" />
    <path d="M76 72h26v30H76zM108 72h26v30h-26zM140 72h26v30h-26zM172 72h26v30h-26z" className="fill-film-light" />
    <path d="M206 72h34l5 40h-39z" className="fill-film-lamp" />
    <g className="fill-film-dark"><circle cx="121" cy="84" r="6" /><path d="M110 102c0-8 5-11 11-11s11 3 11 11zM64 120h192v5H64z" /><circle cx="98" cy="146" r="15" /><circle cx="216" cy="146" r="15" /></g>
    <g className="fill-film-light"><circle cx="98" cy="146" r="5" /><circle cx="216" cy="146" r="5" /></g>
  </>
)
const Tide = () => (
  <>
    <rect width="320" height="180" className="fill-film-mid" />
    <circle cx="226" cy="66" r="36" className="fill-film-lamp" />
    <rect y="96" width="320" height="30" className="fill-film-dark" />
    <path d="M196 102h60v4h-60zM206 111h42v4h-42zM216 119h22v3h-22z" className="fill-film-lamp" />
    <path d="M0 122c60-8 110 6 170 2s100-8 150-2v58H0z" className="fill-film-light" />
    <g transform="rotate(-9 104 140)"><path d="M50 128h108c-6 18-16 26-30 26H80c-16 0-26-10-30-26z" className="fill-film-dark" /><path d="M102 40h5v90h-5z" className="fill-film-dark" /><path d="M112 48c24 16 34 40 36 72h-36z" className="fill-film-light" /></g>
    <path d="M40 160h26v3H40zM182 150h40v3h-40zM248 164h30v3h-30z" className="fill-film-mid" opacity=".5" />
  </>
)
const Garden = () => (
  <>
    <rect width="320" height="180" className="fill-film-light" />
    <circle cx="74" cy="48" r="24" className="fill-film-lamp" />
    <path d="M0 92h320v88H0z" className="fill-film-lamp" opacity=".55" />
    <path d="M206 92V62l24-18 24 18v30z" className="fill-film-dark" /><path d="M224 72h12v20h-12z" className="fill-film-lamp" />
    {/* The hedge, all the way from the house to us */}
    <path d="M176 84h12l-14 96H92z" className="fill-film-dark" /><path d="M188 84h6l28 96h-48z" className="fill-film-mid" />
    <g className="fill-film-mid"><path d="M20 180 118 104h6L50 180zM252 104h6l62 52v18zM230 104h5l42 76h-22z" /></g>
    <g className="fill-film-dark"><circle cx="58" cy="106" r="7" /><path d="M46 144c0-22 4-30 12-30s12 8 12 30zM46 103h24v3H46zM274 116c0-4 2-7 6-7s6 3 6 7v24h-12z" /><circle cx="280" cy="102" r="6" /></g>
  </>
)
const PICTURES = { bus: Bus, tide: Tide, garden: Garden }

/* wide: a little is cut away above and below, for an email */
export function FilmPicture({ film, wide, className }: { film: FilmId; wide?: boolean; className?: string }) {
  const Picture = PICTURES[film]
  return <svg viewBox={wide ? "0 16 320 154" : "0 0 320 180"} preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={className}><Picture /></svg>
}
/* The same picture inside another drawing: on the screen of a room */
export function OnScreen({ film, ...place }: { film: FilmId; x: number; y: number; width: number; height: number }) {
  const Picture = PICTURES[film]
  return <svg data-part="film" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" {...place}><Picture /></svg>
}
