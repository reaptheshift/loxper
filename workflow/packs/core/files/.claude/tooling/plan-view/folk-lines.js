// Loxper world: the words of the townspeople. Written lines, in the voice of somebody you'd like to have as a neighbour:
// short, warm, a little dry. {names} are filled in by folk-voice.js with what is true right now, in this world, for these
// two. Data only.

// ---------------------------------------------------------------- what they are

// [the job, what they say about it]. {boy}, {wife}, {grandpa}: the right word for whoever is speaking.
export const JOBS = {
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
  ],
  meadow: [
    ["baker", "I bake. The bread goes in at four, so by now I'm half asleep and very proud."],
    ["beekeeper", "I keep bees, forty thousand of them. They work in better order than any of us."],
    ["gardener", "I grow roses, and I argue with the snails about them."],
    ["miller", "I run the mill. When there's no wind, I sit down and call it planning."],
    ["shepherd", "I have thirty-one sheep. I count them every evening. It takes a while, I keep nodding off."],
    ["carpenter", "I make tables. Measure twice, cut once, then find the pencil behind your ear."],
    ["florist", "I sell flowers. Mostly to people who forgot something."],
    ["farmer", "I farm. You put it in the ground, you worry for five months, and then everyone says how easy it looks."],
  ],
  sand: [
    ["tea seller", "I sell tea. Sit in the shade, drink it hot, and the day gets cooler. It really does."],
    ["weaver", "I weave carpets. One takes a winter. You can't hurry a knot."],
    ["well keeper", "I look after the well. It's the most important hole in town."],
    ["potter", "I make pots. The good ones hold water, the others hold flowers."],
    ["date farmer", "I grow dates. The palms are older than me and much more patient."],
    ["camel driver", "I walk with camels. They know the way. I'm there for the conversation."],
    ["mapmaker", "I draw maps. The dunes move, so I'll always have work."],
    ["tomb guide", "I show people the tombs. Rule one: don't touch anything. Rule two: if something touches you, walk."],
  ],
  snow: [
    ["ski teacher", "I teach skiing. The first lesson is how to fall. Everyone passes that one."],
    ["stove fitter", "I fit stoves. In January I'm the most popular person in town."],
    ["bun baker", "I bake cinnamon buns. If you can smell them, there are still some left."],
    ["ice fisher", "I fish through the ice. It's mostly sitting, and I'm very good at it."],
    ["dog trainer", "I train sled dogs. Or they train me, we haven't settled it."],
    ["woodcutter", "I bring in the wood. It keeps you warm twice."],
    ["knitter", "I knit. That hat over there is mine. And that one. And that one too."],
    ["mountain guide", "I take people up the mountain. The way up is free. It's the way down you pay me for."],
  ],
  neon: [
    ["noodle cook", "I cook noodles till four in the morning. The city never sleeps, but it does get hungry."],
    ["night DJ", "I play records at night. If the pavement hums, that's me."],
    ["sign fitter", "I fix the neon signs. When a letter goes out, the whole street says something else."],
    ["courier", "I carry parcels. Three streets, two bridges, no lift. Best job there is."],
    ["arcade owner", "I run the arcade. The high score is mine and it's staying mine."],
    ["taxi driver", "I drive nights. I've heard every story in this town twice."],
    ["repairer", "I fix gadgets. Most of them only wanted to be switched off and on."],
    ["street dancer", "I dance. The street's the floor, the signs are the lights, and nobody has to pay to get out."],
    ["shrine keeper", "I keep the small shrine. People come for one quiet minute. Then their pockets ring."],
  ],
  rust: [
    ["scrap dealer", "I buy scrap. To you it's a bent pipe. To me it's a bent pipe with a future."],
    ["welder", "I weld. If it holds, it's mine. If it doesn't, it was like that before."],
    ["crane driver", "I drove cranes for thirty years. That one at the build is a beauty, listen to it."],
    ["inventor", "I invent things. The last one was a hat with a kettle. People aren't ready."],
    ["mechanic", "I mend engines. An engine tells you what hurts, you only have to listen."],
    ["pigeon keeper", "I keep pigeons on the roof. They always come home. Not on time, but home."],
    ["stoker", "I keep the boilers going. Warm hands, black face, good company."],
    ["train driver", "I drive the night train. There's one rule: stay on the rails. I've made a whole career of it."],
  ],
  harbor: [
    ["fisher", "I fish. The best ones got away, naturally, I can show you how big they were."],
    ["net mender", "I mend nets. A net is only holes, held together by patience."],
    ["lighthouse keeper", "I keep the light. It's one lamp, but everyone out there is glad of it."],
    ["ferry captain", "I run the ferry. Over and back, over and back. I've sailed around the world without leaving."],
    ["fishmonger", "I sell fish. Fresh this morning, and I'd say so even if you didn't ask."],
    ["boat builder", "I build boats. If the water stays outside, it's a good one."],
    ["dock worker", "I load ships. Everything in the world has been in a crate once."],
    ["sailor", "I'm home till the next tide. The floor hasn't stopped moving yet, so forgive me if I lean."],
  ],
  orbit: [
    ["oxygen gardener", "I grow the plants that make our air. Say something nice to them as you go by."],
    ["geologist", "I collect rocks. Up here that means I collect everything."],
    ["radio operator", "I talk to home. There's a small delay, which is good for arguments."],
    ["rover mechanic", "I look after the rovers. The dust gets into everything. Everything."],
    ["star mapper", "I map stars. I've done quite a few. There are some left."],
    ["cook", "I cook in low gravity. The soup is an adventure."],
    ["suit tailor", "I sew spacesuits. It's like any tailoring, only nobody forgives a loose stitch."],
    ["rocket pilot", "I fly the rocket. The first hundred metres are the hard part. After that it's mostly falling, in a good direction."],
  ],
  cave: [
    ["miner", "I dig. The mountain and I have an agreement: I take a little, and it doesn't sit down."],
    ["mushroom grower", "I grow mushrooms. They like the dark, they like the quiet, and they never ask how your day was."],
    ["lamp keeper", "I light the lamps, all four hundred and twelve. When I'm done, the first one has gone out. I've never been bored."],
    ["bat herder", "I herd bats. Nobody believes me till I whistle."],
    ["crystal cutter", "I cut crystals. You tap, you listen, you tap again. One day I'll hear what they're trying to say."],
    ["lift keeper", "I work the old lift. I've been to the top once. Very bright. I came straight back."],
    ["door carver", "I carve front doors into the rock. Down here you're only as good as your door."],
    ["newcomer", "I came down for a weekend. That was eleven years ago. Don't tell them at my work."],
  ],
  rift: [
    ["gravity clerk", "I hand out the gravity. Everyone gets enough to walk home. On holidays a little less."],
    ["echo collector", "I collect echoes. I have one that hasn't been said yet. I keep it wrapped up."],
    ["clock feeder", "I feed the late clock. It eats eleven minutes a day. Nobody has missed them so far."],
    ["stair builder", "I build stairs that stop. People ask why they stop. Because they were finished."],
    ["colour sorter", "I sort the colours. There are nine hundred and four, and one that won't hold still."],
    ["shadow tailor", "I take up shadows. Yours is a little long in the afternoon. Shall I?"],
    ["nothing keeper", "I look after the nothing. There used to be more of it, but somebody put a path through."],
    ["moment gardener", "I water the moments. The small ones grow best when you don't look straight at them."],
    ["star fisher", "I fish for stars, off the edge. You throw most of them back."],
  ],
};

