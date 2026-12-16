# Savepoint

Savepoint is Bill’s personal archive. The entrance at `/` leads to Games and Movies & Series. Music is reserved for later.

Run `npm run dev` in this folder with Node.js 22 or later. The preview opens at `http://127.0.0.1:4177/`. The server rebuilds when content or captures change. Refresh the browser to see an update.

## Collections

**Games** lives at `/games/`. Scroll in either direction through the ten cartridges. Select one to open its chapter, use the counter to see the whole shelf, or open the Upcoming drawer to choose a reel. The original game and tray URLs still work. Old bookmarks such as `/#shelf-pragmata` lead to the matching cartridge.

**Movies & Series** lives at `/movies/`. On a fresh visit or refresh, the tickets fan out and flip into a field of prints and film stills. Scroll, swipe, drag or use the arrows to browse in a loop. Select a small ticket to bring it forward, then open the center ticket. Input, direct links, browser history and reduced motion skip the intro. Refreshing preserves the selection, filter and any open screening.

Open a ticket and scroll from its key art through three scenes and a visual study to the credits. Scrolling past them brings up the next ticket. Keep scrolling to move the star along its edge. Pause to hold your place or scroll back to the credits. When the star reaches the end, the stub tears away and the artwork opens into the next screening. The sequence follows the selected filter and wraps to the first ticket.

Scenes, Credits and the next title are also shortcuts. The up and down arrows step through the sequence, including the ticket preview. Escape and Tickets both return to the active ticket. A link such as `/movies/?show=series#watch-dark` opens a title directly.

[Cinema](content/cinema.json) sets ticket order, stock colours, lead credits, short synopses and source pages. Store the artwork as `<slug>.webp`, the silent projection loop as `<slug>.mp4` and its poster as `<slug>-scene.webp` in `public/assets/cinema`. Supply three `frames` with a caption, an image description and a `video` flag. Each has a still numbered `<slug>-1.webp` through `<slug>-3.webp`. Moving shots also need a matching MP4. The active screening buffers nearby footage and plays only the centered scene or closing composition. The projection pauses when fully covered. Reduced motion uses the stills. The movie and Silo artwork and clips come from Apple TV’s public promotional pages. Dark uses Netflix’s title artwork and preview.

Register the closing shots in `studyClips` in [film-reel.mjs](src/film-reel.mjs). Each needs a silent, inline `<slug>-<take>.mp4` loop and a matching `<slug>-<take>.webp` of the first frame. The short takes ease through a forward and reverse pass so the cut stays on the same shot. [film-reel.js](public/assets/film-reel.js) holds the last decoded frame when scrolling away. [reel-art.js](public/assets/reel-art.js) controls the transitions into the credits.

Interstellar pairs the ocean and the family farm to show the [time difference](https://catalog.afi.com/Film/70145-INTERSTELLAR). Arrival closes an iris around [the language designers’ circular writing](https://www.wired.com/2016/11/arrivals-designers-crafted-mesmerizing-alien-alphabet/). A diagonal split pairs both sides of the bar in [Predestination](https://www.sonypictures.com/movies/predestination). The descent counts [Silo’s 144 levels](https://acmegraphics.co.uk/silo-wins-production-design-bafta-2024/). Dark reflects one shot across another to connect [three eras](https://www.digitalspy.com/tv/cult/a845451/dark-netflix-explained-ending-season-finale-spoilers/).

## Sound

Open a cartridge or ticket to hear one short music preview. It fades out when you leave. Use the waveform in the upper right to turn all sound on or off. The choice is saved in this browser. Some browsers require a tap or keypress before sound can start.

The [track list](content/soundtracks.json) pairs each title with its source, preview and volume in decibels. Apple Music previews stream on demand. Ocarina of Time uses Nintendo’s three short song excerpts. Resident Evil Veronica and God of War Laufey use music from official promotional footage. Those three files live in `public/assets/audio`. Personal captures stay muted. The shelf clicks and paper sounds are generated locally with Web Audio.

These selections are for local review. Check artwork, footage and music permissions before publishing.

## Adding a personal memory

Open the game’s folder inside `captures`. Its name matches the last part of the chapter URL, such as `tsushima`. The build creates these folders automatically.

- Write a memory in a plain text file named `note.txt`.
- Drop in photos or gameplay clips. Use JPG, PNG, WebP, or AVIF for images. MP4 and WebM are widely supported video formats.
- Give a file a caption with a matching text file. For example, `first-ride.jpg` and `first-ride.txt` appear together.
- To credit a friend, add a matching JSON file such as `first-ride.json` with `{ "author": "@handle" }`. You can include `caption`, `alt` and a `source` URL for your records. A matching text caption takes priority. The source URL stays out of the site.
- A clip can also have matching WebVTT captions and a poster, such as `first-ride.vtt` and `first-ride.poster.webp`.
- To use a shorter loop, add `first-ride.preview.mp4` and its first frame as `first-ride.preview.webp`. A clip without an excerpt plays the recording itself. A clip with timed captions uses the original recording to keep the text in sync.
- A photo can have a matching `.preview.webp` to keep its in-page print lightweight.

The three official scenes play first. Bill’s photos and clips follow in file order, before the game notes and credits. A single capture gets its own frame. Larger sets fill contact sheets of two or three per scroll. Each visible clip loops silently within the sheet. Removing a file removes it from the next build.

## Collection and artwork

`content/favorites.json` sets the shelf order, starting at number one. Each slug points to a chapter in `content/journal.json`. Chapters outside the favorites list are still available at their existing URLs. `content/reels.json` lists the Upcoming cartridges, credits, and shots in display order. The first shot receives the opening cartridge. The other two sit beside it on desktop and below it on a phone. Each shot uses a silent looping MP4 and a matching WebP poster from `public/assets/reels/<slug>/`. Reduced-motion and data-saver preferences show the posters.

`content/films/<slug>.json` lists the footage source, credit, shot descriptions, and portrait framing. Each scene uses a local MP4 and a matching first-frame WebP in `public/assets/films`. Visible scenes play silently. Reduced-motion and data-saver preferences show the stills throughout the chapter.

The closing shot continues behind the personal captures. A film can set `captureBackdrop` to `hero`, `1`, or `2` to use the shot that matches the recording. PRAGMATA returns to its opening lunar landscape.

For a 16:9 clip followed by a photo, set `"captureLayout": "wide-pair"` in the film JSON. This aligns the two frames on desktop and stacks them on phones. The photo is framed from the bottom to keep the monitor in view.

`content/journal.json` holds chapter text and the platform Bill played each game on. The longer writing appears under **Story notes**. `content/credits.json` records the developer, publisher, release year on the listed platform, and sources for individual credits. `content/media.json` holds trailer sources and still-image credits. `content/label-art.json` identifies the artwork and wordmarks used on the cartridge labels.

`npm run build` produces the complete site in `dist`. All artwork, typefaces, navigation, and reading pages work locally.
