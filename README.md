# Team Availability Board

A small dashboard listing team members with availability toggles. Toggling
a switch updates a boolean value in storage and immediately reflects in
the UI (optimistic update with rollback on failure).

## Files

- `index.html` — page shell, loads fonts + styles + script
- `styles.css` — all visual styling
- `script.js` — rendering, state, and the storage adapter

## Running it

Just open `index.html` in a browser, or serve the folder with any static
file server. It works out of the box using `localStorage` as a stand-in
database, so toggles persist across reloads on the same browser.

## Connecting a real database

All reads/writes go through the `storage` object at the top of
`script.js` (`get`, `set`, `list`). Swap its three methods for `fetch()`
calls to your backend and the rest of the app — rendering, optimistic
toggle updates, rollback on failure — works unchanged. Example REST-style
implementation is included as a comment in that file.

Suggested backend shape:
- `GET /api/users` → list of users with `id`, `name`, `role`, `available`
- `PATCH /api/users/:id` → body `{ available: boolean }`, updates the row
