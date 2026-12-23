// Loxper world: who the townspeople are and what they say, to each other and to the owner. Written lines, filled in with
// what is really true in the project (the build, what was finished, who works on what). A small model on this computer
// can take over the talking when the owner wants that (game-folk.mjs); these lines are always there. Pure: no DOM.

import { DYED } from "./folk-wear.js";
import { createRandom, hashString } from "./world-art.js";

const NAMES = [
  "Milena", "Jovan", "Dragana", "Stefan", "Ljubica", "Nikola", "Jelena", "Marko", "Ana", "Luka", "Teodora", "Vuk", "Mina", "Petar", "Katarina", "Filip",
  "Danica", "Ognjen", "Ruža", "Bogdan", "Nada", "Relja", "Sonja", "Zoran", "Emma", "Noah", "Lucía", "Mateo", "Aiko", "Kenji", "Amara", "Kofi",
  "Freya", "Lars", "Chiara", "Paolo", "Leila", "Omar", "Priya", "Arjun", "Mei", "Wei", "Zofia", "Tomasz", "Elif", "Emre", "Ines", "Hugo",
  "Maja", "Andrej", "Olga", "Dejan", "Greta", "Otto", "Nour", "Samir", "Tara", "Finn", "Isla", "Bruno", "Vesna", "Goran", "Lena", "Jakov",
  "Senka", "Miloš", "Clara", "Viktor", "Yara", "Idris", "Hana", "Ravi", "Irena", "Pavle", "Rosa", "Diego", "Aleksa", "Nevena", "Ivo", "Mila",
];