// What only somebody at the right spot is: in the field, by the water, on the pad where a monument grows.
export const ROLES = {
  angler: "I fish. Well, I hold the rod. The fish does as it likes.",
  "lake fisher": "I fish in the black lake. The fish have no eyes, so they can't see me coming. They still know.",
  "monument builder": "I'm building the monument. Every piece you bring goes on the stack, and then it goes up. I never look down. That's the trick.",
};

// Who is out when the others sleep (NIGHT in folk-day.js).
Object.assign(ROLES, {
  "night watch": "I walk round till the morning. At three I call out that all's well. Nobody has ever answered.",
  stargazer: "I look at the stars. It's very old light. I feel quite young out here.",
  "frog counter": "I count the frogs. Forty-one so far. They all stop when I say a number out loud.",
  "night owl": "I'm awake at night. I don't do anything with it. I just like having it to myself.",
  "night baker": "I bake while you sleep. When you can smell it, it's four. Turn over, it isn't ready yet.",
  sleepwalker: "Zzz… no, the blue one… put it on the boat… zzz.",
  "fire keeper": "I keep the fire. You add wood, you say nothing, and sooner or later somebody tells you everything.",
  "torch skier": "We ski down with torches when it gets dark. From the village it looks like a very slow star.",
  "stove keeper": "I go round and put wood on the stoves. Everybody thinks theirs just burns well.",
  "shore sailor": "I'm on land till the tide turns. So I'm telling my stories now, while nobody can swim away.",
  "night angler": "The big ones bite at night. So do the gnats. I call it even.",
  "night gardener": "I water the plants at night. Hold your breath and you can hear a leaf open.",
  "night miner": "I dig at night. It's exactly as dark as by day, only the tea's better.",
  "dream collector": "I collect what people dream and then forget. Yours was about a door. It's on the shelf.",
});

// Children have no trade, but ask them.
export const CHILDREN = {
  any: [
    ["kite flyer", "I fly kites. This one has been in four trees. That's more trees than me."],
    ["goalkeeper", "I'm in goal. Nobody has scored today. Nobody has come, either."],
    ["explorer", "I'm exploring. I've got a map. I drew it myself, so it's only of places I know."],
    ["detective", "I'm a detective. Somebody ate my biscuit. I think it was me, but I can't prove it."],
    ["pupil", "I go to school. We did numbers today. There are a lot of them."],
    ["future grown-up", "I'm going to be old one day. I've already started."],
  ],
  meadow: [["frog catcher", "I caught a frog. Then the frog caught a fly. We're a team."]],
  sand: [["dune slider", "I slide down the dunes on a tray. It's my mum's tray. She thinks it's at my aunt's."]],
  snow: [["snowball expert", "I make snowballs. Forty so far. I don't throw them, I'm saving up."]],
  neon: [["arcade champion", "I'm on level nine. There are only eight. Something went wrong and it's brilliant."]],
  rust: [["spring collector", "I collect springs. I have thirty-one. Thirty. One got away."]],
  harbor: [["pirate", "I'm a pirate. That's my ship, the big one. They don't know yet."]],
  orbit: [["jump champion", "I jumped over a whole rover! It was a small rover. I mean, I'm small too."]],
  cave: [["echo tester", "I test the echoes. HELLO! See? Still works."]],
  rift: [["youngest", "I'm nine. Or I have nine. One of those."]],
};

// Those who have done their share.
export const ELDERS = [
  ["pensioner", "I'm retired. It's a full-time job, there's so much to watch."],
  ["chess player", "I play chess. I've lost to everyone here at least once, so I know them all very well."],
  ["storyteller", "I tell stories. Some of them are true. I've forgotten which, and nobody minds."],
  ["grandparent", "I have seven grandchildren, and I know all their names. Not always in the right order."],
  ["card player", "I play cards for buttons. Look at my coat: I'm having a bad week."],
];

// The same work, another word: [a woman, a man].
export const CALLED = { postman: ["postwoman", "postman"], grandparent: ["grandmother", "grandfather"] };

// How someone is: what they say first, how they answer, how they leave.
export const NATURES = {
  cheerful: { hello: ["Hello, {owner}! What a day.", "There you are, {owner}! I was hoping you'd come by.", "{owner}! Good to see you."], bye: ["See you around!", "Come by again!"] },
  grumpy: { hello: ["Hm. {owner}. Mind the pavement, I've just walked on it.", "Yes? Ah, it's you, {owner}. That's all right then.", "If it's about the noise, it isn't me."], bye: ["Right. Back to it.", "Hm. Take care, then."] },
  dreamy: { hello: ["Oh! {owner}. I was just looking at the {sky}.", "Hello, {owner}. Did you hear that? No? Never mind.", "Sometimes I stand here and forget where I was going."], bye: ["Where was I…", "Until next time, whenever that is."] },
  curious: { hello: ["{owner}! Is it true that you plan all of this?", "Hello, {owner}. What are you carrying today?", "I have so many questions, {owner}. But you start."], bye: ["I'll think of ten more questions now.", "Tell me how it ends!"] },
  practical: { hello: ["Good day, {owner}. What can I do for you?", "{owner}. Quick word? I've got a minute.", "Hello. If you need a hand, say so."], bye: ["Good. On we go.", "Work's waiting. Bye, {owner}."] },
  shy: { hello: ["Oh. Hello.", "Um. Hi, {owner}.", "Hello, {owner}. I didn't think you'd stop."], bye: ["That was nice. Bye.", "Bye, then."] },
};

// What children say first and last, whatever their nature.
export const CHILD_NATURE = {
  hello: ["Are you the one with the robots?", "I can jump from here to there. Look. Did you see?", "Hello! I'm not supposed to talk to strangers. What's your name?", "{owner}! Can you make the motorbike go BRRR?", "Guess what I've got in my hand. Wrong."],
  bye: ["Okay bye! Watch me run!", "Bye, {owner}! Bye! Bye!"],
};
// On the other side everyone says it a little differently.
export const RIFT_NATURE = {
  hello: ["{owner}. You're exactly on time. Nobody knows for what.", "Hello. You're the third {owner} today, and the first one with a shadow.", "Ah. You have a face as well. That makes it easier.", "Welcome. Please keep your feet roughly under you.", "Good. I was just about to have been expecting you."],
  bye: ["Goodbye. I'll remember this last week.", "Go carefully. The path knows you now."],
};

// ---------------------------------------------------------------- between themselves

