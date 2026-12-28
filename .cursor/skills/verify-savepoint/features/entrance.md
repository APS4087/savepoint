# Entrance

The entrance is the lobby at `/`. A person opens Games or Movies & Series. Music is marked Soon and does not open.

## Sub-features

- `entrance-games` opens the cartridge shelf.
- `entrance-movies` opens Movies & Series.
- `entrance-music` shows Music as unavailable.
- `entrance-keys` moves focus with the arrow keys and opens the focused choice with Enter.
- `entrance-bookmark` routes old bookmarks through the shelf to a cartridge, the index, a chapter, or Upcoming.

## How to get to it (user POV)

- Open `/`.
- Choose Savepoint from the shelf. The accessible name is `Back to Savepoint`.
- Choose Savepoint from the Movies & Series header.

## Driving it with control-savepoint

Preconditions:

- Doctor reports the entrance URL for this run.
- Use the first Chrome session after cleanup for an empty profile.

- **Games.** Open `/`. Run `browser open /`, `browser click --role link --name "Games"`, then `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`. The URL ends with `/games/`.
- **Movies.** Open `/`. Run `browser open /`, `browser click --role link --name "Movies & Series"`, then `browser wait --role heading --name "Movies & Series"`. The URL ends with `/movies/`.
- **Music.** Return to the lobby. Run `browser open /`, then `browser wait --text "Soon"`. There is no link named `Music`. The accessibility snapshot shows `Music Soon` and does not list that link.
- **Keys.** Open `/`. Run `browser open /`, `browser press --key ArrowRight`, `browser focus`, `browser press --key Enter`, and `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`. The first ArrowRight focuses the link `Games`. Enter opens the shelf. A second ArrowRight, before Enter, focuses `Movies & Series`. ArrowLeft from that link focuses `Games`.
- **Bookmark.** Open `/#shelf-pragmata`. Run `browser open /#shelf-pragmata`, then `browser wait --role link --name "Open PRAGMATA chapter"`. The URL is `/games/#shelf-pragmata`. The URL printed by `open` can still be `/#shelf-pragmata`.
- **Proof.** Save the lobby before a choice. Run `browser screenshot --path artifacts/verify-savepoint/entrance/lobby.png` and `browser snapshot --path artifacts/verify-savepoint/entrance/lobby.aria.txt`. Both show Savepoint, Games, Movies & Series, and Music.

## Gotchas

- The arrow-key handler ignores the key when Alt, Ctrl, or Meta is held.
- ArrowRight on a fresh lobby focuses Games. It does not focus Movies & Series until the next ArrowRight.
- Arrow keys and Enter are real input. They can start audio before anyone chooses Sound. A sound check needs a fresh profile and no earlier key or click.
- Shelf bookmarks that move to `/games/` are `#shelf`, `#shelf-<slug>`, `#index`, `#about`, `#moment-<slug>`, `#reel-<slug>`, `#top-five`, `#honorable-mentions`, and `#looking-forward`. Any other hash stays on the entrance.
- After the destination control appears, check the final URL with `browser url`. The shelf forwards `#top-five` to `/games/#shelf`, `#about` and `#honorable-mentions` to the index, and `#looking-forward` to `/upcoming/`.
- A `#shelf-<slug>` hash for a favorite, such as `#shelf-pragmata`, stays on the shelf. For any other catalog game, it opens the chapter. For `/#shelf-sekiro`, wait for the heading `Sekiro: Shadows Die Twice` at `/games/sekiro/`.
- `/#reel-the-witcher-4` opens the dialog `The Witcher 4` at `/upcoming/#reel-the-witcher-4`.
- `/#moment-expedition-33` opens `/games/expedition-33/#captures`. Wait for the heading `Captured by Bill`. Games without captures use the second scene, as in `/games/sekiro/#scene-2` for `/#moment-sekiro`.
- Wait for the destination control. `open` and `press` can return before the address bar catches up.