// What people are: [the job, what they say about it].
const JOBS = {
  any: [
    ["teacher", "I teach the little ones. This morning they all drew the big build. In nine of the drawings it can fly."],
    ["postman", "I bring the letters. I know every door here, and most of the dogs."],
    ["student", "I study. Well, I'm on my way to study. By the long way round."],
    ["barber", "I cut hair. People tell a barber everything, so ask me anything."],
    ["musician", "I play the accordion. The neighbours know. The neighbours have opinions."],
    ["tailor", "I sew. If your jacket ever gives up on you, come and see me."],
    ["doctor", "I look after people here. It's mostly hammered thumbs lately."],
    ["librarian", "I keep the books. Somebody has to know where everything is written down."],
    ["photographer", "I take one picture of the build every day, always from the same spot. One day I'll play them all in a row."],
    ["pensioner", "I'm retired. It's a full-time job, there's so much to watch."],
  ],
  meadow: [
    ["baker", "I bake. The bread goes in at four, so by now I'm half asleep and very proud."],
    ["beekeeper", "I keep bees, forty thousand of them. They work in better order than any of us."],
    ["gardener", "I grow roses, and I argue with the snails about them."],
    ["miller", "I run the mill. When there's no wind, I sit down and call it planning."],
    ["shepherd", "I have thirty-one sheep. I count them every evening. It takes a while, I keep nodding off."],
    ["carpenter", "I make tables. Measure twice, cut once, then find the pencil behind your ear."],
    ["florist", "I sell flowers. Mostly to people who forgot something."],
  ],
  sand: [
    ["tea seller", "I sell tea. Sit in the shade, drink it hot, and the day gets cooler. It really does."],
    ["weaver", "I weave carpets. One takes a winter. You can't hurry a knot."],
    ["well keeper", "I look after the well. It's the most important hole in town."],
    ["potter", "I make pots. The good ones hold water, the others hold flowers."],
    ["date farmer", "I grow dates. The palms are older than me and much more patient."],
    ["camel driver", "I walk with camels. They know the way. I'm there for the conversation."],
    ["mapmaker", "I draw maps. The dunes move, so I'll always have work."],
  ],
  snow: [
    ["ski teacher", "I teach skiing. The first lesson is how to fall. Everyone passes that one."],
    ["stove fitter", "I fit stoves. In January I'm the most popular person in town."],
    ["bun baker", "I bake cinnamon buns. If you can smell them, there are still some left."],
    ["ice fisher", "I fish through the ice. It's mostly sitting, and I'm very good at it."],
    ["dog trainer", "I train sled dogs. Or they train me, we haven't settled it."],
    ["woodcutter", "I bring in the wood. It keeps you warm twice."],
    ["knitter", "I knit. That hat over there is mine. And that one. And that one too."],
  ],
  neon: [
    ["noodle cook", "I cook noodles till four in the morning. The city never sleeps, but it does get hungry."],
    ["night DJ", "I play records at night. If the pavement hums, that's me."],
    ["sign fitter", "I fix the neon signs. When a letter goes out, the whole street says something else."],
    ["courier", "I carry parcels. Three streets, two bridges, no lift. Best job there is."],
    ["arcade owner", "I run the arcade. The high score is mine and it's staying mine."],
    ["taxi driver", "I drive nights. I've heard every story in this town twice."],
    ["repairer", "I fix gadgets. Most of them only wanted to be switched off and on."],
  ],
  rust: [
    ["scrap dealer", "I buy scrap. To you it's a bent pipe. To me it's a bent pipe with a future."],
    ["welder", "I weld. If it holds, it's mine. If it doesn't, it was like that before."],
    ["crane driver", "I drove cranes for thirty years. That one at the build is a beauty, listen to it."],
    ["inventor", "I invent things. The last one was a hat with a kettle. People aren't ready."],
    ["mechanic", "I mend engines. An engine tells you what hurts, you only have to listen."],
    ["pigeon keeper", "I keep pigeons on the roof. They always come home. Not on time, but home."],
    ["stoker", "I keep the boilers going. Warm hands, black face, good company."],
  ],
  harbor: [
    ["fisher", "I fish. The best ones got away, naturally, I can show you how big they were."],
    ["net mender", "I mend nets. A net is only holes, held together by patience."],
    ["lighthouse keeper", "I keep the light. It's one lamp, but everyone out there is glad of it."],
    ["ferry captain", "I run the ferry. Over and back, over and back. I've sailed around the world without leaving."],
    ["fishmonger", "I sell fish. Fresh this morning, and I'd say so even if you didn't ask."],
    ["boat builder", "I build boats. If the water stays outside, it's a good one."],
    ["dock worker", "I load ships. Everything in the world has been in a crate once."],
  ],
  orbit: [
    ["oxygen gardener", "I grow the plants that make our air. Say something nice to them as you go by."],
    ["geologist", "I collect rocks. Up here that means I collect everything."],
    ["radio operator", "I talk to home. There's a small delay, which is good for arguments."],
    ["rover mechanic", "I look after the rovers. The dust gets into everything. Everything."],
    ["star mapper", "I map stars. I've done quite a few. There are some left."],
    ["cook", "I cook in low gravity. The soup is an adventure."],
    ["suit tailor", "I sew spacesuits. It's like any tailoring, only nobody forgives a loose stitch."],
  ],
};

// How someone is: what they say first, how they answer, how they leave.
const NATURES = {
  cheerful: { hello: ["Hello, {owner}! What a day.", "There you are, {owner}! I was hoping you'd come by.", "{owner}! Good to see you."], bye: ["See you around!", "Come by again!"] },
  grumpy: { hello: ["Hm. {owner}. Mind the pavement, I've just walked on it.", "Yes? Ah, it's you, {owner}. That's all right then.", "If it's about the noise, it isn't me."], bye: ["Right. Back to it.", "Hm. Take care, then."] },
  dreamy: { hello: ["Oh! {owner}. I was just looking at the {sky}.", "Hello, {owner}. Did you hear that? No? Never mind.", "Sometimes I stand here and forget where I was going."], bye: ["Where was I…", "Until next time, whenever that is."] },
  curious: { hello: ["{owner}! Is it true that you plan all of this?", "Hello, {owner}. What are you carrying today?", "I have so many questions, {owner}. But you start."], bye: ["I'll think of ten more questions now.", "Tell me how it ends!"] },
  practical: { hello: ["Good day, {owner}. What can I do for you?", "{owner}. Quick word? I've got a minute.", "Hello. If you need a hand, say so."], bye: ["Good. On we go.", "Work's waiting. Bye, {owner}."] },
  shy: { hello: ["Oh. Hello.", "Um. Hi, {owner}.", "Hello, {owner}. I didn't think you'd stop."], bye: ["That was nice. Bye.", "Bye, then."] },
};
export const NATURE_NAMES = Object.keys(NATURES);

