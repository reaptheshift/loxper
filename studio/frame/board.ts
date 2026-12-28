/* Between a screen and the board around it. Every message has one mark, so nothing else that's sent to a page is taken for one */
export type Message = Record<string, any>
export const tellBoard = (message: Message) => { if (parent !== window) parent.postMessage({ studio: "screen", ...message }, location.origin) }
export const fromBoard = (run: (message: Message) => void) => addEventListener("message", (e) => { if (e.source === parent && e.origin === location.origin && e.data?.studio === "board") run(e.data) })
export const address = new URLSearchParams(location.search)
/* A screen that only stands on the board: nothing in it moves or takes the keyboard */
export const still = address.has("still")