// When a line may be said: by what's true right now, and by who the two are.
const building = (f) => Boolean(f.build && f.total);
const atHome = (f) => !f.away;
const heardOf = (f) => Boolean(f.away?.build);
const started = (f) => building(f) && f.placed > 0 && f.placed < f.total;
const guestDone = (f) => Boolean(f.away && f.guest?.name) && (f.guest.finished || (f.guest.total > 0 && f.guest.placed >= f.guest.total));
const guestGrows = (f) => Boolean(f.away && f.guest?.name && f.guest.total) && !guestDone(f);
const guestNearly = (f) => guestGrows(f) && f.guest.placed / f.guest.total >= 0.75;
const share = (f) => (f.biome === "neon" && Number.isFinite(f.monument?.share) ? f.monument.share : null) ?? NaN;
const hasWay = (f) => f.land?.ways.some((way) => !way.hidden);
const hasSpot = (f) => f.land?.spots.length > 0;
const grown = (f, a, b) => Boolean(a && b);
const bothOld = (f, a, b) => a?.age === "old" && b?.age === "old";
export const WHEN = { building, atHome, heardOf, guestDone, guestGrows, guestNearly };

// Each: [when it may be said, line, answer, line, …]. {a} and {b} are the two; {ja} and {jb} their jobs.
export const TALK = [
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
  [(f) => f.away && !f.guest, "When will somebody build on the free plot?", "They've been saying \"soon\" since I was small.", "You're still small, {a}."],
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
  // another project's build, on the plot in the middle of this town
  [guestGrows, "{gplaced} of {gtotal} parts are in, over on the big plot.", "And the others?", "Still in somebody's head, I suppose."],
  [guestGrows, "What's that going to be, on the big plot?", "{guest}.", "And before that?", "A puddle."],
  [guestNearly, "{guest} is nearly done.", "Don't say it so loud. It'll hear you."],
  [guestDone, "{guest} is finished, have you seen?", "I go past it twice a day. Once to go past and once to look."],
  // the monument in the night city
  [(f) => share(f) === 0, "They've put up the signs for a monument.", "Of whom?", "First the cranes, then the question."],
  [(f) => share(f) > 0 && share(f) < 1, "How far is the monument?", "{share} percent.", "Of what?", "Nobody has dared to ask."],
  [(f) => share(f) >= 1, "The monument's finished.", "And? Who is it?", "Depends where you stand."],
  // the way out of town, and what's around it
  [hasWay, "Did you know {way}?", "I've lived here all my life, {a}.", "So you didn't know."],
  [hasWay, "Somebody asked me the way to {to}.", "And you said?", "That {way}. Then we both felt clever."],
  [hasWay, "One day I'll go to {to}.", "It's not far. {Way}.", "I know. That's why it can wait."],
  [hasSpot, "I walked out to {spot} on Sunday.", "Is it far?", "There, no. Back, yes."],
  [hasSpot, "Let's meet at {spot}.", "When?", "When you find me."],
  [hasSpot, "Have you ever been to {spot}?", "Once, by accident.", "That's the best way to go anywhere."],
  // the door nobody has a key to
  [(f) => f.land, "My aunt says there's a door on the mountain.", "Where does it go?", "She won't say. She only bought sunglasses."],
  [(f) => f.land, "Do you believe in the hidden door?", "High above the snow village, where the path gives up?", "So you do."],
  // about home. {wife}: the speaker's; {yourwife}: the listener's
  [grown, "My {wife} says I talk too much.", "And what do you say?", "I haven't had the chance."],
  [grown, "I told my {wife} I'd be five minutes.", "When was that?", "What day is it?"],
  [grown, "How's your {yourwife}?", "Building a cupboard. Don't visit for a while."],
  [grown, "As a {boy} I could jump over that wall.", "Which wall?", "It fell down. It wasn't me."],
  [bothOld, "We used to dance on this square.", "We used to do it without sitting down afterwards."],
  [bothOld, "My knee says rain.", "Mine says snow.", "Then one of us has the wrong knee."],
  [bothOld, "I've known you for fifty years, {b}.", "And you still have my umbrella."],
  [bothOld, "In my day we walked everywhere.", "In your day everywhere was closer, {a}."],
];

// Only heard in one place. { b: "scarf" } first: said only when that one wears it; { has: "wood" }: only where there is one.
export const LOCAL = {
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
    [{ has: "wood" }, "A deer looked at me in the woods this morning.", "What did you do?", "I looked away first."],
    [{ has: "pasture" }, "The cows are lying down.", "So it'll rain.", "Or they're tired, {a}. Not everything's a message."],
    [{ has: "pond" }, "The frogs sang till midnight.", "What about?", "Mostly about being frogs."],
    [{ has: "graves" }, "I took flowers to my {grandpa}.", "What did you tell {him}?", "The price of flowers. {He} laughed, I'm sure of it."],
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
    [{ has: "dune" }, "A fox with enormous ears sat on my step.", "What did it want?", "Nothing. It had already heard."],
    [{ has: "rocks" }, "I found a lizard on my warm stone.", "Did you chase it off?", "It was there first. It has a very firm look."],
    [{ has: "graves" }, "Who's buried in the big one?", "A king.", "And in the small ones?", "People who told him it was too big."],
    [{ has: "oasis" }, "The camel looked at me as if I owed it money.", "Do you?", "A little."],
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
    [{ has: "peak" }, "There's a goat on the cliff again.", "How did it get up there?", "It's wondering the same about us."],
    [{ has: "wood" }, "Wolf tracks behind the woodshed.", "Big ones?", "Polite ones. They went around the vegetables."],
    ["I heard humming, up above the last houses.", "The wind.", "The wind doesn't hum in tune, {a}."],
    [{ has: "rocks" }, "The marmots whistled at me.", "That means danger.", "I was only carrying soup, {b}."],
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
    [{ has: "street" }, "That cat walks down the street as if she owned it.", "She does. I've seen the papers."],
    ["I warmed my hands and burned my gloves.", "Good fire?", "Ten out of ten."],
    ["Third floor, no lift, no windows.", "And the rent?", "They said it's a view of the future."],
    [{ has: "street" }, "The robot dog brought me a slipper.", "How kind.", "I don't own slippers, {b}."],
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
    [{ has: "scrap" }, "A rat carried my sandwich into the scrap.", "Did you follow it?", "It has a better kitchen than I do."],
    ["The night train whistled twice.", "What does twice mean?", "That the driver found the whistle."],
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
    [{ has: "shore" }, "A crab chased me off the beach.", "Sideways?", "It was faster sideways than I was forwards."],
    ["The lighthouse winked at me.", "It winks at everyone, {a}.", "Don't spoil it."],
    [{ has: "shore" }, "The seals are lying on the jetty again.", "What do they want?", "They looked as if they had tickets."],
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
    ["I went for a walk around the crater.", "How long did it take?", "Four jumps."],
    ["There's a black stone out there that wasn't on my map.", "Then the map's old.", "The stone's older, {b}. I asked it."],
    [{ has: "yard" }, "One of the moon hens laid an egg.", "Where is it?", "On its way down."],
    [{ has: "crater" }, "Something looked at me out of a crater.", "With big eyes?", "I'd say mostly eyes, {b}."],
  ],
  cave: [
    ["Nice weather today.", "There's no weather here, {a}.", "That's what's so nice about it."],
    ["Is it day or night up there?", "Does it matter?", "My cousin wrote \"good morning\". I want to answer properly."],
    ["What's the sky like?", "Like a ceiling, only nobody can find it.", "Sounds badly built."],
    ["The bats were late this evening.", "How do you know it's evening?", "The bats."],
    ["Mushroom soup tonight.", "And yesterday?", "Mushroom stew. We're not animals."],
    ["Something dripped on my head.", "It's been aiming for two hundred years. Be proud."],
    [{ b: "headlamp" }, "Don't look at me when you're talking.", "That's a bit rude.", "It's your lamp, {b}. I can see my own thoughts."],
    ["Somebody from above asked me where the windows are.", "What did you say?", "I showed them the door. They were very kind about it."],
    ["I knocked on the wall and something knocked back.", "That's my uncle. He lives there."],
    ["The crystals are humming again.", "What tune?", "The same as ever. They only know the one."],
    ["I met someone who's scared of the dark.", "Down here?", "On the way up."],
    [{ has: "cavelake" }, "There's something pale in the lake, with little hands.", "That's the olm. It's older than your house.", "Then I'll greet it first."],
    [{ has: "cavern" }, "There's a beetle asleep in my doorway.", "A big one?", "I measured the door, {b}. It's the same size."],
  ],
  rift: [
    ["Good Thursday.", "It's been Thursday since the bridge, {a}.", "A long one, then. Good."],
    ["You're upside down today.", "One of us is.", "Let's not count again. It was very close last time."],
    ["What time is it?", "Blue.", "Already?"],
    ["I counted my hands.", "How many?", "Enough. I counted twice, to be sure."],
    ["The ones who come through the door, are they people?", "They have pockets.", "Ah. Nearly, then."],
    ["The ground's a little to the left today.", "I'll tell the ground."],
    ["Somebody came through the door and asked where they were.", "What did you say?", "Here. It was the right answer."],
    ["I dreamed I was a chair.", "A good one?", "Somebody sat down and said \"finally\"."],
    ["Do you weigh anything today?", "Four.", "Four what?", "Just four."],
    ["It rained upwards again.", "Did you have your umbrella?", "Under my shoes, yes."],
    ["I put a small thing in a big box.", "And?", "Now the big thing's in a small box. I'm not doing that again."],
    [{ b: "halo" }, "Your light's a bit crooked.", "It's the head. The light is straight."],
    [{ has: "crystal" }, "A clock snail overtook me this morning.", "Were you standing still?", "I thought I was."],
    [{ has: "float" }, "A star deer looked at me, and then it wasn't there.", "Did it say when?"],
    [{ has: "float" }, "A paper bird landed on my hand.", "Did it say anything?", "\"Fold here.\""],
  ],
};