// Person number i of this city.
export function personality(biome, i, seed) {
  const random = createRandom(hashString(`${biome}:${seed}:${i}`));
  const local = JOBS[biome] ?? JOBS.meadow;
  const jobs = [...local, ...JOBS.any, ...local]; // most people do what's done here
  const [job, about] = jobs[(i * 5 + (hashString(biome) % 7)) % jobs.length];
  return { name: NAMES[(i * 37 + (hashString(biome) % NAMES.length)) % NAMES.length], job, about, nature: NATURE_NAMES[Math.floor(random() * NATURE_NAMES.length)], seed };
}

// ---------------------------------------------------------------- what's true right now

// facts: { owner, build (the name of what's being built) | null, what ("a brass locomotive"), placed, total, done: { id,
// title } | null, doing: { robot, id, title } | null, waiting: how many things wait for the owner, biome, away }.
// away: { build, where ("in the desert bazaar") }, only on a visit: the build, the crew and the work are somewhere else.
const SKY = { meadow: "clouds", sand: "dunes", snow: "snowflakes", neon: "signs", rust: "smoke rings", harbor: "gulls", orbit: "Earth" };
const fillIn = (text, words) => text.replace(/\{(\w+)\}/g, (_, key) => String(words[key] ?? ""));
const short = (title, most = 34) => {
  const text = String(title ?? "").trim();
  if (text.length <= most) return text;
  const cut = text.slice(0, most).replace(/\s+\S*$/, "");
  return `${cut || text.slice(0, most)}…`;
};
function wordsOf(facts) {
  const left = Math.max(0, (facts.total ?? 0) - (facts.placed ?? 0));
  return {
    owner: facts.owner || "friend", build: facts.build ?? "", what: facts.what ?? "", placed: facts.placed ?? 0, total: facts.total ?? 0, left, parts: left === 1 ? "part" : "parts",
    far: facts.away?.build ?? "", where: facts.away?.where ?? "", done: short(facts.done?.title), doing: short(facts.doing?.title), robot: facts.doing?.robot ?? "", sky: SKY[facts.biome] ?? SKY.meadow,
  };
}

// ---------------------------------------------------------------- between themselves

