# Movies and series

Movies & Series is a loop of tickets. A person filters the loop, moves between tickets, and opens the centered ticket as a screening.

## Sub-features

- `movies-show` shows the ticket loop.
- `movies-filter` limits the loop to movies, series, or all.
- `movies-browse` moves to the next and previous ticket, including the wrap.
- `movies-screening` opens the centered ticket and closes it.
- `movies-scenes` jumps to selected scenes and steps through them with the arrow keys.
- `movies-continue` opens the next title in the current filter from the screening credits.
- `movies-direct` opens a screening from a URL.

## How to get to it (user POV)

- Choose Movies & Series on the entrance.
- Open `/movies/`.
- Open a direct screening, such as `/movies/?show=series#watch-dark`.
- Choose Scenes on a screening’s title screen.
- Choose Next in a screening's credits.

## Driving it with control-savepoint

Preconditions:

- Doctor reports the entrance URL for this run.
- Chrome uses the default reduced motion. With `--motion`, a fresh `/movies/` can hide the tickets for a few seconds. Wait for the ticket button.

- **Open the loop.** Open `/`. Run `browser open /`, `browser click --role link --name "Movies & Series"`, then `browser wait --role button --name "Open Interstellar, Movie"`. The heading `Movies & Series` is visible. The All button's `aria-pressed` is `true`.
- **Series.** Choose Series. Run `browser click --role button --name "Series"`, then `browser wait --role button --name "Open Silo, Series"`. The URL contains `?show=series#ticket-silo`. The Series button's `aria-pressed` is `true`.
- **Movies.** Choose Movies. Run `browser click --role button --name "Movies"`, then `browser wait --role button --name "Open Interstellar, Movie"`. The URL contains `?show=movie#ticket-interstellar`.
- **All.** Choose All. Run `browser click --role button --name "All"`, then `browser wait --role button --name "Open Interstellar, Movie"`. The URL contains `#ticket-interstellar` and has no `show` query.
- **Browse.** From All on Interstellar, choose Previous ticket. Run `browser click --role button --name "Previous ticket"`, then `browser wait --role button --name "Open Dark, Series"`. The list wraps to Dark. Choose Next ticket and wait for `Open Interstellar, Movie`. The list wraps forward. On the Series filter, Next ticket from Silo waits for `Open Dark, Series`.
- **Screening.** If you ended Browse on Dark in Series, run `browser click --role button --name "All"`, then `browser click --role button --name "Next ticket"`. Wait for `Open Interstellar, Movie`. Choose the centered ticket. Run `browser click --role button --name "Open Interstellar, Movie"`, then `browser wait --role heading --name "Interstellar"` and `browser wait --role button --name "Tickets"`. The URL contains `#watch-interstellar`. Choose Tickets. The button `Open Interstellar, Movie` is visible and the URL contains `#ticket-interstellar`. Escape does the same close.
- **Keyboard screening.** Run `browser open /movies/` and wait for `Open Interstellar, Movie`. Run `browser press --key ArrowRight`, then `browser wait --role button --name "Open Arrival, Movie"`. Run `browser focus` and expect `none`. Run `browser press --key Enter`, then `browser wait --role dialog --name "Arrival"`. Run `browser press --key Escape`, then `browser wait --role button --name "Open Arrival, Movie"`. The URL contains `#ticket-arrival`.
- **Select a ticket.** Run `browser open /movies/`, `browser click --role button --name "Select Arrival, Movie"`, then `browser wait --role button --name "Open Arrival, Movie"`. The URL contains `#ticket-arrival`. Run `browser click --role button --name "Open Arrival, Movie"`, then `browser wait --role dialog --name "Arrival"`. The URL ends with `#watch-arrival`.
- **Direct link.** Open `/movies/?show=series#watch-dark`. Run `browser open "/movies/?show=series#watch-dark"`, then `browser wait --role heading --name "Dark"` and `browser wait --role button --name "Tickets"`.
- **Scenes.** From the direct link, run `browser click --role button --name "Scenes"`, then `browser wait --role group --name "Selected scenes"`. Run `browser press --key ArrowDown`, then `browser screenshot --path artifacts/verify-savepoint/movies/scene-2.png`. Neither the wait nor the accessibility snapshot identifies the current scene. The screenshot must show `02 / 03` and `The boy in yellow`. Run `browser press --key Home` to return to Dark’s title before choosing Credits.
- **Continue from Dark.** From the direct link, run `browser click --role button --name "Credits"`, then `browser screenshot --path artifacts/verify-savepoint/movies/credits.png`. Run `browser click --role button --name "Continue to Silo"`, then `browser wait --role dialog --name "Silo"`. Run `browser url`. It ends with `?show=series#watch-silo`. Run `browser click --role button --name "Tickets"`, then `browser wait --role button --name "Open Silo, Series"`. Run `browser url`. It ends with `?show=series#ticket-silo`.
- **Proof.** Save the ticket loop and an open screening. Run `browser screenshot --path artifacts/verify-savepoint/movies/tickets.png` and `browser screenshot --path artifacts/verify-savepoint/movies/screening.png`, plus a snapshot of the screening. The ticket shot shows Movies & Series and a ticket. The screening shot shows the opened title and Tickets.

## Gotchas

- After the page script runs, the centered ticket is named `Open <title>, <kind>`. Other tickets are named `Select <title>, <kind>`. The year is not part of the name.
- Inactive tickets are not the Open button. Step or filter until the title you want is the Open button.
- The browse buttons loop. Previous from the first ticket selects the last ticket in the current filter.
- The filter query is `movie` or `series`, while the buttons read `Movies` and `Series`.
- All clears the filter and keeps the centered ticket. After Series, Next ticket, and All, expect `Open Dark, Series` at `/movies/#ticket-dark`.
- With motion enabled, a fresh visit to `/movies/` hides the tickets during the deal. Reduced motion and direct `#watch-` links skip it.
- With motion enabled, a `#ticket-` link or a `show` query without a hash skips the deal on a new visit, but reloading that URL deals the tickets. Browsing adds a `#ticket-` hash, so a reload after browsing also deals the tickets. `control-savepoint` has no reload command. `browser open`, F5 and Control+r don’t reload the page in this headless session. To check the deal, call `page.reload()` in a separate Playwright script with motion enabled.
- Choose Tickets or press Escape to leave a screening. A screening can contain headings for two titles: the next one appears before you continue, and the previous one can remain afterward. Wait for the dialog by name and check the URL to identify the current screening.