// Two children. The conditions are the same as in TALK.
export const KIDS = [
  [null, "Bet I can run to the corner before you.", "Which corner?", "The one I win at."],
  [null, "My tooth is loose. Look.", "Ew. Show me again."],
  [null, "You're it!", "We're not playing.", "That's what somebody who's it would say."],
  [null, "When I'm big I'll drive that motorbike.", "You can't reach the pedals.", "That's why I said when."],
  [null, "I've got three marbles and a snail.", "Swap for a button?", "Which button?"],
  [null, "I counted to a hundred.", "All of it?", "I left out the boring ones."],
  [null, "Do you want to see a trick?", "Yes!", "It's over. Did you see it?"],
  [null, "What's behind that wall?", "The other side of the wall."],
  [null, "I'm not tired.", "You're yawning.", "I'm just breathing wide."],
  [null, "Let's play shop.", "What do you sell?", "Shops."],
  [atHome, "A robot waved at me.", "Which one?", "The one that waved."],
  [atHome, "Rade let me hold a screw.", "Whoa.", "It was a real one."],
  [hasSpot, "I dare you to go to {spot}.", "Alone?", "With me. Behind me."],
  [(f) => f.land, "There's a secret door on the mountain.", "Who told you?", "Nobody. That's how I know it's secret."],
];
// A child and a grown-up: who begins ("c" the child, "g" the other one), then in turn.
export const SMALL_AND_BIG = [
  [null, "c", "Did you have dinosaurs when you were little?", "Only small ones."],
  [null, "g", "Shouldn't you be at school?", "Shouldn't you be at work?", "Fair enough."],
  [null, "g", "What have you got in your pocket?", "Nothing. It moves by itself."],
  [null, "g", "Don't run!", "I'm not running, I'm in a hurry!"],
  [null, "c", "I drew you.", "Is that my nose?", "That's the house."],
  [null, "g", "You've grown!", "I know. I was there."],
  [null, "c", "Can you lift me up?", "I lifted you this morning.", "I've been down since then."],
  [null, "c", "Are we there yet?", "Where?", "Anywhere."],
  [null, "g", "Did you wash your hands?", "Which ones?"],
  [null, "c", "Why do you walk so slowly?", "So that you can keep up.", "I'm in front of you!"],
  [null, "c", "Is it true that {owner} talks to robots?", "And they answer, too.", "I'm going to be {owner} when I'm big."],
  [(f, a, b) => [a, b].some((p) => p?.age === "old"), "g", "When I was your age, I walked to school. Uphill.", "And home?", "Also uphill."],
  [hasSpot, "c", "Will you take me to {spot}?", "When you're bigger.", "I'm bigger than when I asked."],
];

// ---------------------------------------------------------------- called out in the street

export const CALLS = {
  jump: ["Whoa!", "Hey! Pavement!", "Easy, {owner}!", "I'm walking here!", "Slow down!", "Nice bike! Too close!"],
  cheer: ["It fits!", "Bravo!", "Another one in!", "Did you see that?", "Look at it!", "Well done, {owner}!"],
  hello: ["Hi, {owner}!", "Good to see you!", "Hello there!", "Looking good, {owner}!"],
};
export const CHILD_CALLS = { jump: ["Whee!", "Again! Again!", "You missed me!", "I'm telling!"], cheer: ["Yaaay!", "It's HUGE!", "Again!", "I helped!"], hello: ["{owner}! {owner}!", "Look what I can do!", "Is that a real motorbike?", "Hi! Hi! Hi!"] };
export const LOCAL_CALLS = {
  meadow: { jump: ["Mind the flowers!", "My good shoes!", "You'll scare the bees!"], hello: ["Morning, {owner}! Lovely day.", "Take an apple, {owner}!", "Mind the puddle!"] },
  sand: { jump: ["My carpets!", "You've got sand in my tea!", "Not even the camels do that!"], hello: ["Peace and shade, {owner}!", "Drink something, {owner}!", "Come and sit in the shade!"] },
  snow: { jump: ["Careful, ice!", "Brrr-akes, {owner}!", "Snow in my collar!"], hello: ["Button up, {owner}!", "Cold enough for you?", "Mind the ice, {owner}!"] },
  neon: { jump: ["Watch the paint!", "Red light, {owner}!", "Lag! Lag!"], hello: ["Evening, {owner}. It's always evening somewhere.", "Nice glow, {owner}!", "Yo, {owner}!"] },
  rust: { jump: ["Steam and thunder!", "Mind the pipes!", "Brakes, {owner}, brakes!"], hello: ["Good steam, {owner}!", "Sounds like a healthy engine!", "Morning! Mind the sparks!"] },
  harbor: { jump: ["Man overboard!", "Starboard, {owner}!", "Mind the nets!"], hello: ["Ahoy, {owner}!", "Fair winds, {owner}!", "Fresh fish, {owner}!"] },
  orbit: { jump: ["Whooooa!", "I'll be down in a minute!", "My helmet!"], hello: ["Loud and clear, {owner}!", "Check your air, {owner}!", "Small step, {owner}!"] },
  cave: { jump: ["You'll wake the bats!", "Mind the lamp!", "It echoes! It echoes!"], hello: ["Light to you, {owner}!", "Mind your head, {owner}!", "Good dark, {owner}!"] },
  rift: { jump: ["Careful, I'm quite recent!", "That was my other side!", "You went through my Tuesday!"], hello: ["{owner}! Exactly on time!", "Hello, hello. One's for later.", "How solid you are today, {owner}!"] },
};