// Each: [when it may be said, line, answer, line, …]. {a} and {b} are the two; {ja} and {jb} their jobs.
const building = (f) => Boolean(f.build && f.total);
const atHome = (f) => !f.away;
const heardOf = (f) => Boolean(f.away?.build);
const started = (f) => building(f) && f.placed > 0 && f.placed < f.total;
const TALK = [
  [started, "{placed} parts are in now. I counted.", "You count every morning, {a}.", "And every morning I'm right."],
  [started, "It's only {left} more {parts}, isn't it?", "Only, says {a}. Have you seen the size of them?"],
  [started, "Did you see the crane move today?", "I hold my breath every time.", "So does the crane, I think."],
  [building, "Do you think {build} will really work?", "Everything has worked so far, {a}.", "That's what worries me."],
  [building, "My cousin wants to know what {build} is for.", "What did you say?", "I said: wait and see. Then I went to see."],
  [building, "What will we look at when {build} is done?", "The next one, {a}. There's always a next one."],
  [building, "I bet you a coffee they finish before spring.", "You said that last spring.", "And I bought the coffee."],
  [(f) => building(f) && f.placed === 0, "Nothing on the plinth yet.", "Give them time, {a}. First they think, then they build.", "I'd have started with the thinking too."],
  [(f) => building(f) && f.placed >= f.total, "It's finished. It's really finished!", "I keep walking past just to look at it.", "Me too. That's why we keep meeting."],
  [(f) => f.done, "They finished \"{done}\".", "Already? It was only a hole in the ground!", "Go and look, {b}."],
  [(f) => f.done, "Have you heard? \"{done}\" is done.", "And checked?", "Toma checked it. Then he checked it again."],
  [(f) => f.doing, "{robot} is working on \"{doing}\".", "Is that the one with all the sparks?", "They all have sparks, {a}."],
  [(f) => f.doing, "I can hear {robot} from my kitchen.", "What's it building?", "\"{doing}\", says the sign."],
  [(f) => f.waiting > 0, "There's something on the board for {owner}.", "Again? Somebody should tell them.", "You tell them, {a}. I'm shy."],
  [(f) => f.waiting > 0, "Why has it gone so quiet over there?", "They're waiting for {owner} to say yes.", "Ah. The most important tool of all."],
  [(f) => f.away, "That's {owner}, isn't it?", "The one with the robots?", "And without the robots, for once."],
  [(f) => f.away, "Another visitor on the road today.", "They all ask the way to somewhere else.", "And then they stay for a coffee."],
  [heardOf, "They're building {far} {where}.", "What for?", "Nobody asks that about a mountain, {a}."],
  [heardOf, "My aunt has seen {far}.", "Is it big?", "She talked about it for two hours."],
  [(f) => f.away, "When will somebody build on the free plot?", "They've been saying \"soon\" since I was small.", "You're still small, {a}."],
  [null, "Did you catch the bus?", "It caught me. I was standing in the road."],
  [atHome, "Sveta said good morning to me today.", "He says it to everyone, {a}.", "Yes, but he knew my name."],
  [atHome, "I asked Rade what he thinks about life.", "And?", "He said: \"Specified. Next.\""],
  [atHome, "Toma looked at my fence for ten minutes.", "Is something wrong with it?", "He said: \"Not yet.\""],
  [atHome, "Vida rang my doorbell forty times.", "What did she want?", "To see what happens the forty-first time."],
  [atHome, "Spasa mended my gate.", "Did you ask?", "No. The gate did, apparently."],
  [atHome, "Do robots drink coffee?", "Rade had a can of oil with me once.", "And how was it?", "Quiet."],
  [null, "How's the work, {b}?", "I'm a {jb}, {a}. It never ends, and I'd be sad if it did."],
  [null, "Being a {ja} isn't what it used to be.", "What did it use to be?", "The same, but I was younger."],
  [null, "I'd never manage to be a {jb}.", "It's easy. You start, and then you don't stop."],
  [null, "Are you coming tonight?", "Is there music?", "There's me with a spoon and a pot.", "Then I'll come late."],
  [null, "You look tired, {b}.", "I got up early to be lazy for longer."],
  [null, "Have you eaten?", "Twice. But I'm open to talks."],
  [null, "I had something to tell you.", "Go on.", "It's gone. It was good, too."],
  [null, "Did you lock the door?", "Now I have to go back. Thank you, {a}.", "Any time."],
  [null, "My neighbour has bought a trumpet.", "Oh no.", "He's bought two."],
  [null, "I walked all the way around the town.", "What did you see?", "Mostly my own feet. And {b}, now."],
  [null, "If you could live anywhere, where would it be?", "Here. But one house to the left, there's more sun."],
  [null, "I'm learning to say no.", "Can you help me carry a cupboard?", "Yes. Oh, bother."],
  [null, "Somebody is driving that motorbike again.", "That's {owner}.", "Then I'll wave. And then I'll jump."],
  [null, "Which way are you going?", "The same as you, if you're going for a coffee."],
];
// Only heard in one place. {a}, {b}, {ja} and {jb} as above. { b: "scarf" } first: said only when that one wears it.
const LOCAL = {
  meadow: [
    ["Smells like rain.", "You say that every day, {a}.", "And one day I'll be right."],
    ["The apples are early this year.", "Or we're late."],
    [{ b: "sunhat" }, "The bees like you.", "They like my hat. There's a flower on it."],
    ["Somebody left the gate open again.", "Which one?", "All of them. The sheep say thank you."],
    ["The mill's turning on its own today.", "That's the wind, {a}.", "I know. I just like to give it credit."],
    ["I planted carrots.", "And?", "And the rabbits planted themselves."],
    ["Is that hay in your hair?", "It's a long story and a short nap."],
    ["The nightingale kept me up.", "Lucky you.", "Till five, {b}. It has a big repertoire."],
    ["Coming to the harvest dance?", "I have two left feet.", "Bring them both."],
  ],
  sand: [
    ["Warm today.", "It's a desert, {a}.", "Still. Worth mentioning."],
    ["I've got sand in my shoes.", "I've got shoes in my sand."],
    ["That dune wasn't there yesterday.", "It says the same about you."],
    ["Stand on this side, there's shade.", "Since when?", "Since you stood there, {b}."],
    ["The camel ate my list.", "What was on it?", "I'll ask the camel."],
    ["More tea?", "That's my ninth.", "So, a small one."],
    ["The well's sweet this week.", "Don't tell everyone.", "I'm telling you."],
    ["I saw a lake on the way here!", "There's no lake, {a}.", "It was very convincing."],
    [{ b: "robe" }, "How do you stay so cool in that robe?", "I walk slowly and I worry later."],
  ],
  snow: [
    ["Is it colder than yesterday?", "My nose says yes.", "Mine stopped answering."],
    ["It snowed on my clean steps.", "The snow doesn't know they're yours."],
    ["I've lost a mitten.", "Left or right?", "The warm one."],
    ["How many pairs of socks today?", "Three.", "Summer already?"],
    ["The lake's frozen solid.", "Did you test it?", "The dog did. He's very pleased with himself."],
    ["I built a snowman.", "I met him. He said you were in a hurry."],
    ["Come in for a minute, the stove's on.", "A minute?", "Till March, then."],
    ["Did you see the lights in the sky?", "The green ones?", "I thought it was my neighbour's kitchen."],
    [{ b: "scarf" }, "You've got an icicle on your scarf.", "It's holding the scarf together."],
  ],
  neon: [
    ["I haven't seen the stars for a year.", "Look down. The puddles have better ones."],
    ["The big sign flickers again.", "It's not broken. It's winking."],
    [{ a: "visor" }, "My visor updated itself.", "What's new?", "Now it's pink and it knows my birthday."],
    ["Noodles?", "It's three in the morning.", "So, breakfast."],
    ["The lift says it's on floor minus four.", "We don't have a minus four.", "It sounded so sure."],
    [{ b: "dyed hair" }, "I like the hair.", "It's called Tuesday.", "What's Wednesday?", "Green."],
    ["Did you hear the bass last night?", "Hear it? It moved my fridge."],
    ["My door wants a password now.", "What is it?", "That's what I asked the door."],
    ["The vending machine said good night to me.", "It never says that to me.", "You kicked it, {b}."],
  ],
  rust: [
    ["Everything squeaks today.", "That's the town saying good morning."],
    ["Is that rust on your sleeve?", "That's the local colour, {a}."],
    ["The boiler's singing again.", "Is that good?", "It's good till it stops, or gets to the chorus."],
    ["I found a perfectly good spring.", "What's it from?", "I'll know when something falls over."],
    ["Pass me the seven-eighths.", "This one?", "That's a spoon, {b}.", "It's a seven-eighths spoon."],
    [{ b: "goggles" }, "Are those goggles new?", "New to me. Old to three other people."],
    ["The chimney made a smoke ring.", "How big?", "The pigeons flew through it. Twice."],
    ["What are you making?", "I don't know yet. It's already dangerous."],
    ["Mind your step, that's fresh paint.", "On rust?", "Under it, by now."],
  ],
  harbor: [
    ["The gulls took my sandwich.", "They have a system, {a}.", "They have my sandwich."],
    ["The tide's going out.", "It'll be back. It forgot its boats."],
    ["How was the catch?", "Two fish and a boot.", "A good boot?", "It fits, if that's what you mean."],
    ["Fog tomorrow.", "How do you know?", "My knee and the radio agree for once."],
    ["Who painted that boat pink?", "I did.", "It's lovely. I can see it with my eyes shut."],
    ["Ever been past the lighthouse?", "Once. There's more water."],
    ["Your knot came undone.", "That's a slip knot, {a}.", "It slipped."],
    ["The ferry was on time today.", "No!", "The captain was as surprised as anyone."],
    ["I named my boat after you, {b}.", "I'm touched.", "It leaks a bit."],
  ],
  orbit: [
    ["Beautiful Earth tonight.", "Every night, {a}.", "Every night I say it."],
    ["I jumped and came down on the next roof.", "That's low gravity for you.", "That's what I told the roof."],
    ["My nose itches.", "And you're in a helmet.", "This is the worst part of space, {b}."],
    ["How much air have you got?", "Plenty. Why?", "Then I've got time to tell you about my holiday."],
    ["I dropped my spanner yesterday.", "Did you find it?", "It's still coming down."],
    ["The tomatoes in the dome are ripe.", "All of them?", "Both of them."],
    ["I weigh twelve kilos here.", "You look lighter.", "I never want to go home."],
    ["There's dust in my visor again.", "It's moon dust. People paid billions for that."],
    ["Can you hear me?", "You're on the wrong channel, {a}.", "Then how did you answer?"],
  ],
};

