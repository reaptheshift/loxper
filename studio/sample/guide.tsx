/* What Stalls says and shows in the style guide: its own words, and the parts no other app has */
import { FILMS, TONIGHT, type FilmId } from "@/data/cinema"
import { FilmPicture } from "@/drawings/films"
import * as DRAWN from "@/drawings/icons"
import { Room } from "@/drawings/room"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Ticket } from "@/pieces/ticket"
import { QUESTIONS } from "@/screens/help"

const { Logo, ...signs } = DRAWN
export const icons = Object.values(signs)
export const words = {
  brand: <><Logo />Stalls</>,
  links: ["Tonight", "Programme", "Help"],
  people: ["Ida Holm", "Tomas Reyes", "Grace Okafor", "Jun Mori", "Ruth Adler"],
  main: "Choose your seats", other: "Give it back", add: "Add a showing", off: "Continue", save: "Add it", again: "Find the best two",
  sizes: { big: "Night Bus 9", h1: "Where would you like to sit?", h2: "Also tonight", h3: "The Long Garden", h4: "Only 8 seats left", h5: "How you pay", text: "Twice a day the sea leaves. One morning it doesn't come back.", small: "Room One, up the stairs", tiny: "31 of 48 sold" },
  text: ["Doors open half an hour before the film. Room One is up the stairs, on the left, and your seats are the yellow ones.", "This is what less important words look like.", "And this is the smallest text, for example a time: 20:45"],
  link: "Choose other seats",
  field: { name: "Your name", value: "Nora Lindqvist", mail: "Email", hint: "name@example.com", title: "Code or name", wrong: "Nobody with that code or name is still waiting." },
  note: { name: "A note for the projectionist", value: "The first reel is a little quiet. Please turn it up for the bus scenes." },
  choice: { name: "Room", list: ["Room One", "Room Two", "The Attic"] },
  ticks: ["The door list is printed", "The lights are down"], when: ["By card, now", "At the box office", "With a gift card"], switches: ["On sale at once", "Seats can be chosen"],
  file: { title: "Add the film's picture", note: "Drop it here or choose it, up to 25 MB" },
  tabs: ["Tonight", "This week", "Past"],
  card: { over: "The Attic, 19:00", name: "The Long Garden", text: "Two neighbors, one hedge and forty years of not talking" },
  table: { heads: ["Who", "Seats", "State"], rows: ["F3, F4", "E5", "F5, F6", "D3, D4"] },
  tags: [["Not on sale", "secondary"], ["New", "info"], ["On sale", "success"], ["Sold out", "warning"]] as [string, "secondary" | "info" | "success" | "warning"][],
  progress: { done: 8, all: 12, text: "32 of 48" },
  questions: QUESTIONS.slice(0, 3),
  toast: { text: "Ida Holm is in: F3, F4.", undo: "Undo" },
  sure: { title: "Give the ticket back?", text: "Your seats go to somebody else, and the money is back on your card in two or three days.", yes: "Give it back", no: "Keep it" },
  panel: { rows: [["Seats", "Row F, 3 and 4"], ["Paid", "By card, £18"]] },
  tip: "Open the door list",
  long: ["Doors open half an hour before the film. Come early if you want to choose where your coat goes.", "We keep your seats for the first twenty minutes. After that we close the door, so nobody has to stand up in the dark.", "The bar is open until the lights go down. Glasses can come in, bottles can't.", "When the film is over, stay for the names. Somebody worked very hard on them."],
}
const [first] = TONIGHT, wide = (film: FilmId) => <figure key={film}><FilmPicture film={film} className="aspect-video w-full rounded-card" /><figcaption className="mt-2">{FILMS[film].title}</figcaption></figure>
export const show = {
  crowd: () => <div className="dark overflow-hidden rounded-card bg-house"><Room room="one" film="bus" orders={first.orders} className="mx-auto max-w-150" /></div>,
  films: () => <div className="grid grid-cols-3 gap-4 max-md:grid-cols-1">{(Object.keys(FILMS) as FilmId[]).map(wide)}</div>,
  ticket: () => <Ticket showing={first} seats={["E6", "E7"]} code="N8RA" />,
  empties: () => <Empty className="py-4"><EmptyHeader><EmptyMedia><Room room="two" className="w-90 max-w-full overflow-hidden! rounded-card bg-house" /></EmptyMedia><EmptyTitle>The house is dark tonight</EmptyTitle><EmptyDescription>Nothing is planned for today. The next film is on Wednesday at 18:00.</EmptyDescription></EmptyHeader><EmptyContent><Button>Add a showing</Button></EmptyContent></Empty>,
}
export const samples = { crowd: <span className="block overflow-hidden bg-house"><Room room="attic" film="tide" orders={TONIGHT[1].orders} everyoneIsIn /></span> }
