# Sound

The Sound button in the corner turns preview audio on or off. The choice is saved in this browser.

## Sub-features

- `sound-ready` shows Sound before audio has started.
- `sound-on` starts audio and saves the on choice.
- `sound-off` stops audio and saves the off choice.
- `sound-persist` keeps the saved choice after a reload.

## How to get to it (user POV)

- Open any archive page. The button is in the upper corner.
- Its accessible name stays `Sound`. The visible word changes among `Sound`, `Sound on`, and `Sound off`.

## Driving it with control-savepoint

Preconditions:

- Doctor reports the entrance URL for this run.
- Chrome was started after cleanup, or the profile directory was removed, so `savepoint.sound` is unset.
- No click, key, or scroll has happened on the page yet. Those inputs can start audio before the Sound button is used.

- **Ready.** Open `/`. Run `browser open /`, `browser storage --key savepoint.sound`, `browser text --role button --name "Sound"`, and `browser attr --role button --name "Sound" --attr aria-pressed`. Storage prints `(unset)`, the text is `Sound`, and `aria-pressed` is `false`.
- **On.** Choose Sound. Run `browser click --role button --name "Sound"`. Storage is `on`, the text is `Sound on`, and `aria-pressed` is `true`.
- **Off.** Choose Sound again. Storage is `off`, the text is `Sound off`, and `aria-pressed` is `false`.
- **Persist.** Reload. Run `browser open /`. Storage is still `off` and the text is `Sound off` before any other input.
- **Proof.** Screenshot the corner before the first click and after the click that turns sound off. Run `browser screenshot --path artifacts/verify-savepoint/sound/ready.png` and `browser screenshot --path artifacts/verify-savepoint/sound/off.png`. The first shows `Sound`. The second shows `Sound off`. Record the storage lines with the feature id.

## Gotchas

- The first click stores `on` only when audio is not already running. If a previous key or click started audio, the button already reads `Sound on` and the first Sound click stores `off`.
- `aria-pressed` is `true` only while audio is running. After a reload, a saved `on` still shows the word `Sound` and `aria-pressed` `false` until the next gesture. A saved `off` shows `Sound off` immediately.
- The visible word lives on the button, and the accessible name remains `Sound`. Match the role and name `Sound`, then read the text.
- Start this journey from a fresh profile. Cleanup, then launch and `browser start` again. Do not clear `localStorage` from the tool.
- Some browsers hide the button when audio cannot start. If the Sound button never appears, stop and report that. Do not treat a missing button as sound off.