const wears = ({ character: c }, what) => Boolean(c) && (what === "dyed hair" ? DYED.has(c.hair.color) && c.hair.style !== "bald" && !["headscarf", "turban"].includes(c.hat.style) : [c.top.style, c.hat.style, c.glasses.style, ...c.extras].includes(what));

// A little conversation: [{ who: 0 | 1, text }]. pick: 0–1, so a test can ask for every one.
export function exchange(a, b, facts = {}, pick = Math.random()) {
  const fits = [...TALK.filter(([when]) => !when || when(facts)).map(([when, ...lines]) => ({ lines, weight: when && when !== atHome ? 2 : 1 })), ...(LOCAL[facts.biome] ?? LOCAL.meadow).flatMap((entry) => {
    const only = typeof entry[0] === "object" ? entry[0] : null;
    if (only && ((only.a && !wears(a, only.a)) || (only.b && !wears(b, only.b)))) return [];
    return [{ lines: only ? entry.slice(1) : entry, weight: 2.5 }];
  })];
  let at = Math.min(0.999999, Math.max(0, pick)) * fits.reduce((sum, f) => sum + f.weight, 0);
  const { lines } = fits.find((f) => (at -= f.weight) < 0) ?? fits[0];
  const words = { ...wordsOf(facts), a: a.name, b: b.name, ja: a.job, jb: b.job };
  return lines.map((text, i) => ({ who: i % 2, text: fillIn(text, words) }));
}

