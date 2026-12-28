/* The few words the parts say by themselves, in the app's language. Everything else on a screen comes from the screen */
const WORDS: Record<string, Record<string, string>> = {
  en: { close: "Close", cancel: "Cancel", show: "Show the password", hide: "Hide the password", bold: "Bold", heading: "Heading", list: "List", tools: "Formatting" },
  sr: { close: "Zatvori", cancel: "Odustani", show: "Prikaži lozinku", hide: "Sakrij lozinku", bold: "Podebljano", heading: "Naslov", list: "Lista", tools: "Oblikovanje" },
}

export const word = (name: string) => (WORDS[document.documentElement.lang.slice(0, 2)] ?? WORDS.en)[name] ?? name