// ---------------------------------------------------------------- with the owner

export const OPINIONS = {
  cheerful: "I love it. I'd have made it even bigger.",
  grumpy: "It blocks my view. The old view was worse, mind you.",
  dreamy: "At night, when nobody's there, I think it's breathing a little.",
  curious: "Which part was the hardest? No, don't tell me. Yes, tell me.",
  practical: "It stands straight and nobody rushed it. That's all I ask of anything.",
  shy: "I think it's beautiful. I haven't told anyone.",
};
export const CHILD_OPINION = ["It's the biggest thing in the world. Except the sea. And my dad.", "Can I press something? Just one something?", "I'd paint it green. With a slide."];

// What it's like to live here.
export const LIFE = {
  meadow: ["Quiet, green, and everyone knows what you had for lunch. I wouldn't swap it.", "You wake up with the birds here. You don't get a say in it.", "In spring it smells of flowers, in autumn of apples. In winter it smells of people waiting for spring."],
  sand: ["In the day you look for shade, in the evening everyone comes out. You learn to do things slowly and well.", "The robe keeps the sun off, the tea keeps you talking. That's really all there is to it.", "At night the sand's still warm and the sky's enormous. Stay for that."],
  snow: ["Cold outside, warm inside, and there's always soup. You make friends quickly when it's minus twenty.", "You dress like an onion. It takes a quarter of an hour to go out for bread.", "It's so quiet after it snows that you can hear the bakery."],
  neon: ["Bright. Loud. You sleep when you find a moment, and there's always someone awake to talk to.", "It rains light here. After a week you stop noticing, and after a year you can't sleep anywhere darker.", "Everybody's somebody else at night. I like that about it."],
  rust: ["Nothing's new and everything works. That's more than most places can say.", "It's loud, it's warm, and nobody here ever throws anything away.", "You get used to the noise. When it stops, everyone runs out to see what's wrong."],
  harbor: ["The sea decides what kind of day it'll be. We only decide on the jacket.", "Everybody leaves, and everybody comes back with a story. Some of them are even true.", "It smells of salt, tar and frying fish. I'd know it with my eyes closed."],
  orbit: ["You put the suit on before you go out, and you never, ever forget. After that it's mostly like anywhere else.", "Everything's light here, except the paperwork.", "You can see home from every window. It helps. Some days it doesn't."],
  cave: ["It's never hot, it's never cold, and nobody looks in from above. You get used to the dark, and the dark gets used to you.", "People think we're hiding. We came in once because of the rain, and nobody remembers why we'd go out again.", "You hear everything down here. Somebody drops a spoon, and three streets away they say: that was a spoon."],
  rift: ["It's very regular here. Everything happens once, and then it's polite enough to stop.", "You'll like it. The paths go where you're going, as long as you're clear about it.", "People ask if it's real. It's at least as real as Monday. We tried a Monday once."],
};
export const CHILD_LIFE = ["It's good. If you shout under the bridge, it shouts back.", "There's a wall you can walk on and nobody has fallen off. Only me.", "It's all right. We've got a dog. Well, we've got his ball.", "I know a hole in a fence. I can't tell you where. It's behind the big one."];
// On the other side somebody always asks.
export const ARE_YOU_PEOPLE = ["Mostly. From the outside it's very convincing, isn't it?", "We put it to a vote once. It was close, and then everyone floated home.", "I have a name, a hat and an opinion about soup. You tell me."];

// ---------------------------------------------------------------- the land around, and the ways out of it

export const TOWN_NAMES = { meadow: "the river town", sand: "the desert bazaar", snow: "the mountain village", neon: "the night city", rust: "the foundry town", harbor: "the port", orbit: "the moon base", cave: "the underworld", rift: "the other side" };

// How somebody tells the way, by its kind. up: it climbs from here.
export const WAY = {
  road: ({ to, where }) => `the road to ${to} starts ${where}`,
  climb: ({ to, where, up }) => `the path ${up ? "up" : "down"} to ${to} starts ${where}`,
  sea: ({ to, where }) => `the boat to ${to} leaves from the jetty ${where}`,
  rail: ({ to, where }) => `the train to ${to} leaves from the station ${where}`,
  rocket: ({ to, where, up }) => (up ? `the rocket to ${to} stands ${where}` : `the rocket home to ${to} stands ${where}`),
  cave: ({ to, where, up }) => (up ? `the way up to ${to} is through the ice, ${where}` : `the ice cave ${where} goes down to ${to}`),
  mine: ({ to, where, up }) => `the old lift ${where} goes ${up ? "up" : "down"} to ${to}`,
  portal: ({ to, where }) => `the door to ${to} stands ${where}`,
};

