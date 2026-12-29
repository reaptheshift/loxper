/* What the crew talks about in each place, in both languages. They're six robots (workflow: the crew skill), and Vida is the only she */
const EN = {
  idea: [[["rade", "New one?"], ["toma", "Listen first."], ["rade", "I am listening. With a hammer."]], [["vida", "What can go wrong?"], ["spasa", "Give it an hour."]], [["bojan", "I see colors already."], ["toma", "Nobody said a color."]]],
  rules: [[["toma", "Is that decided?"], ["rade", "It's on the board."]], [["vida", "What if two people tap at once?"], ["toma", "Then one of them is late."]], [["bojan", "Can I draw yet?"], ["spasa", "After the plan."]], [["rade", "Coffee?"], ["spasa", "Always."]]],
  plan: [[["toma", "I read all of it. Twice."], ["rade", "I read the short part."]], [["vida", "Somebody left a page out to dry."], ["spasa", "It's the river. Everything is wet."]], [["bojan", "My turn soon."], ["toma", "After it's read."]]],
  draws: [[["toma", "How many so far?"], ["bojan", "Don't count. Look."]], [["rade", "Can I build it already?"], ["bojan", "It's still wet."]], [["vida", "What does that button do?"], ["bojan", "Everything it says."]], [["spasa", "Coffee?"], ["bojan", "After this one."]]],
  design: [[["bojan", "Drawn."], ["toma", "Which one is the first?"], ["bojan", "The one on the easel."]], [["vida", "I pressed every button."], ["bojan", "And?"], ["vida", "They press back."]], [["spasa", "Is that blue?"], ["bojan", "That's Tuesday blue."]]],
  needs: [[["rade", "I can't sign up for a bank."], ["toma", "Nobody would let you."]], [["spasa", "The slow ones first."], ["vida", "They take days."]], [["rade", "Is that parcel for us?"], ["toma", "It's a key. Don't touch it."]]],
  build: [[["rade", "Which one is next?"], ["toma", "The yellow one."]], [["vida", "I'll break it when it's built."], ["spasa", "I'll be nearby."]], [["bojan", "Keep my spacing."], ["rade", "To the pixel."]]],
  work: [[["rade", "Built."], ["toma", "Show me."], ["rade", "There."], ["toma", "It passes."]], [["vida", "I pressed it eleven times."], ["spasa", "And the twelfth?"]], [["toma", "One thing is off."], ["spasa", "On my way."]]],
  done: [[["rade", "It's open."], ["toma", "I checked. It is."]], [["vida", "Can I try it?"], ["spasa", "This time for real?"], ["vida", "For real."]], [["bojan", "Look at those lights."], ["rade", "Look at those walls."]]],
};
const SR = {
  idea: [[["rade", "Nešto novo?"], ["toma", "Prvo slušaj."], ["rade", "Slušam. Sa čekićem."]], [["vida", "Šta može da pođe naopako?"], ["spasa", "Daj mu sat vremena."]], [["bojan", "Već vidim boje."], ["toma", "Niko nije rekao boju."]]],
  rules: [[["toma", "Je l' to odlučeno?"], ["rade", "Eno ga na tabli."]], [["vida", "Šta ako dvoje pritisnu u isto vreme?"], ["toma", "Onda jedno kasni."]], [["bojan", "Mogu li već da crtam?"], ["spasa", "Posle plana."]], [["rade", "Kafa?"], ["spasa", "Uvek."]]],
  plan: [[["toma", "Sve sam pročitao. Dvaput."], ["rade", "Ja sam pročitao kraći deo."]], [["vida", "Neko je ostavio stranu da se suši."], ["spasa", "Reka je tu. Sve je mokro."]], [["bojan", "Uskoro sam ja na redu."], ["toma", "Kad se pročita."]]],
  draws: [[["toma", "Koliko ih ima?"], ["bojan", "Ne broj. Gledaj."]], [["rade", "Mogu li već da gradim?"], ["bojan", "Još je mokro."]], [["vida", "Šta radi ovo dugme?"], ["bojan", "Sve što piše na njemu."]], [["spasa", "Kafa?"], ["bojan", "Posle ovog."]]],
  design: [[["bojan", "Nacrtano."], ["toma", "Koji je prvi?"], ["bojan", "Onaj na štafelaju."]], [["vida", "Pritisnula sam svako dugme."], ["bojan", "I?"], ["vida", "Uzvraćaju."]], [["spasa", "Je l' ovo plavo?"], ["bojan", "To je plavo za utorak."]]],
  needs: [[["rade", "Ne mogu ja da otvorim račun u banci."], ["toma", "Niko ti ga ne bi ni dao."]], [["spasa", "Prvo ono što je sporo."], ["vida", "To traje danima."]], [["rade", "Je l' taj paket za nas?"], ["toma", "To je ključ. Ne diraj."]]],
  build: [[["rade", "Koja je sledeća?"], ["toma", "Žuta."]], [["vida", "Polomiću je kad bude gotova."], ["spasa", "Biću u blizini."]], [["bojan", "Pazi na moje razmake."], ["rade", "U piksel."]]],
  work: [[["rade", "Izgrađeno."], ["toma", "Pokaži."], ["rade", "Eno."], ["toma", "Prolazi."]], [["vida", "Pritisnula sam jedanaest puta."], ["spasa", "A dvanaesti?"]], [["toma", "Nešto ne štima."], ["spasa", "Stižem."]]],
  done: [[["rade", "Otvoreno je."], ["toma", "Proverio sam. Jeste."]], [["vida", "Mogu li da probam?"], ["spasa", "Sad zaozbiljno?"], ["vida", "Zaozbiljno."]], [["bojan", "Vidi ta svetla."], ["rade", "Vidi te zidove."]]],
};
export const TALKS = [EN, SR];
export const talks = (lang) => (/^sr/i.test(lang ?? "") ? SR : EN);
