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
| `finale` | the main theme, big | once, when the last piece of the whole build is in place |

- Between songs only the city is heard: 10 to 26 seconds, or 45 to 100 when the same song would come again. That silence is on purpose: it's what keeps music from getting tiring over hours.
- The change from calm to work waits 12 seconds, so the music doesn't jump at every task, then fades over 4.
- The same song never plays twice in a row while there's another one. With one song for a moment it repeats, with a pause. Without a work song the calm one plays.
- While somebody talks to you, the music and the city get quieter.
- Songs don't need to loop perfectly: each one ends or fades, and the next begins.

## Where it stands (2026-12-23)

All 16 prompts were run in Suno (v6.1, on a paid plan), two songs from each. Downloaded one of each: title, finale, and a calm and a work song for every environment, 16 in all. They're in the owner's `~/.loxper/music/`, with their Suno links in `songs.md` next to them. They were picked by length, not by ear: the owner still has to listen. The other version of each is in Suno; a second calm song per environment is the best next thing to add.

Measured: -14 to -16 LUFS, a loudness range of 2 to 9, no clipping.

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

## Rights and limits (looked up 2026-12-23; check again before shipping songs)

- Only songs **downloaded while on a paid plan** come with commercial rights. Free-plan songs don't, also not after paying later.
- Downloads: Pro 20 a month, Premier 60 a month. Making songs uses credits, only downloading counts here: choose first, then download.
- Nothing found says whether songs may be handed out in a public repository or an open-source package. **Ask Suno's support before Loxper ships them.** Playing them on your own computer needs none of this.
- Write down for each song kept: its Suno link, the date it was downloaded, the plan. Copyright in AI-made music isn't guaranteed anywhere, so others may be free to use the same songs.

Sources: [Suno's terms update](https://suno.com/blog/suno-updates-tos) · [downloads per plan](https://help.suno.com/en/articles/13614785) · [commercial use](https://help.suno.com/en/articles/9601665) · [ownership](https://help.suno.com/en/articles/2416769)

## Later

- **Getting the songs to other people.** About 23 songs are well over 45 MB: too much for the npm package, and plan-view is copied into every project's git. Plan: a music pack attached to a GitHub release, downloaded once per computer to `~/.loxper/music/` after the owner of that computer says yes.
- **Work and calm as one song.** Suno can split a song into its instruments. Calm would be the song without drums and bass, work the whole song, and the change would happen in the middle of a phrase without anyone noticing. Worth trying with one environment once the first songs are chosen.
