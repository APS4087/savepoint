# Entrance

The entrance is the lobby at `/`. A person opens Games or Movies & Series. Music is marked Soon and does not open.

## Sub-features

- `entrance-games` opens the cartridge shelf.
- `entrance-movies` opens Movies & Series.
- `entrance-music` shows Music as unavailable.
- `entrance-keys` moves focus with the arrow keys and opens the focused choice with Enter.
- `entrance-bookmark` sends an old shelf hash to `/games/` with that hash. The shelf may forward it again.

## How to get to it (user POV)

- Open `/`.
- Choose Savepoint from the shelf. The accessible name is `Back to Savepoint`.
- Choose Savepoint from the Movies & Series header.

## Driving it with control-savepoint

Preconditions:

- Doctor reports the entrance URL for this run.
- Chrome was started for this run, so the profile is empty.

- **Games.** Open `/`, then choose Games. Run `browser open /`, `browser click --role link --name "Games"`, then `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`. The URL ends with `/games/`.
- **Movies.** Open `/`, then choose Movies & Series. Run `browser open /`, `browser click --role link --name "Movies & Series"`, then `browser wait --role heading --name "Movies & Series"`. The URL ends with `/movies/`.
- **Music.** Music is text, not a link. Run `browser wait --text "Soon"`. There is no link named `Music`. The accessibility snapshot shows `Music Soon` and does not list that link.
- **Keys.** Open `/`, then press ArrowRight, then Enter. Run `browser open /`, `browser press --key ArrowRight`, `browser focus`, `browser press --key Enter`, and `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`. The first ArrowRight focuses the link `Games`. Enter opens the shelf. A second ArrowRight, before Enter, focuses `Movies & Series`. ArrowLeft from that link focuses `Games`.
- **Bookmark.** Open `/#shelf-pragmata`. Run `browser open /#shelf-pragmata`, then `browser wait --role link --name "Open PRAGMATA chapter"`. The URL is `/games/#shelf-pragmata`. The URL printed by `open` can still be `/#shelf-pragmata`.
- **Proof.** Save the lobby before a choice. Run `browser screenshot --path artifacts/verify-savepoint/entrance/lobby.png` and `browser snapshot --path artifacts/verify-savepoint/entrance/lobby.aria.txt`. Both show Savepoint, Games, Movies & Series, and Music.

## Gotchas

- The arrow-key handler ignores the key when Alt, Ctrl, or Meta is held.
- ArrowRight on a fresh lobby focuses Games. It does not focus Movies & Series until the next ArrowRight.
- Arrow keys and Enter are real input. They can start audio before anyone chooses Sound. A sound check needs a fresh profile and no earlier key or click.
- Shelf bookmarks that move to `/games/` are `#shelf`, `#shelf-<slug>`, `#index`, `#about`, `#moment-<slug>`, `#reel-<slug>`, `#top-five`, `#honorable-mentions`, and `#looking-forward`. Any other hash stays on the entrance.
- The shelf sends `#looking-forward` to `/upcoming/`.
- A `#reel-<slug>` hash opens that reel. `#reel-the-witcher-4` opens `/upcoming/#reel-the-witcher-4` on the dialog `The Witcher 4`.
- A `#moment-<slug>` hash opens that chapter on its captures. `#moment-expedition-33` opens `/games/expedition-33/#captures`. Wait for `Captured by Bill`.
- A `#shelf-<slug>` hash for a game that is not in the top ten opens that chapter. `#shelf-sekiro` opens `/games/sekiro/` on the heading `Sekiro: Shadows Die Twice`. `#shelf-pragmata` stays at `/games/#shelf-pragmata`.
- Wait for the destination control. `open` and `press` can return before the address bar catches up.
