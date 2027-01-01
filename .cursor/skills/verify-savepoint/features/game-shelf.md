# Game shelf

The shelf at `/games/` shows ten cartridges. The front cartridge is Clair Obscur: Expedition 33. A person steps along the shelf, opens the index, opens the current chapter, or pulls out the Upcoming tray.

## Sub-features

- `shelf-open` shows the front cartridge.
- `shelf-step` moves to the next and previous cartridges.
- `shelf-index` lists all ten games and opens one.
- `shelf-chapter` opens the current chapter and returns to it.
- `shelf-upcoming` opens the Upcoming tray and returns to the same cartridge.

## How to get to it (user POV)

- Choose Games on the entrance.
- Open `/games/`.
- Choose Shelf on a chapter.
- Choose Back to shelf in the Upcoming tray.
- Open an old bookmark such as `/#shelf-pragmata`.
- Open `/honorable-mentions/` for the index or `/looking-forward/#the-witcher-4` for The Witcher 4 reel.

## Driving it with control-savepoint

Preconditions:

- Doctor reports the entrance URL for this run.
- Chrome uses the default reduced motion. With `--motion`, still wait for the names below. The shelf can take a few seconds to finish its boot.
- Clair Obscur: Expedition 33 is the first slug in `content/favorites.json`.

- **Open the shelf.** Open `/`. Run `browser open /`, `browser click --role link --name "Games"`, then `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`. The URL ends with `/games/`.
- **Open the chapter.** Choose that link. Run `browser click --role link --name "Open Clair Obscur: Expedition 33 chapter"`, then `browser wait --role heading --name "Clair Obscur: Expedition 33"`. The URL ends with `/games/expedition-33/`.
- **Return.** Choose Shelf. Run `browser click --role link --name "Shelf"`, then `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`. The URL contains `/games/#shelf-expedition-33`.
- **Next cartridge.** Choose Next cartridge. Run `browser click --role button --name "Next cartridge"`, then `browser wait --role link --name "Open Grand Theft Auto VI chapter"`. The URL hash is `#shelf-grand-theft-auto-vi`.
- **Previous cartridge.** Choose Previous cartridge. Run `browser click --role button --name "Previous cartridge"`, then `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`. The URL hash is `#shelf-expedition-33`.
- **Shelf keys.** Run `browser open /games/`, `browser press --key End`, then `browser wait --role link --name "Open RV There Yet? chapter"` for the last cartridge. The URL hash is `#shelf-rv-there-yet`. Run `browser press --key Home`, then `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"` for the first. The URL hash is `#shelf-expedition-33`.
- **Keyboard index.** Run `browser open /games/`, `browser press --key Tab`, then `browser focus`. Expect `link Skip to game index`. Run `browser press --key Enter`, then `browser wait --role dialog --name "Top 10"`. Run `browser click --role link --name "Close game index"`, then `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`.
- **Index.** Choose the counter. Its accessible name is `Open game index`, not the digits. Run `browser click --role link --name "Open game index"`, then `browser wait --role dialog --name "Top 10"`. Choose the Expedition 33 row. Run `browser click --role link --name "Clair Obscur: Expedition 33 Steam"`, then `browser wait --role heading --name "Clair Obscur: Expedition 33"`.
- **Close the index.** From the shelf, open the index and close it without choosing a row. Run `browser click --role link --name "Open game index"`, `browser wait --role dialog --name "Top 10"`, and `browser click --role link --name "Close game index"`. The dialog is gone and `Open Clair Obscur: Expedition 33 chapter` is visible.
- **Upcoming.** From the shelf, choose Upcoming. Run `browser click --role link --name "Open Upcoming tray"`, then `browser wait --role heading --name "Upcoming"`. The URL contains `/upcoming/?from=expedition-33` when Expedition 33 was the current cartridge. Choose a reel with `browser click --role link --name "Open The Witcher 4"`, then `browser wait --role dialog --name "The Witcher 4"`. Run `browser click --role link --name "Back to tray"`, then `browser click --role link --name "Back to shelf"`, then `browser wait --role link --name "Open Clair Obscur: Expedition 33 chapter"`.
- **Old bookmarks.** Run `browser open /honorable-mentions/`, then `browser wait --role dialog --name "Top 10"`. The URL ends with `/games/#index`. Run `browser open "/looking-forward/#the-witcher-4"`, then `browser wait --role dialog --name "The Witcher 4"`. The URL ends with `/upcoming/#reel-the-witcher-4`.
- **Proof.** From a fresh profile, save the lobby, the shelf, and the opened chapter. Run `browser screenshot --path artifacts/verify-savepoint/game-shelf/entrance.png`, `browser screenshot --path artifacts/verify-savepoint/game-shelf/shelf.png`, and `browser screenshot --path artifacts/verify-savepoint/game-shelf/chapter.png`. Save `browser snapshot` beside them as `shelf.aria.txt` and `chapter.aria.txt`. The shelf snapshot names `Open Clair Obscur: Expedition 33 chapter`. The chapter snapshot names the heading `Clair Obscur: Expedition 33`.

## Gotchas

- The drawn cartridges are hidden from assistive tech. Use the caption link or the index.
- Only the current caption link is exposed. After Next cartridge, the previous game's link is gone.
- Index rows use the title and platform without the edition. The shelf link `Open Ghost of Tsushima Director’s Cut chapter` corresponds to `Ghost of Tsushima Steam` in the index. The chapter heading is `Ghost of Tsushima`. The first two rows are `Clair Obscur: Expedition 33 Steam` and `Grand Theft Auto VI Xbox Series S`.
- Opening a chapter or the index does not always load a new document. Wait for the heading or the dialog.
- Reduced motion updates the caption during the click. Without it, wait for the new link instead of the URL printed by the click.
- Do not retarget these names when the front favorite changes. Report the mismatch.
