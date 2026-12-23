# Notes: the music

Working note (2026-12-23). Not shipped. The effects, voices and the air of each environment are made in code (`sound-recipes.js`). The songs come from Suno, made by the owner with the prompts below.

## The idea

The game is quiet work with friends nearby, so the music stays behind it: warm 16-bit melodies played together with real instruments. Each environment has its own instruments and its own scale; the title song's small five-note tune is the thread between them. The meadow, where most people start, has a light Balkan touch (frula, tamburica).

What plays, and when:

| Moment | Songs | When |
|---|---|---|
| `title` | the main theme | on the title screen |
| `<environment>-calm` | slow, a lot of space | you walk around and nobody is building |
| `<environment>-work` | the same place, busier, with a beat | the crew is building, checking or mending |
| `neon-city` | busier, more cyberpunk | in the middle of the night city, whether the crew works or not |
| `journey` | on the way, a wide view | a long crossing: the ferry, the train, the rocket |
| `finale` | the main theme, big | once, when the last piece of the whole build is in place |

- Between songs only the city is heard: 10 to 26 seconds, or 45 to 100 when the same song would come again. That silence is on purpose: it's what keeps music from getting tiring over hours.
- The change from calm to work waits 12 seconds, so the music doesn't jump at every task, then fades over 4.
- The same song never plays twice in a row while there's another one. With one song for a moment it repeats, with a pause. Without a work song the calm one plays.
- A place without a song of its own borrows one: the underworld from the winter village or the foundry, the other side from the moon base. Without `neon-city` the night city's own songs play in its middle too; without `journey` the song that's playing goes on.
- While somebody talks to you, the music and the city get quieter.
- Songs don't need to loop perfectly: each one ends or fades, and the next begins.

## Where it stands (2026-12-23)

All 16 prompts were run in Suno (v6.1, on a paid plan), two songs from each. Downloaded one of each: title, finale, and a calm and a work song for every environment, 16 in all. They're in the owner's `~/.loxper/music/`, with their Suno links in `songs.md` next to them. They were picked by length, not by ear: the owner still has to listen. The other version of each is in Suno; a second calm song per environment is the best next thing to add.

Measured: -14 to -16 LUFS, a loudness range of 2 to 9, no clipping.

