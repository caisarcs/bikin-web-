# Raft Multiplayer QA Name-Form Mode — Design

## Intent

Make repeatable browser QA easier by allowing the new-player display-name form to be skipped during explicitly requested test sessions. This is not an account-login or authentication bypass: the browser must still establish the same WebSocket session and the server still validates the `rid` session cookie, player name, capacity, and uniqueness.

## Goals

- `?qa=1` enables a QA-only flow in `game/raft/js/raft-multiplayer-boot.js`.
- A new QA player receives a generated, server-valid QA display name and follows the ordinary `{t:'j', n}` join request. The server stores that name under the same session identity exactly like a manually entered name; it is not an ephemeral account.
- Once the server returns its normal welcome payload, QA mode requests world entry automatically after the gameplay controller is ready.
- Duplicate names are retried a bounded number of times; other server errors or exhausted retries return to the manual name form.
- Normal URLs keep the existing manual name form and explicit world-entry button.

## Non-goals

- No account/password login system is added or removed.
- No server-side session, origin, cookie, capacity, uniqueness, or join validation is weakened.
- No save format, player schema, WebSocket message schema, or dependencies change.
- No default-on QA mode is permitted in the release archive.

## Approaches

1. **URL opt-in (`?qa=1`) — selected.** QA can enable the flow for one browser run; normal URLs remain release-safe. It avoids requiring a server environment change and is easy to turn off by removing the query parameter.
2. Server environment flag. More centrally controlled, but requires deployment configuration and server-side HTML injection solely to change one client-side prompt.
3. Remove the form in the development source and restore it before release. This is fragile because it can accidentally ship with the form disabled.

## Behavior and constraints

- Only the exact query value `qa=1` activates QA mode.
- Generated names contain only characters accepted by the existing server validator and are 2–16 characters long.
- At most three automatic name attempts are made. Only a duplicate-name response triggers another generated name.
- A non-duplicate error or the exhausted retry limit restores manual name entry and displays the server message. Once manual fallback is shown, later manual-name errors keep the manual form active instead of restarting automatic QA naming.
- QA mode automatically requests the ordinary welcome/entry path; it does not directly mutate gameplay state.
- The default release behavior remains unchanged when `qa=1` is absent.
- A QA-generated name is persisted by the server for that session identity just like a manual name. Use a separate test browser profile/session when QA should not affect an existing player identity.
- QA name challenges and join errors are intercepted before the gameplay consumer, whether the response arrives before or after that consumer attaches; successful welcome payloads still reach gameplay.