// What somebody adds about a place with a name, by its kind; an object when it depends on where that is.
export const SPOT_SAY = {
  graveyard: {
    any: "It's quiet there. My {grandpa} lies by the wall, and I tell {him} the news.",
    sand: "Kings, mostly. And their cats. Knock before you go in, and don't wait for an answer.",
    neon: "It's the only dark corner we've got. People go there to remember somebody, and to rest their eyes.",
    harbor: "Half of the stones have nobody under them. The sea keeps those. We bring flowers to both.",
    orbit: "The first ones up here. Nobody runs there, and here running is hard to resist.",
    rift: "It's for names nobody has used yet. Mine was there before me. Good soil.",
  },
  market: { any: "Go early for the good things and late for the good prices.", rift: "You give something away and you're given something else. Don't put down anything you like." },
  square: "Go in the evening, when everybody does. Stand in the middle and you'll meet the whole town.",
  park: { any: "There's a bench with my name on it. I wrote it there myself.", rift: "Hold on to the grass if you feel light. Everyone does. It's considered polite." },
  chapel: "The bell's a minute late. We all are, so it works out.",
  shrine: "Leave a coin, or a thought. They take both.",
  castle: "Nobody has lived there for ages. Somebody still sweeps the steps.",
  ruins: "Nobody has lived there for ages. Somebody still sweeps the steps.",
  stones: "Nobody knows who put them there, or how. We've stopped asking the stones.",
  woods: { any: "Go quietly, and something will look back at you.", cave: "Every step puffs. Close your mouth, and don't sit on anything that sighs." },
  farm: { any: "Mind the gate, and shut it behind you.", meadow: "Mind the gate, and don't argue with the geese.", sand: "Eat a date in the shade there and you'll forget what you came for.", orbit: "It's the only place that smells of anything. I go there to breathe through my nose." },
  hamlet: { any: "Four houses and six opinions. Lovely people.", neon: "They say it's cheap there. They also say to look up when you walk.", orbit: "Four domes and six opinions. Bring them a tomato.", rift: "Lovely people. Some of them live there twice." },
  orchard: "One apple is tasting. Two is stealing. I've had one, several times.",
  mill: "It turns even when there's nothing to grind. Habit, I think.",
  lighthouse: "Climb up if they let you. If they don't, look hungry.",
  port: "Smell first, then look. It's better in that order.",
  dock: "They've got a whole ship in there with nothing under it. I can't look at it without holding on to something.",
  island: "You need a boat for that one. And a reason, and a sandwich.",
  pass: "Take something warm. And go slowly, the mountain isn't leaving.",
  wreck: "She's been there since before I was born. They say she's only resting.",
  pyramids: "It's bigger when you're standing next to it, and hotter. They built it in the wrong season, I think.",
  idol: "He's been looking over our heads for three thousand years. We've stopped waving.",
  oasis: "Water, shade, and somebody's uncle asleep. You can't miss it.",
  camp: "They'll give you tea. Then they'll give you a story. Then it's morning.",
  bones: { any: "Whatever it was, it was big, and it didn't bring enough water.", rift: "It isn't dead. It's just very between." },
  monastery: "They don't talk much up there. Best conversation I've ever had.",
  lake: { any: "Look for your face in it. Mine was better in the lake.", cave: "It's so still that people have tried to walk on it. Once each." },
  ski: "Down is easy. It's the stopping.",
  observatory: "They let you look through the big one, if you wipe your feet.",
  cabin: "The door's never locked. Leave some wood for the next one.",
  waterfall: "It stopped in the middle of falling. You feel a bit rude walking past.",
  cave: { snow: "It goes down further than you'd think. There are people at the bottom, and they've got soup.", cave: "That's where the cold comes in. Beyond it there's a lot of ice, and then something they call a sky." },
  mine: { rust: "Nobody digs there now. But the lift still works, and somebody oils it. Nobody knows who.", cave: "You can hear the picks from here. When you can't, that's when we get up and look." },
  arcade: "One game, I said. That was on Tuesday.",
  holo: "She waves at everybody. I still wave back.",
  ferris: "From the top you can see your own window. I'd left the light on.",
  fair: "From the top you can see your own window. I'd left the light on.",
  stadium: "I don't follow the game. I go for the shouting.",
  worksite: "Bring a brick with you, they're always one short.",
  servers: "It's where the city does its thinking. Take a jacket.",
  serverfarm: "It's where the city does its thinking. Take a jacket.",
  flats: "Forty floors, one lift, and everybody knows who took the last noodles.",
  station: { any: "The clock's right twice a day and the train's right once.", neon: "Go there even if you're not going anywhere. The board clicks, and you feel you could." },
  spaceport: { neon: "Stand behind the yellow line. I used to have eyebrows.", orbit: "Everybody goes there on rocket day. We say it's for the post." },
  furnace: "You'll feel it before you turn the corner. Don't wear your good eyebrows.",
  gantry: "Look up. Always look up there.",
  scrap: "Everything I own is from there. So is most of my house.",
  quarry: "Shout something into it. It takes its time, but it answers.",
  trains: "They haven't moved for forty years, and they're still on time.",
  slag: "Children slide down them on trays. So do I, on Sundays.",
  digger: "It dug its own hole and couldn't get out. We've all had days like that.",
  containers: "I got lost in there once. I found three other people.",
  tanks: "Don't knock on them. It goes on for an hour.",
  greenhouse: "It's the only place that smells of anything. I go there to breathe through my nose.",
  solar: "They turn with the sun, all of them at once. Very slowly. I've brought a chair before now.",
  crash: "Everyone walked away from it. Bounced, really.",
  dish: "It listens. So far it's mostly heard us.",
  landing: "The footprints are still there. Please, please walk around them.",
  drill: "They're down eleven kilometres. What are they looking for? Kilometre twelve, I think.",
  bigcrystal: "Hum to it. It hums back, only better.",
  crystals: { any: "Hum to it. It hums back, only better.", rift: "It sings before you touch it. It knows you're going to." },
  giantshroom: "Don't pick the big ones. The big ones pick you.",
  temple: "It was here before we were. The candles too. We only light them again.",
  eye: "It's looking at you now. Don't worry, it's only interested.",
  stairs: "Go to the end. There's nothing there, and it's beautifully made.",
  mirror: "One of them is right. We don't say which, it upsets the others.",
  mirrors: "One of them is right. We don't say which, it upsets the others.",
  arch: "You go through, and you're on the other side. Of the arch. We're very proud of it.",
  gate: "You go through, and you're on the other side. Of the gate. We're very proud of it.",
  clock: "It's always late, so it knows what happened. Ask it nicely.",
  clockface: "It's always late, so it knows what happened. Ask it nicely.",
};
export const SPOT_SAY_ELSE = ["You should see it before you go.", "I go there when I need to think. Or when I need not to.", "It's worth the walk.", "Take somebody with you. It's nicer with two."];

// What they say about the door that's on no map. Every line helps a little: it's on the snowy mountain, high up north.
export const RUMOURS = {
  meadow: ["There's a door up on the mountain, high above the snow village, where the path gives up. My {grandpa} went to look for it and came back with sunburn. In January.", "If you climb to the snow, don't stop at the houses. Go on up, north, till there's nobody left to ask. That's where the door is, they say."],
  sand: ["A caravan told me about a door on the snowy mountain, far from here. It opens onto no country they'd ever sold a carpet in.", "They say the north side of the snowy mountain glows at night. Snow doesn't glow. I've asked people who've met it."],
  neon: ["They say the best sign in the world isn't here. It's a door that glows by itself, up in the snow, north of the mountain village.", "A pilot told me there are two doors. One's in the snow, high up, and one's a black stone on the moon. Same hum, {he} said."],
  rust: ["The miners say the mountain hums at the top, over the snow village. An engine hums. A mountain has something to hide.", "My {grandpa} built a machine that finds doors. It pointed at the snowy mountain, right at the top, and then it asked to be switched off."],
  harbor: ["A sailor swore there's a door on the snowy mountain with stars behind it. {He}'d had a drink, but {he} wasn't smiling.", "You can't sail there. That's all I know about it. It's up in the snow, past the last house, and my cousin's hat came back without him."],
  cave: ["Bats fly everywhere, only not to the top of the mountain, above the snow. There's a door up there. Ask a bat.", "When it's quiet you can hear it through the rock: something humming, high above the ice. North of the village up there, I'd say."],
};
export const RUMOUR_HERE = {
  snow: ["There's a door on this mountain. {Doorwhere}{past}, where nobody has cleared the snow. Go when it's quiet, and follow the humming.", "My {grandpa} saw it: two stones, and a light between them. {Doorwhere}{past}. {He} was never late again, and never on time either."],
  orbit: ["There's a black stone {doorwhere}{past}. The dust doesn't lie on it. I put my hand on it once, and I was somewhere else for a minute.", "Something hums {doorwhere}{past}. Yes, I know there's no air. That's what bothers me about it."],
  rift: ["There are two ways out. One smells of snow, that one's in the west. The one in the east smells of nothing at all, very strongly.", "People come in from the snow and people come in from the moon, and each lot thinks there's only one door. We don't like to spoil it."],
};