**For the underworld, the other side, the night city and the crossings** (Batch 3 below): all four prompts were run, two songs each. The plan's last two downloads went to `cave-calm` and `rift-calm`; the plan renews on 2027-01-09. Both are in the music folder as `cave-calm-1.mp3` and `rift-calm-1.mp3` (made from Suno's M4A, which holds Opus that not every browser plays; the M4As are in `originals/`). `neon-city` ([1](https://suno.com/song/8b3946e8-61b9-4080-ab73-f7fc16c9d6e7), [2](https://suno.com/song/01e53e19-5d35-44b2-9d65-396565a04755)) and `journey` ([1](https://suno.com/song/66e836ef-8025-4267-9106-8a3b3d4e619e), [2](https://suno.com/song/978ea5c3-956b-41df-a819-d477ce74bce8)) wait for January. Until a place has its own song, the page plays without one.

## What to make

16 prompts. Suno makes two songs from each: for the calm ones **keep both** (two songs for the same place), for the others keep the better one.

1. **First: title, finale and the seven calm ones.** That's 16 songs to download, which fits one month of Pro (20 downloads).
2. **Then: the seven work ones.** 7 more.
3. More of any kind later: run a prompt again and save the songs with the next number. Every new one makes the game less repetitive.

Make the title song first and pick the one whose melody you remember an hour later. If your Suno can use a song as a reference or an influence, use the title song for all the others: that's what makes sixteen songs sound like one game.

**In Suno, for every song:** Custom mode, **Instrumental** on, newest model, length 3:30 to 4:00 (finale 1:30 to 2:00), and this in **Exclude**:

```
vocals, singing, choir, humming, spoken word, rap, EDM drop, dubstep, heavy distortion, loud drums, sudden loud hits, nature sound effects, crowd noise, vinyl crackle
```

**Keep a song when** you could work next to it for an hour, nothing in it makes you look up, and the start and the end are soft. **Throw it away when** there's a voice, a big drop, or a high lead that never stops: the game's own sounds live up there.

Suno follows the tempo and the key only roughly. That's fine.

## Where the songs go

One folder on the computer, for all projects:

```sh
mkdir -p ~/.loxper/music
```

Save each file under exactly the name given with its prompt (`.mp3`, `.m4a`, `.ogg` or `.opus`), then reload the game. **Menu → Screen and sound** says how many songs it found. A file with another name is left alone. Another folder: start the server with `LOXPER_MUSIC=<folder>`.

## Batch 1

### Title → `title-1.mp3`

```
Main theme of a cozy 16-bit adventure game, instrumental. A small, lonely five-note tune on a music box, then the crew joins one by one: warm square-wave lead, triangle-wave bass, real strings, soft French horn, glockenspiel, light brushed snare. Grows from quiet and curious to proud and hopeful, never bombastic. One catchy, singable melody that returns three times, each time with more instruments. 96 BPM, C major. Feels like a small world waking up at dawn, with friends waiting. Nostalgic, handmade, clean mix, gentle dynamics, soft start, natural quiet ending.
```

### Finale → `finale-1.mp3` (1:30 to 2:00)

```
Victory theme at the end of a cozy 16-bit adventure game, instrumental. Opens at once with a bright brass and chiptune fanfare, then the main theme's five-note tune played big: square-wave lead, full strings, French horns, glockenspiel, timpani, happy marching snare. Joyful, proud, a little moved, like friends looking up at the huge thing they built together. A short tender middle on music box and solo violin, then the whole band once more. 120 BPM, C major. Warm and celebratory, clean mix, a clear final chord that rings out.
```

### Meadow, calm → `meadow-calm-1.mp3`, `meadow-calm-2.mp3`

```
Peaceful village theme for a cozy 16-bit game, instrumental. Wooden shepherd's flute (Balkan frula) carries a simple, warm melody over gently plucked tamburica and nylon guitar, soft accordion chords, a round triangle-wave bass and a quiet square-wave countermelody. Morning sun on cobblestones, nobody in a hurry. Folk warmth with a light Balkan colour, never a dance. 80 BPM, G major. Sparse, lots of air between phrases, no drums, only an occasional soft shaker. Relaxed, kind, nostalgic background music, gentle dynamics, soft start and quiet ending.
```

### Desert town, calm → `sand-calm-1.mp3`, `sand-calm-2.mp3`

```
Desert town at golden hour, theme for a cozy 16-bit game, instrumental. Solo oud with slow, thoughtful phrases, a breathy ney flute answering from far away, warm analog pad like heat over the sand, soft triangle-wave bass, a few chiptune bell notes glinting like glass. Very light frame drum with fingertips, now and then. 72 BPM, D minor with a Middle Eastern hijaz colour. Spacious, dry, calm, a little mysterious but safe. Long pauses, slow melody, unobtrusive background music, gentle dynamics, soft start and quiet ending.
```

### Winter village, calm → `snow-calm-1.mp3`, `snow-calm-2.mp3`

```
Winter village at dusk, theme for a cozy 16-bit game, instrumental. Felt piano and celesta play a slow, tender melody, music box notes fall like snowflakes, a hushed string quartet holds long chords, soft triangle-wave bass, a faint chiptune shimmer. Warm windows seen from a cold street. 68 BPM, E flat major. Intimate, quiet, a little wistful but comforting, not a Christmas song. No drums, no sleigh bells. A lot of silence between phrases, unobtrusive background music, gentle dynamics, soft start and quiet ending.
```

### Neon city, calm → `neon-calm-1.mp3`, `neon-calm-2.mp3`

```
Night city after the rain, theme for a cozy 16-bit game, instrumental. Slow, dreamy synthwave mixed with lo-fi: warm analog pads, mellow FM electric piano, round fretless bass, a soft square-wave melody drifting between tall buildings, an old drum machine played very quietly. Reflections of pink and teal signs on wet asphalt. 78 BPM, A minor with hopeful major turns. Late, calm, a little lonely in a good way, never dark or aggressive. Roomy mix, slow melody, unobtrusive background music, gentle dynamics, soft start and quiet ending.
```

### Rust works, calm → `rust-calm-1.mp3`, `rust-calm-2.mp3`

```
Old ironworks after the shift, theme for a cozy 16-bit game, instrumental. Upright bass walks slowly, muted trumpet and low clarinet share a gruff but kind melody, a slightly out-of-tune upright piano, soft vibraphone like cooling metal, a quiet chiptune pulse underneath. Distant, gentle metallic percussion, brushed and swung. 76 BPM, C minor. Smoky, warm, patient, like an old mechanic putting his tools away. Blues and jazz colour, never gloomy or industrial noise. Unobtrusive background music, gentle dynamics, soft start and quiet ending.
```

### Harbor, calm → `harbor-calm-1.mp3`, `harbor-calm-2.mp3`

```
Small harbor on a quiet morning, theme for a cozy 16-bit game, instrumental. A slow waltz: concertina and clarinet share a swaying melody over nylon guitar and soft upright bass, mandolin adds a few notes, a light square-wave line follows like a boat's wake. Rocks gently like moored boats. 3/4 time, 84 BPM, F major. Salty, sunny, a bit nostalgic, Mediterranean and Adriatic colour. No drums, only a soft shaker like small waves. Unobtrusive background music, lots of space, gentle dynamics, soft start and quiet ending.
```

### Moon base, calm → `orbit-calm-1.mp3`, `orbit-calm-2.mp3`

```
Moon base while the Earth rises, theme for a cozy 16-bit game, instrumental. Very slow, weightless ambient: glassy pads, deep soft sine bass, a gentle theremin-like lead with long notes, sparse chiptune blips answering each other from far apart, a few warm electric piano chords. Silence, wonder, safety inside a small lit dome. 60 BPM, D major with a dreamy Lydian colour. No drums. Enormous space, slow changes, never cold, scary or dissonant. Unobtrusive background music, gentle dynamics, soft start and quiet ending.
```

## Batch 2

### Meadow, work → `meadow-work-1.mp3`

```
Busy village workshop theme for a cozy 16-bit game, instrumental. Tamburica and nylon guitar play a bouncing rhythm, Balkan frula flute carries a cheerful tune, accordion answers, square-wave lead doubles the melody, triangle-wave bass walks. Light hand percussion: tapan with soft mallets, claps, wood blocks like small hammers. The steady pulse of a village kolo played softly, everyone helping. 108 BPM, G major. Bright, friendly, focused, moving forward without hurry. Good music to work to, even dynamics, no big climax, soft start and natural ending.
```

### Desert town, work → `sand-work-1.mp3`

```
Desert caravan at work, theme for a cozy 16-bit game, instrumental. Oud plays a steady, winding riff, darbuka and frame drum keep a light rolling groove, finger cymbals sparkle, ney flute and a square-wave lead trade short phrases, warm triangle-wave bass. Patient, determined, sun high above the market. 100 BPM, D minor with a Middle Eastern hijaz colour. Hypnotic but friendly, moving forward, never tense or epic. Good music to work to, even dynamics, no big climax, soft start and natural ending.
```

### Winter village, work → `snow-work-1.mp3`

```
Winter village keeping warm by working, theme for a cozy 16-bit game, instrumental. Pizzicato strings and celesta play a light, tiptoeing rhythm, glockenspiel and a square-wave lead share a playful melody, felt piano, bassoon with a bit of humour, brushed snare like steps in snow, triangle-wave bass. Quick small steps, red cheeks, steam from the chimneys. 104 BPM, E flat major. Cheerful, neat, focused, not a Christmas song. Good music to work to, even dynamics, no big climax, soft start and natural ending.
```

### Neon city, work → `neon-work-1.mp3`

```
Night shift in a neon city, theme for a cozy 16-bit game, instrumental. Soft synthwave groove: a sequenced analog bass line, chiptune arpeggios running like traffic lights, mellow FM electric piano chords, a clear square-wave melody, a tight but quiet drum machine with soft kick and closed hi-hat. Focused, cool, optimistic, in the flow at two in the morning. 104 BPM, A minor with hopeful major turns. Smooth and steady, never aggressive, no drop. Good music to work to, even dynamics, no big climax, soft start and natural ending.
```

### Rust works, work → `rust-work-1.mp3`

```
Ironworks in full swing, theme for a cozy 16-bit game, instrumental. A swinging work groove: upright bass, stomps and soft anvil hits on the beat, brushed drums, honky-tonk piano, muted trumpet and baritone sax trading short, cheeky lines, a square-wave lead on top. Sparks, rolled-up sleeves, old friends who know the job. 100 BPM, C minor. Bluesy, sturdy, good-humoured, rhythm made of machines but warm, never harsh or industrial noise. Good music to work to, even dynamics, no big climax, soft start and natural ending.
```

### Harbor, work → `harbor-work-1.mp3`

```
Loading the boats, theme for a cozy 16-bit game, instrumental. A light sea shanty without words: concertina and fiddle play a rolling tune, mandolin and nylon guitar strum, clarinet and a square-wave lead answer, upright bass, foot stomps and a soft bodhran. Ropes, crates, everyone pulling together. 6/8 time, 108 BPM, F major. Sunny, hearty, Adriatic colour, moving forward without hurry. Good music to work to, even dynamics, no big climax, soft start and natural ending.
```

### Moon base, work → `orbit-work-1.mp3`

```
Building a base on the moon, theme for a cozy 16-bit game, instrumental. A soft, steady pulse of chiptune arpeggios and muted synth bass, glassy pads, warm electric piano, a gentle theremin-like melody, quiet electronic percussion made of clicks and soft thumps. Curious, precise, optimistic, slow machines moving in low gravity. 92 BPM, D major with a dreamy Lydian colour. Retro-futuristic wonder, never cold or tense. Good music to work to, even dynamics, no big climax, soft start and natural ending.
```

## Batch 3: the connected world (2026-12-23)

Four prompts, in this order. For the calm ones keep both songs when both are good. The Exclude text stays the same; for the night city's middle leave out `loud drums` there, it needs some.

### The underworld, calm → `cave-calm-1.mp3`, `cave-calm-2.mp3`

```
Hidden village deep under a mountain, theme for a cozy 16-bit game, instrumental. Kalimba and soft marimba play a slow, round melody that seems to come from the next cavern, low cello and bass clarinet hold warm long notes, a glassy celesta answers like a drop falling into a still lake, soft triangle-wave bass, a faint chiptune glimmer like crystals. Lamplight on stone walls, neighbours who whisper out of habit. 66 BPM, F minor leaning to A flat major. Deep natural echo, very sparse, sheltered and warm, a little mysterious, never scary or gloomy. No drums, only now and then a soft wooden knock. Unobtrusive background music, gentle dynamics, soft start and quiet ending.
```

### The other side, calm → `rift-calm-1.mp3`, `rift-calm-2.mp3`

```
A kind dimension where nothing is quite solid, theme for a cozy 16-bit game, instrumental. Slow music box and glass harmonica play a gentle five-note tune that never lands on the last note you expect, reversed piano swells lead into every phrase, shimmering detuned pads drift slowly up and down, a soft bowed vibraphone, deep sine bass, tiny chiptune sparkles far away. Pale paths over an ocean of stars, gravity is only a suggestion. 58 BPM, E Lydian, chords that float and don't resolve. Dreamlike, curious, tender, strange in a friendly way, never dark, dissonant or scary. No drums. Unobtrusive background music, slow changes, gentle dynamics, soft start and an ending that simply drifts off.
```

### The middle of the night city → `neon-city-1.mp3`, `neon-city-2.mp3`

```
Downtown at midnight in a cyberpunk city, theme for a cozy 16-bit game, instrumental. A driving but smooth synthwave and electro-funk groove: rolling analog bass, crisp drum machine with a round kick and dry claps, chiptune arpeggios racing like traffic between towers, short FM synth stabs like flashing signs, a cool square-wave melody with a little vocoder-like lead synth answering it. Crowds, steam from noodle stalls, flying cars overhead, everybody is out tonight. 112 BPM, A minor with hopeful major turns. Lively, stylish, confident, more energy than the rest of the game but still friendly, never aggressive or dark, no drop. Steady energy you can play to for an hour, even dynamics, soft start and natural ending.
```

### A long crossing → `journey-1.mp3`, `journey-2.mp3`

```
Travelling theme of a cozy 16-bit adventure game, instrumental. The main theme's small five-note tune sets off: nylon guitar and mandolin roll steadily forward like wheels or waves, warm strings open a wide horizon, a hopeful square-wave lead carries the melody, French horn answers from far away, soft triangle-wave bass, glockenspiel like sun on the water, light brushed drums that keep moving. Leaving something you love, looking forward to what comes next. It fits a ship at sea, a night train and a rocket leaving the Earth. 100 BPM, C major. Wide, adventurous, a little wistful, never bombastic or epic-trailer. Starts moving within a few seconds, even dynamics, one gentle lift in the middle, natural quiet ending.
```

**In Suno:** the calm ones 3:30 to 4:00, the city 3:00 to 4:00, the crossing 2:00 to 3:00 (a crossing takes a minute or two; it fades when you arrive). For the crossing use the title song as the reference if you can.

Later, if there are downloads left: `cave-work-1.mp3` (the cave prompt at 96 BPM with a soft pickaxe rhythm, wood blocks and pizzicato cello) and `rift-work-1.mp3` (the other side at 88 BPM with a pulse of plucked glass). Until then the calm one plays while the crew works.

## Rights and limits (looked up 2026-12-23; check again before shipping songs)

- Only songs **downloaded while on a paid plan** come with commercial rights. Free-plan songs don't, also not after paying later.
- Downloads: Pro 20 a month, Premier 60 a month. Making songs uses credits, only downloading counts here: choose first, then download.
- Nothing found says whether songs may be handed out in a public repository or an open-source package. **Ask Suno's support before Loxper ships them.** Playing them on your own computer needs none of this.
- Write down for each song kept: its Suno link, the date it was downloaded, the plan. Copyright in AI-made music isn't guaranteed anywhere, so others may be free to use the same songs.

Sources: [Suno's terms update](https://suno.com/blog/suno-updates-tos) · [downloads per plan](https://help.suno.com/en/articles/13614785) · [commercial use](https://help.suno.com/en/articles/9601665) · [ownership](https://help.suno.com/en/articles/2416769)

## Later

- **Getting the songs to other people.** About 23 songs are well over 45 MB: too much for the npm package, and plan-view is copied into every project's git. Plan: a music pack attached to a GitHub release, downloaded once per computer to `~/.loxper/music/` after the owner of that computer says yes.
- **Work and calm as one song.** Suno can split a song into its instruments. Calm would be the song without drums and bass, work the whole song, and the change would happen in the middle of a phrase without anyone noticing. Worth trying with one environment once the first songs are chosen.