// What someone calls out: jumping aside, cheering, or just seeing the owner. Half of it only in one place.
const CALLS = {
  jump: ["Whoa!", "Hey! Pavement!", "Easy, {owner}!", "I'm walking here!", "Slow down!", "Nice bike! Too close!"],
  cheer: ["It fits!", "Bravo!", "Another one in!", "Did you see that?", "Look at it!", "Well done, {owner}!"],
  hello: ["Hi, {owner}!", "Good to see you!", "Hello there!", "Looking good, {owner}!"],
};
const LOCAL_CALLS = {
  meadow: { jump: ["Mind the flowers!", "My good shoes!", "You'll scare the bees!"], hello: ["Morning, {owner}! Lovely day.", "Take an apple, {owner}!", "Mind the puddle!"] },
  sand: { jump: ["My carpets!", "You've got sand in my tea!", "Not even the camels do that!"], hello: ["Peace and shade, {owner}!", "Drink something, {owner}!", "Come and sit in the shade!"] },
  snow: { jump: ["Careful, ice!", "Brrr-akes, {owner}!", "Snow in my collar!"], hello: ["Button up, {owner}!", "Cold enough for you?", "Mind the ice, {owner}!"] },
  neon: { jump: ["Watch the paint!", "Red light, {owner}!", "Lag! Lag!"], hello: ["Evening, {owner}. It's always evening.", "Nice glow, {owner}!", "Yo, {owner}!"] },
  rust: { jump: ["Steam and thunder!", "Mind the pipes!", "Brakes, {owner}, brakes!"], hello: ["Good steam, {owner}!", "Sounds like a healthy engine!", "Morning! Mind the sparks!"] },
  harbor: { jump: ["Man overboard!", "Starboard, {owner}!", "Mind the nets!"], hello: ["Ahoy, {owner}!", "Fair winds, {owner}!", "Fresh fish, {owner}!"] },
  orbit: { jump: ["Whooooa!", "I'll be down in a minute!", "My helmet!"], hello: ["Loud and clear, {owner}!", "Check your air, {owner}!", "Small step, {owner}!"] },
};
export function callOut(kind, facts = {}, pick = Math.random()) {
  const local = (LOCAL_CALLS[facts.biome] ?? LOCAL_CALLS.meadow)[kind] ?? [];
  const all = [...CALLS[kind], ...local, ...local];
  return fillIn(all[Math.min(all.length - 1, Math.floor(pick * all.length))], wordsOf(facts));
}