// The place in one plain sentence, for a small model.
export const WHERE = {
  meadow: "The town lies among green meadows, with a mill, bees and orchards.",
  sand: "The town lies in a hot desert, among dunes. People wear long robes and look for shade.",
  snow: "The town lies in deep snow, and it's freezing. People wear thick coats, fur hats and mittens.",
  neon: "It's a city of neon signs, and it's busiest at night. People wear jackets with strips of light.",
  rust: "It's an old town of steam, pipes and rusty metal. People wear overalls, goggles and flat caps.",
  harbor: "The town is a harbour by the sea, with boats, gulls and a lighthouse. People wear oilskins and striped jerseys.",
  orbit: "The town is a base on the moon, and the Earth is in the sky. Outside everyone wears a spacesuit with a glass helmet.",
  cave: "The town lies in caves under the mountain, in the light of lamps, glowing mushrooms and crystals. Some people here have never seen the sky.",
  rift: "It's another dimension: pale paths over a void full of stars, and hardly any gravity. People float a little, and are friendly and very exact about nonsense.",
};

// ---------------------------------------------------------------- the hour

// What doesn't fit at every hour, by a word in it: [what's in the line, from, to].
export const ONLY_AT = [
  [/^(Good m|M)orning[,!]/, 5, 11], [/^Good day|What a day|Lovely day|early to be lazy/, 6, 17], [/\bshade\b|^Warm today/, 7, 18.5], [/three in the morning/, 23, 5], [/coming tonight/, 8, 20], [/be at school/, 8, 14], [/this evening\./, 17, 24],
];

// Said between those hours only: [{ h: [from, to], day: from which day on }, line, answer, …]. {clock}: what time it is.
export const TALK_BY_HOUR = [
  [{ h: [5, 10] }, "Good morning, {b}.", "Is it?", "Give it ten minutes and a coffee."],
  [{ h: [5, 9] }, "You're up early.", "I'm not up. I'm only standing."],
  [{ h: [5, 10] }, "Did you sleep well?", "Like a stone. Cold, and in the wrong place."],
  [{ h: [11.5, 14] }, "What's for lunch?", "What was for dinner, only colder."],
  [{ h: [11.5, 13.5] }, "Are you going home to eat?", "I'm going home to sit. Eating comes with it."],
  [{ h: [17, 21] }, "Is the day over already?", "It was here a minute ago."],
  [{ h: [17, 21.5] }, "Going home?", "Yes. By way of everybody I know."],
  [{ h: [17, 20.5] }, "The lamps are on.", "Then I'm late.", "The lamps are early. Tell them that at home."],
  [{ h: [18, 22] }, "One more, and then I'm going home.", "One more what?", "I haven't decided."],
  [{ h: [22, 4.5] }, "Can't you sleep?", "I could. I just don't want to miss anything."],
  [{ h: [22, 4.5] }, "It's {clock}.", "Don't say it out loud, {a}. My legs can hear you."],
  [{ h: [22, 4] }, "It's so quiet.", "It was, {a}."],
  [{ h: [23, 4.5] }, "What are you doing out here at this hour?", "The same as you.", "Then one of us should be ashamed."],
  [{ h: [22, 4.5] }, "I saw a light in your kitchen.", "That was me, looking for the cheese.", "At {clock}?", "That's when it's least careful."],
  [{ h: [6, 22], day: 3 }, "What day is it?", "Day {day}.", "That's what I was afraid of."],
  [{ h: [6, 22], day: 3 }, "Day {day} already?", "I know. I've only just got used to day 1."],
  [{ h: [16, 23], day: 5 }, "Day {day}, and the roof still leaks.", "Which roof?", "Show me one that doesn't."],
];
export const LOCAL_BY_HOUR = {
  meadow: [
    [{ h: [21, 2.5] }, "There are fireflies over the meadow.", "How many?", "One. And then all the others."],
    [{ h: [21, 5] }, "The owl's looking at me.", "It's looking at your hat, {a}. It has been for a week."],
    [{ h: [18.5, 24] }, "The pub's open.", "It was open yesterday.", "And I'm so glad it's a habit."],
    [{ h: [4, 7] }, "I can smell bread.", "That's four o'clock. It smells the same every day."],
  ],
  sand: [
    [{ h: [12.5, 16] }, "Why are you out in this heat?", "I forgot my hat.", "And?", "And then I forgot why I'd come out."],
    [{ h: [18, 22] }, "At last. Air.", "The bazaar's only waking up, {a}."],
    [{ h: [18.5, 23] }, "Buy something before eleven.", "Why before eleven?", "Later I start giving things away. It's embarrassing."],
    [{ h: [21, 5] }, "That's a lot of stars.", "The same as yesterday.", "Did you count them?", "Did you?"],
  ],
  snow: [
    [{ h: [17, 5] }, "The sky's gone green again.", "It does that when nobody's looking.", "We're looking.", "Then it's showing off."],
    [{ h: [16, 19] }, "Dark already?", "It's winter, {a}. This is practically midnight."],
    [{ h: [17, 20] }, "Who's that on the slope with a torch?", "The ski teacher, looking for the last pupil."],
    [{ h: [20, 6] }, "Did you hear that howling?", "Far away.", "Far away, it was my neighbour saying that."],
  ],
  neon: [
    [{ h: [19, 4] }, "Where's everybody going?", "Out.", "And where's out?", "Follow the bass."],
    [{ h: [3, 7] }, "Is it late or is it early?", "Yes."],
    [{ h: [7, 9] }, "Why's everybody running?", "It's nearly eight.", "What happens at eight?", "Nobody knows. They've never been on time."],
    [{ h: [9, 16] }, "It's so pale without the signs.", "Don't look, {a}. The city isn't dressed yet."],
  ],
  rust: [
    [{ h: [5.3, 6.8] }, "That was the siren.", "On or off?", "I'm coming off.", "Then I'm going on. Leave the kettle warm."],
    [{ h: [13.3, 14.8] }, "Two o'clock. Move over, day shift.", "Gladly, {a}. The furnace is in a mood."],
    [{ h: [21.3, 22.8] }, "Going in now?", "Till six.", "Then good morning, {b}. For later."],
    [{ h: [22, 5] }, "The night shift has the better furnace.", "It's the same furnace.", "At night it tries harder."],
  ],
  harbor: [
    [{ h: [3.5, 6.5] }, "Out at four again?", "The fish don't own a clock.", "Then why four?", "I do."],
    [{ h: [20.5, 4] }, "The water's glowing.", "It does that when you stir it.", "I only threw one stone."],
    [{ h: [21, 5] }, "The light's turning slowly tonight.", "It's as fast as ever, {a}. You're just awake for once."],
    [{ h: [19, 2] }, "And then the wave was as high as the church.", "Last week it was as high as the pub.", "It was a long week, {b}."],
  ],
  orbit: [
    [{ h: [19.5, 5] }, "Where's the sun?", "Behind the Earth. It'll be back.", "Did it say when?"],
    [{ h: [19.5, 5] }, "Switch your lamp off, {b}.", "Why?", "Now look up."],
    [{ h: [5.5, 9] }, "There's the sun.", "Every morning you sound surprised, {a}.", "Every morning it's a long way off."],
  ],
  cave: [
    [{ h: [20, 22] }, "That was the bell.", "Good. I was tired and I didn't know why."],
    [{ h: [5.5, 8] }, "Two rings. It's morning.", "Who decided that?", "The one with the rope."],
    [{ h: [20.5, 5.5] }, "The mushrooms are brighter tonight.", "They're the same, {a}. It's us who've gone dark."],
  ],
  rift: [
    [{ h: [16, 19.5] }, "Is your shadow going out tonight?", "It asked so nicely."],
    [{ h: [19, 5] }, "The floor's full of stars.", "Walk around them. They've only just been put down."],
    [{ h: [5, 9] }, "My shadow came home at five.", "How do you know?", "It's still a bit out of breath."],
  ],
};

