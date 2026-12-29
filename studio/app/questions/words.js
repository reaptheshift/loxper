/* What the page itself says, in the languages Loxper talks. The questions come in the round's own language */
const EN = {
  start: "Start", allPicks: "See all the questions", how: (n) => `${n} questions. Tap an answer, or say it in your own words.`, how1: "Say it in your own words, as long as you like.",
  of: (i, n) => `${i} of ${n}`, answers: "All questions", back: "Back", next: "Next", skip: "Skip for now", done: "See my answers",
  pick: "We recommend this", many: "Choose as many as you like.", else: "Something else", elseSay: "In your own words", yours: "Your answer", unsure: "I don't know yet", example: "For example:",
  what: "What does this mean?", talk: "Ask Sveta", closeHelp: "Close", askMe: "Ask me anything about it", sendAsk: "Ask", thinking: "Let me think", notNow: "I have your question. I answer as soon as your agent listens. Tell it: “Listen to the questions.”",
  right: "That's right", notRight: "Something's different", wrongWhat: "What's different?",
  open: "Not answered yet", openSay: "This is what we recommend for each. Take them all, or open one and choose yourself.", list: "Your answers", listSay: "Tap any of them to change it.", ownWords: "This one needs your own words", choose: "This one is yours to choose", take: "Take it", taken: "Taken", takeAll: (n) => (n === 1 ? "Take our recommendation" : `Take all ${n} recommendations`),
  noted: (what) => `Noted: ${what}`, notedOurs: "Noted. I’d take that one too.", notedOwn: "Noted, word for word.", notedAll: (n) => `${n} answers noted.`, changed: (what) => `Changed to: ${what}`, later: "No problem, we’ll come back to it.", hears: "I’m listening.", confirmed: "That's right", send: "Send my answers", left: (n) => (n === 1 ? "1 question left" : `${n} questions left`),
  reading: "I'm reading your answers", readingSay: "What comes next shows up here by itself.", unread: "Your answers are saved", unreadSay: "Go back to the chat with your agent and write: “I've answered.”", preparing: "I'm getting the questions ready", preparingSay: "They show up here by themselves.",
  over: "That's all I needed", overSay: "Everything goes on in the chat with your agent. You can close this page.", gone: "Studio is closed", goneSay: "Everything you answered is saved. Tell your agent: “Open the questions again.”",
  speak: "Speak", stop: "Stop", listening: "Listening", writing: "Writing it down", heardNothing: "I didn't hear anything. Try once more.", noMic: "The browser doesn't let me hear you. Allow the microphone next to the address, and try again.",
  model: "Everything you say is written down on this computer, and nothing leaves it. For that it needs one download, just once: Whisper Large V3 Turbo, 574 MB.", get: "Download it", later: "Not now", getting: (p) => `Getting ready to listen: ${p}%. You can go on by typing.`, program: "This computer can't write down what you say yet. I can set it up with you.", setUp: "Set it up", setting: "I'm on it. Look in the chat with your agent, it asks you there before it installs anything.",
};
const SR = {
  start: "Počni", allPicks: "Vidi sva pitanja", how: (n) => `Broj pitanja: ${n}. Dodirni odgovor ili ga reci svojim rečima.`, how1: "Reci svojim rečima, koliko god želiš.",
  of: (i, n) => `${i} od ${n}`, answers: "Sva pitanja", back: "Nazad", next: "Dalje", skip: "Preskoči za sada", done: "Vidi moje odgovore",
  pick: "Ovo predlažemo", many: "Izaberi koliko god želiš.", else: "Nešto drugo", elseSay: "Svojim rečima", yours: "Tvoj odgovor", unsure: "Ne znam još", example: "Na primer:",
  what: "Šta ovo znači?", talk: "Pitaj Svetu", closeHelp: "Zatvori", askMe: "Pitaj me šta god želiš o tome", sendAsk: "Pitaj", thinking: "Razmišljam", notNow: "Pitanje je kod mene. Odgovaram čim tvoj agent sluša. Reci mu: „Slušaj pitanja.“",
  right: "Tako je", notRight: "Nešto je drugačije", wrongWhat: "Šta je drugačije?",
  open: "Još bez odgovora", openSay: "Ovo predlažemo za svako. Uzmi sve, ili otvori pitanje i izaberi.", list: "Tvoji odgovori", listSay: "Dodirni bilo koji da ga promeniš.", ownWords: "Ovde trebaju tvoje reči", choose: "Ovo biraš ti", take: "Uzmi", taken: "Uzeto", takeAll: (n) => (n === 1 ? "Uzmi naš predlog" : `Uzmi sve predloge (${n})`),
  noted: (what) => `Zapisano: ${what}`, notedOurs: "Zapisano. I ja bih to.", notedOwn: "Zapisano, od reči do reči.", notedAll: (n) => `Zapisano odgovora: ${n}.`, changed: (what) => `Promenjeno: ${what}`, later: "Nema problema, vratićemo se na to.", hears: "Slušam.", confirmed: "Tako je", send: "Pošalji moje odgovore", left: (n) => (n === 1 ? "Ostalo je 1 pitanje" : `Preostalo pitanja: ${n}`),
  reading: "Čitam tvoje odgovore", readingSay: "Ono što sledi pojaviće se ovde samo.", unread: "Tvoji odgovori su sačuvani", unreadSay: "Vrati se u razgovor sa agentom i napiši: „Odgovori su tu.“", preparing: "Spremam pitanja", preparingSay: "Pojaviće se ovde sama.",
  over: "To je sve što mi treba", overSay: "Dalje se nastavlja u razgovoru sa tvojim agentom. Ovu stranicu možeš da zatvoriš.", gone: "Studio je zatvoren", goneSay: "Svi tvoji odgovori su sačuvani. Reci svom agentu: „Otvori ponovo pitanja.“",
  speak: "Govori", stop: "Stani", listening: "Slušam", writing: "Zapisujem", heardNothing: "Ništa se nije čulo. Probaj još jednom.", noMic: "Pregledač mi ne da da te čujem. Dozvoli mikrofon pored adrese, pa probaj ponovo.",
  model: "Sve što kažeš zapisuje se na ovom računaru i ništa ne izlazi iz njega. Za to je potrebno jedno preuzimanje, samo jednom: Whisper Large V3 Turbo, 574 MB.", get: "Preuzmi", later: "Ne sada", getting: (p) => `Spremam se da slušam: ${p}%. Možeš da nastaviš kucanjem.`, program: "Ovaj računar još ne ume da zapiše ono što kažeš. Mogu to da namestim sa tobom.", setUp: "Namesti", setting: "Radim na tome. Pogledaj razgovor sa agentom, tamo te pita pre nego što bilo šta instalira.",
};
export let t = EN;
export const SR_AND_EN = [EN, SR];
export const speak = (lang) => { t = /^sr/i.test(lang ?? "") ? SR : EN; };