// ---------------------------------------------------------------- with the owner

const OPINIONS = {
  cheerful: "I love it. I'd have made it even bigger.",
  grumpy: "It blocks my view. The old view was worse, mind you.",
  dreamy: "At night, when nobody's there, I think it's breathing a little.",
  curious: "Which part was the hardest? No, don't tell me. Yes, tell me.",
  practical: "It stands straight and nobody rushed it. That's all I ask of anything.",
  shy: "I think it's beautiful. I haven't told anyone.",
};

// What it's like to live here.
const LIFE = {
  meadow: ["Quiet, green, and everyone knows what you had for lunch. I wouldn't swap it.", "You wake up with the birds here. You don't get a say in it.", "In spring it smells of flowers, in autumn of apples. In winter it smells of people waiting for spring."],
  sand: ["In the day you look for shade, in the evening everyone comes out. You learn to do things slowly and well.", "The robe keeps the sun off, the tea keeps you talking. That's really all there is to it.", "At night the sand's still warm and the sky's enormous. Stay for that."],
  snow: ["Cold outside, warm inside, and there's always soup. You make friends quickly when it's minus twenty.", "You dress like an onion. It takes a quarter of an hour to go out for bread.", "It's so quiet after it snows that you can hear the bakery."],
  neon: ["Bright. Loud. You sleep when you find a moment, and there's always someone awake to talk to.", "It rains light here. After a week you stop noticing, and after a year you can't sleep anywhere darker.", "Everybody's somebody else at night. I like that about it."],
  rust: ["Nothing's new and everything works. That's more than most places can say.", "It's loud, it's warm, and nobody here ever throws anything away.", "You get used to the noise. When it stops, everyone runs out to see what's wrong."],
  harbor: ["The sea decides what kind of day it'll be. We only decide on the jacket.", "Everybody leaves, and everybody comes back with a story. Some of them are even true.", "It smells of salt, tar and frying fish. I'd know it with my eyes closed."],
  orbit: ["You put the suit on before you go out, and you never, ever forget. After that it's mostly like anywhere else.", "Everything's light here, except the paperwork.", "You can see home from every window. It helps. Some days it doesn't."],
};

