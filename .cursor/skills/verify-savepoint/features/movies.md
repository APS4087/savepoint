# Movies and series

Movies & Series is a loop of tickets. A person filters the loop, moves between tickets, and opens the centered ticket as a screening.

## Sub-features

- `movies-show` shows the ticket loop.
- `movies-filter` limits the loop to movies, series, or all.
- `movies-browse` moves to the next and previous ticket, including the wrap.
- `movies-screening` opens the centered ticket and closes it.
- `movies-direct` opens a screening from a URL.

## How to get to it (user POV)

- Choose Movies & Series on the entrance.
- Open `/movies/`.
- Open a direct screening, such as `/movies/?show=series#watch-dark`.

## Driving it with control-savepoint

Preconditions:

- Doctor reports the entrance URL for this run.
- Chrome uses the default reduced motion. With `--motion`, a fresh `/movies/` can hide the tickets for a few seconds. Wait for the ticket button.

- **Open the loop.** Open `/`, then choose Movies & Series. Run `browser open /`, `browser click --role link --name "Movies & Series"`, then `browser wait --role button --name "Open Interstellar, Movie"`. The heading `Movies & Series` is visible. The All button's `aria-pressed` is `true`.
- **Series.** Choose Series. Run `browser click --role button --name "Series"`, then `browser wait --role button --name "Open Silo, Series"`. The URL contains `?show=series#ticket-silo`. The Series button's `aria-pressed` is `true`.
- **Movies.** Choose Movies. Run `browser click --role button --name "Movies"`, then `browser wait --role button --name "Open Interstellar, Movie"`. The URL contains `?show=movie#ticket-interstellar`.
- **All.** Choose All. Run `browser click --role button --name "All"`, then `browser wait --role button --name "Open Interstellar, Movie"`. The URL contains `#ticket-interstellar` and has no `show` query.
- **Browse.** From All on Interstellar, choose Previous ticket. Run `browser click --role button --name "Previous ticket"`, then `browser wait --role button --name "Open Dark, Series"`. The list wraps to Dark. Choose Next ticket and wait for `Open Interstellar, Movie`. The list wraps forward. On the Series filter, Next ticket from Silo waits for `Open Dark, Series`.
- **Screening.** Choose the centered ticket. Run `browser click --role button --name "Open Interstellar, Movie"`, then `browser wait --role heading --name "Interstellar"` and `browser wait --role button --name "Tickets"`. The URL contains `#watch-interstellar`. Choose Tickets. The button `Open Interstellar, Movie` is visible and the URL contains `#ticket-interstellar`. Escape does the same close.
- **Direct link.** Open `/movies/?show=series#watch-dark`. Run `browser open "/movies/?show=series#watch-dark"`, then `browser wait --role heading --name "Dark"` and `browser wait --role button --name "Tickets"`.
- **Proof.** Save the ticket loop and an open screening. Run `browser screenshot --path artifacts/verify-savepoint/movies/tickets.png` and `browser screenshot --path artifacts/verify-savepoint/movies/screening.png`, plus a snapshot of the screening. The ticket shot shows Movies & Series and a ticket. The screening shot shows the opened title and Tickets.

## Gotchas

- After the page script runs, the centered ticket is named `Open <title>, <kind>`. Other tickets are named `Select <title>, <kind>`. The year is not part of the name.
- Inactive tickets are not the Open button. Step or filter until the title you want is the Open button.
- The browse buttons loop. Previous from the first ticket selects the last ticket in the current filter.
- The filter query is `movie` or `series`, while the buttons read `Movies` and `Series`.
- All keeps the centered ticket and clears the filter. From Dark, All stays on `Open Dark, Series` at `#ticket-dark`. The All step in this file reaches Interstellar because the Movies step left Interstellar centered.
- A fresh visit with motion enabled hides the deck during the deal. Reduced motion skips that deal. On a new visit, a `show` query, a `#ticket-` hash, and a `#watch-` link also skip it.
- Choose Tickets or press Escape to leave a screening. The dialog heading is the title.
