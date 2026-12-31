# Game chapter

A chapter shows the game's scenes, Story notes, a Shelf link, and a Next game link.

## Sub-features

- `chapter-open` shows the game title.
- `chapter-skip` lets keyboard users skip the opening scenes to reach captures or notes and credits.
- `chapter-notes` shows Story notes after the scenes and any captures.
- `chapter-shelf` returns to that game's cartridge from a Top 10 chapter. Other chapters return to the first cartridge.
- `chapter-next` follows shelf order for Top 10 games, wrapping from tenth to first. Other chapters follow `content/journal.json` order, skipping Top 10 games. The last wraps to the first shelf game.

## How to get to it (user POV)

- Choose the current cartridge's caption on the shelf.
- Choose a row in the Top 10 index.
- Open `/games/<slug>/`, such as `/games/expedition-33/`.
- For a game outside the Top 10, follow an old bookmark such as `/#shelf-sekiro` (opens the chapter) or `/honorable-mentions/#sekiro` (opens it at the second scene).

## Driving it with control-savepoint

Preconditions:

- Doctor reports the entrance URL for this run.
- Clair Obscur: Expedition 33 is the first slug in `content/favorites.json`. The next shelf game is Grand Theft Auto VI.
- Sekiro: Shadows Die Twice (`sekiro`) and 我打不过漂亮的她们 (`fmv`) are outside the Top 10. In `content/journal.json`, `fmv` follows `sekiro` after skipping favorites.

- **Direct open.** Open the chapter. Run `browser open /games/expedition-33/`, then `browser wait --role heading --name "Clair Obscur: Expedition 33"`. The URL ends with `/games/expedition-33/`.
- **Skip the scenes.** After Direct open, run `browser press --key Tab` and `browser focus`. Expect `link Skip to Bill’s captures`. Run `browser press --key Enter`, then `browser url`. The URL ends with `/games/expedition-33/#captures`. Run `browser open /games/sekiro/` and repeat the commands. Expect `link Skip to notes and credits` and a URL ending in `/games/sekiro/#story`. Return to Expedition 33 with `browser open /games/expedition-33/`, then `browser wait --role heading --name "Clair Obscur: Expedition 33"`.
- **Story notes.** Scroll to the notes. Run `browser scroll --text "Story notes"`, then `browser wait --role region --name "Story notes"`. The region contains the heading `Gustave and Sophie`.
- **Shelf.** Choose Shelf. Run `browser click --role link --name "Shelf"`, then `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`. The URL contains `/games/#shelf-expedition-33`.
- **Next game.** Open the chapter again and choose the next game. Run `browser open /games/expedition-33/`, then `browser wait --role heading --name "Clair Obscur: Expedition 33"`. Run `browser click --role link --name "Next game Grand Theft Auto VI"`, then `browser wait --role heading --name "Grand Theft Auto VI"`. The URL ends with `/games/grand-theft-auto-vi/`.
- **From the shelf.** The caption path is in [game-shelf.md](game-shelf.md). The index path clicks `Clair Obscur: Expedition 33 Steam` inside the dialog `Top 10` and waits for the same heading.
- **Outside the Top 10.** Run `browser open /#shelf-sekiro`, then `browser wait --role heading --name "Sekiro: Shadows Die Twice"`. Run `browser click --role link --name "Next game 我打不过漂亮的她们"` and `browser wait --role heading --name "我打不过漂亮的她们"`. The URL ends with `/games/fmv/`. Reopen with `browser open /games/sekiro/` and wait for the Sekiro heading. Run `browser click --role link --name "Shelf"`, then `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`. The URL ends with `/games/`.
- **Proof.** After the direct open, save `browser screenshot --path artifacts/verify-savepoint/game-chapter/title.png` and `browser snapshot --path artifacts/verify-savepoint/game-chapter/title.aria.txt`. Scroll to Story notes and save `notes.png`. The title shot shows `Clair Obscur: Expedition 33`. The notes shot shows `Story notes`.

## Gotchas

- The chapter heading is the accessible name `Clair Obscur: Expedition 33`. The visual line breaks inside the heading are not separate controls.
- The page intercepts Next game on all chapters and Shelf only on Top 10 chapters. Wait for the destination heading or caption. Do not treat the click's printed URL as proof by itself.
- A chapter reached from the shelf can keep the shelf document underneath. The visible heading is the proof, not the absence of shelf markup in the snapshot.
- Shelf removes the chapter and its Next game link. Reopen the chapter before choosing Next game.
- In Expedition 33, Story notes follow Bill's captures. The title screenshot omits them. Scroll to Story notes before taking the notes screenshot.
