# Game chapter

A chapter shows the game's scenes, Story notes, a return to the shelf, and the next game on the shelf.

## Sub-features

- `chapter-open` shows the game title.
- `chapter-notes` shows Story notes after the scenes and any captures.
- `chapter-shelf` returns to that cartridge on the shelf.
- `chapter-next` opens the next shelf game.

## How to get to it (user POV)

- Choose the current cartridge's caption on the shelf.
- Choose a row in the Top 10 index.
- Open `/games/<slug>/`, such as `/games/expedition-33/`.

## Driving it with control-savepoint

Preconditions:

- Doctor reports the entrance URL for this run.
- Clair Obscur: Expedition 33 is the first slug in `content/favorites.json`. The next shelf game is Grand Theft Auto VI.

- **Direct open.** Open the chapter. Run `browser open /games/expedition-33/`, then `browser wait --role heading --name "Clair Obscur: Expedition 33"`. The URL ends with `/games/expedition-33/`.
- **Story notes.** Scroll to the notes. Run `browser scroll --text "Story notes"`, then `browser wait --role region --name "Story notes"`. The region contains the heading `Gustave and Sophie`.
- **Shelf.** Choose Shelf. Run `browser click --role link --name "Shelf"`, then `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`. The URL contains `/games/#shelf-expedition-33`.
- **Next game.** Open the chapter again and choose the next game. Run `browser open /games/expedition-33/`, then `browser wait --role heading --name "Clair Obscur: Expedition 33"`. Run `browser click --role link --name "Next game Grand Theft Auto VI"`, then `browser wait --role heading --name "Grand Theft Auto VI"`. The URL ends with `/games/grand-theft-auto-vi/`.
- **From the shelf.** The caption path is in [game-shelf.md](game-shelf.md). The index path clicks `Clair Obscur: Expedition 33 Steam` inside the dialog `Top 10` and waits for the same heading.
- **Proof.** After the direct open, save `browser screenshot --path artifacts/verify-savepoint/game-chapter/title.png` and `browser snapshot --path artifacts/verify-savepoint/game-chapter/title.aria.txt`. Scroll to Story notes and save `notes.png`. The title shot shows `Clair Obscur: Expedition 33`. The notes shot shows `Story notes`.

## Gotchas

- The chapter heading is the accessible name `Clair Obscur: Expedition 33`. The visual line breaks inside the heading are not separate controls.
- Shelf and Next game are intercepted by the page. Wait for the destination heading or caption. Do not treat the click's printed URL as proof by itself.
- A chapter reached from the shelf can keep the shelf document underneath. The visible heading is the proof, not the absence of shelf markup in the snapshot.
- Shelf removes the chapter and its Next game link. Reopen the chapter before choosing Next game.
- In Expedition 33, Story notes follow Bill's captures. The title screenshot omits them. Scroll to Story notes before taking the notes screenshot.