// What someone answers. topic: null (hello) | "job" | "build" | "news" | "place" | "crew". → { lines, topics: what can be asked next }
export function answer(person, topic, facts = {}) {
  const words = wordsOf(facts);
  const nature = NATURES[person.nature] ?? NATURES.cheerful;
  const pick = (list, salt) => list[hashString(`${person.id ?? person.name}:${salt}`) % list.length];
  const lines = [];
  if (topic === "job") lines.push(person.about);
  else if (topic === "build") {
    if (heardOf(facts)) lines.push(`${words.far}? That's ${words.where}. I've only heard of it.`, "Here there's just the free plot. The children play football on it.");
    else if (facts.away) lines.push("Nothing's being built here. There's only the free plot, and the children play football on it.");
    else if (!building(facts)) lines.push("There's nothing to see yet. First comes the plan, they say, and then the noise.");
    else {
      if (words.placed >= words.total) lines.push(`${words.build}? All ${words.total} parts are in. I was there for the last one.`);
      else if (words.placed) lines.push(`${words.build}: ${words.placed} of ${words.total} parts are in place, so ${words.left} to go.`);
      else lines.push(`It's going to be ${words.what || words.build}. ${words.total} parts, and not one of them in place yet.`);
      lines.push(OPINIONS[person.nature] ?? OPINIONS.cheerful);
    }
  } else if (topic === "news") {
    if (facts.waiting > 0) lines.push(facts.waiting === 1 ? "There's something on the board for you. I didn't read it. Well, I read a bit of it." : `There are ${facts.waiting} things on the board for you. Sveta knows about them.`);
    if (facts.doing) lines.push(`${words.robot} is working on "${words.doing}". You can hear it from here.`);
    if (facts.done) lines.push(`They finished "${words.done}", so I hear.`);
    if (!lines.length) lines.push(facts.away ? "You are. We don't get many visitors who drive like that." : "It's quiet. The robots are resting. I didn't know they could.");
  } else if (topic === "crew" && facts.away) lines.push("Your robots? They've never been here. One of them wrote a letter once. It was a list.");
  else if (topic === "crew") lines.push(pick(["Sveta sees everything. I tried to jump the queue at the bakery once, and he knew.", "I like Spasa best. Whatever comes back broken, he's glad to see it.", "Vida pressed every button in the lift. All of them. Twice.", "Toma never says hello. He says \"confirmed\". I take it as a hello.", "Rade builds exactly what's on the paper. So draw carefully."], "crew"));
  else if (topic === "place") lines.push(pick(LIFE[facts.biome] ?? LIFE.meadow, "place"));
  else lines.push(pick(nature.hello, "hello"));
  return { lines: lines.map((text) => fillIn(text, words)), topics: ["job", "build", "news", "place", "crew"].filter((t) => t !== topic) };
}
export const TOPIC_LABEL = { job: "What do you do here?", build: "What do you think of it?", news: "Anything new?", place: "What's it like to live here?", crew: "And the robots?" };
export const topicLabel = (topic, facts = {}) => (topic === "build" ? (heardOf(facts) ? `Have you heard of ${short(facts.away.build, 24)}?` : building(facts) ? `What about ${short(facts.build, 24)}?` : "What's going on here?") : TOPIC_LABEL[topic]);
export const farewell = (person, facts = {}) => fillIn((NATURES[person.nature] ?? NATURES.cheerful).bye[hashString(person.name) % 2], wordsOf(facts));

// The truth in plain sentences, for a small model: it may know this about the project and nothing else.
const WHERE = {
  meadow: "The town lies among green meadows, with a mill, bees and orchards.",
  sand: "The town lies in a hot desert, among dunes. People wear long robes and look for shade.",
  snow: "The town lies in deep snow, and it's freezing. People wear thick coats, fur hats and mittens.",
  neon: "It's a city of neon signs where it's always night. People wear jackets with strips of light.",
  rust: "It's an old town of steam, pipes and rusty metal. People wear overalls, goggles and flat caps.",
  harbor: "The town is a harbour by the sea, with boats, gulls and a lighthouse. People wear oilskins and striped jerseys.",
  orbit: "The town is a base on the moon, and the Earth is in the sky. Outside everyone wears a spacesuit with a glass helmet.",
};
export function factLines(facts = {}) {
  const words = wordsOf(facts);
  const lines = [WHERE[facts.biome], `The person who plans everything is called ${words.owner}.`].filter(Boolean);
  if (building(facts)) lines.push(`The town is building ${words.what ? `${words.what} called ${words.build}` : words.build}. ${words.placed} of ${words.total} parts are in place.`);
  else if (facts.away) lines.push(`${words.owner} is only visiting, and nothing is being built here.${words.far ? ` What ${words.owner} builds is called ${words.far}. It stands far away, ${words.where}.` : ""}`);
  else lines.push("Nothing is being built yet: the plan comes first.");
  if (facts.done) lines.push(`Already finished, among other things: "${words.done}".`);
  if (facts.doing) lines.push(`Right now the robot ${words.robot} works on "${words.doing}".`);
  if (facts.waiting > 0) lines.push(`${facts.waiting} thing${facts.waiting === 1 ? " waits" : "s wait"} for ${words.owner} on the board.`);
  if (!facts.away) lines.push("Five robots do the building: Sveta leads, Rade builds, Toma checks, Vida tries everything out, Spasa mends what came back.");
  return lines;
}