// How they greet, by the part of the day; "day" has nothing of its own. In the street, and when the owner speaks to them.
export const CALLS_BY_HOUR = {
  morning: ["Good morning, {owner}!", "Morning, {owner}!", "Up already, {owner}?"],
  evening: ["Good evening, {owner}!", "Evening, {owner}!", "Home soon, {owner}?"],
  night: ["Still up, {owner}?", "Good night, {owner}!", "Mind your step, it's dark!", "At this hour, {owner}?"],
  city: ["Good evening, {owner}!", "The night's young, {owner}!", "You're early, {owner}!"], // the night city, at night
};
export const HELLO_BY_HOUR = {
  morning: ["Good morning, {owner}! Day {day}, and it's already going well.", "Morning, {owner}. The coffee and I are nearly ready.", "Good morning. Are you up early, or haven't you been to bed?", "Good morning, {owner}. Is it day {day} already?"],
  evening: ["Good evening, {owner}. That was a day, wasn't it?", "Evening, {owner}. I'm nearly home. I've been nearly home for an hour.", "Good evening! That's day {day} done, then. Nearly."],
  night: ["Good evening, {owner}. Or good morning. It's {clock}.", "You too, {owner}? At {clock}?", "Oh! You gave me a fright, {owner}. Nobody's out at {clock}.", "Can't you sleep either, {owner}?"],
  city: ["It's {clock}, {owner}! It's only just getting started.", "Good evening, {owner}. Have you eaten? Nobody here eats before midnight.", "{owner}! Out so early? It's only {clock}."],
  child: ["I'm allowed out till the lamps go on. They're on. Don't say anything."], // a child, in the evening
};
export const GOOD_NIGHT = ["Good night, {owner}.", "Good night. Mind the step in the dark.", "Sleep well, {owner}. One of us should."];

// Somebody opens the door: asleep at night, at siesta or after the night shift, or just at home, or at work in there.
export const AT_THE_DOOR = {
  night: { hello: ["It's {clock}, {owner}. I was asleep. I hope something's on fire.", "Mm? {owner}? It's {clock}. Come in. No, don't. Come back tomorrow.", "Do you know what time it is, {owner}? {clock}. I looked, so you don't have to.", "I was dreaming about a door. And here I am, at a door."], bye: ["Good night, {owner}. Again.", "Good night. Next time, knock more quietly."] },
  siesta: { hello: ["It's {clock}, {owner}. Nobody's awake at {clock}. Not even me, till just now.", "Shh. The whole street's asleep. Come back when the stones are cooler."], bye: ["Till four, then.", "Go and lie down, {owner}. Everyone does."] },
  shift: { hello: ["I came off the night shift at six, {owner}. For me this is the middle of the night.", "Is it ten at night already? No? Then good night."], bye: ["Good night. Yes, I know what time it is.", "Tell the sun to keep it down."] },
  home: { hello: ["{owner}! I was just putting the soup on.", "Yes? Oh, {owner}. Mind the shoes, everyone leaves them there.", "You've caught me with my feet up, {owner}."], bye: ["Come by again! I'm usually here.", "Mind the step on your way."] },
  office: { hello: ["We're working in here, {owner}. Well, they are. I came to open the door.", "Have you got an appointment, {owner}? No? Good, neither have I."], bye: ["Back to it, then.", "Bye, {owner}. If anyone asks, I was very busy."] },
  child: { hello: ["I'm not allowed to open the door. I've opened it. Who is it?"], bye: ["Bye! I never opened it."] },
};
// Somebody who walks in their sleep, whatever they are asked.
export const ASLEEP = ["Zzz… two rolls, please… zzz.", "Mm… tell the cows… I'm coming…", "Zzz… no, you're asleep…", "…left at the big fish… and then up… zzz."];
// The shadows that are out at night on the other side. {me}: whose they are.
export const SHADOWS = {
  hello: ["Shh. I'm {me}'s shadow. {me} is asleep and doesn't know.", "You're talking to me? By day you walk on me.", "I copy all day. At night I try something of my own."],
  about: "By day I do what {me} does, only flatter. At night I'm learning to whistle.",
  bye: ["Don't tell {me}.", "I have to be flat again by five."],
  talk: [["Is yours asleep?", "Like a stone.", "Good. I'm borrowing the feet tonight."], ["It's nice to stand up straight.", "I was a wall all afternoon, {a}.", "I was stairs."], ["Whose are you?", "{b}'s. After seven, {b} is mine."], ["Did you wave this morning?", "I had to.", "It looked as if you meant it."]],
};
// What a night is like here, for whoever asks.
export const NIGHT_HERE = {
  meadow: "The pub stays open, and somebody goes round with a lantern. Go down to the water, the frogs are at their best.",
  sand: "Nothing, till the sun's down. Then everything. The bazaar's open till eleven, and after that there are the fires out by the caravans.",
  snow: "The sky goes green and everyone says it was better last year. And they ski down with torches.",
  neon: "At night? That's when things happen at all. Come at ten, and leave when your feet give up.",
  rust: "The same as by day, only you can see the sparks. The shifts change at six, at two and at ten. Don't stand in the gate then.",
  harbor: "The lighthouse turns, the sailors tell stories, and at four the boats go out. Nobody gets a whole night here.",
  orbit: "The sun goes behind the Earth and we turn the lamps down. Then you see how many stars there really are.",
  cave: "They ring the bell and the lamps go down. It's night because we said so. Then the crystals come up.",
  rift: "We go in and our shadows come out. It's only fair. Be polite to them, they've heard everything.",
};
