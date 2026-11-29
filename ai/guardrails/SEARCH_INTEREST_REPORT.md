# Member Search + Send Interest — Report

**Date:** 2026-09-28 · **Scope:** member Search page, Send Interest with a message, Interests page, and the backend behind them (auth-service :8001, approval-service :8004, notifications-service :8010).

## Result

Everything on these pages now comes from the database through the API. There's no mock or hardcoded business data left on the Search or Interests pages.

| Check | Result |
|---|---|
| Backend smoke test (`scripts/api_smoke_search_interest.py`) | **84/84 pass** |
| Existing M03 discovery smoke test (regression) | **32/32 pass** |
| Browser E2E in Google Chrome, two sessions + mobile (`scripts/e2e_search_interest.cjs`) | **44/44 pass**, 0 console errors, 0 failed requests |
| `npx vitest run` | **28/28 pass** (4 files, 3 of them new) |
| `npx tsc --noEmit` | clean |
| `npm run lint` | **no new problems.** The 15 errors and 9 warnings it reports were already in the working tree. See [Lint](#lint). |

The test data was cleaned up afterwards. The bride and groom demo accounts are back to having **no interest between them**, and no test users, profiles, interests, notifications or conversations are left behind.

---

## Backend

### Migration (approval-service)

`services/approval-service/alembic/versions/e5f7a9c1d3b6_add_member_interest_message.py` adds `member_interests.message` as `TEXT NULL` (revises `c3d5e7f9a1b2`). It has been applied (`alembic upgrade head`). The 500-character limit is enforced by the request schemas.

### Endpoints

| Service | Endpoint | What it does |
|---|---|---|
| auth | `GET /api/v1/profiles/search` | **New.** Filtered, paginated member search. Params: `age_min/max`, `height_min/max` (cm), `religion`, `caste` (alias `community`), `mother_tongue`, `marital_status`, `education`, `occupation`, `state`, `district` (alias `city`), `rasi`, `nakshatra`, `profile_code`, `keyword` (name/occupation only), `sort=relevance\|newest\|recently_active`, `page`, `page_size` (default 12, max 48). The server always restricts results to the **opposite profile type** (from the viewer's own profile), **approved**, **not the viewer**, and honours `hide_from_community`. There is no profile-type parameter, so an extra `?profile_type=` is ignored. Returns `{items: MatchItem[], total, page, page_size}`. Each item carries `interest_status`, `interest_direction` and `interest_id` from **one** batched approval-service call per page, and `user_id` only once an interest is accepted. |
| auth | `GET /api/v1/profiles/search/options` | **New.** Distinct values that really exist among the approved opposite-type profiles the viewer can see (religion, caste/community, mother tongue, marital status, education, occupation, state, district/place, rasi, nakshatra), plus the real age and height ranges. master-data-service has no rasi, nakshatra or mother-tongue lists, so the values come from the profiles themselves. |
| auth | `GET /api/v1/profiles/browse?search=` | **Changed.** Matches name or profile code only, never email or phone, and only among the viewer's visible opposite-type candidates. The chat "new conversation" search uses this endpoint. |
| auth | `POST /api/v1/profiles/{id}/interest` | **Changed.** Optional body `{"message": str\|null}`. The message is trimmed and capped at 500 characters (422 if longer); if it's empty, the server stores the default message. Rejects with a clear message when you have no profile (403), the target is your own profile (422), the same type (422), or unapproved/hidden (404). Returns 409 when an interest is already pending or accepted. Notifies the receiver. |
| auth | `GET /api/v1/interests/default-message` | **New.** `{message, max_length}`. The text lives in exactly one place: the `DEFAULT_INTEREST_MESSAGE` constant in `app/schemas/interest.py`. |
| auth | `GET /api/v1/interests/mine?direction=` | **Changed.** Each interest now includes `message`, `direction` and `other`: the other member's card (name, code, age, location, `photo_url` following their photo privacy, type, and `user_id` once accepted). All the cards come from one batched profiles query. |
| auth | `POST /api/v1/interests/{id}/accept\|decline` | Now notifies the sender. |
| auth | `POST /api/v1/interests/{id}/withdraw` | **New.** Proxy to approval-service. |
| approval | `POST /api/v1/interests` | **Security fix.** `sender_user_id` must equal the JWT subject, otherwise 403. A re-send after `declined` or `withdrawn` **reuses the pair's single row** (reset to `pending` with the new message, and re-pointed at the new sender if the other side is the one re-sending). A pending or accepted interest returns 409 with a clear message. |
| approval | `GET /api/v1/interests?profile_id=` | **Security fix.** 403 unless every row for that profile belongs to the caller. approval-service has no profiles table, so ownership is proven from the rows themselves. `GET /interests/status` likewise returns 403 for a pair you're not part of. |
| approval | `POST /api/v1/interests/{id}/withdraw` | **New.** Sender only (403 otherwise), pending only (409 otherwise). Sets status to `withdrawn`. |

**Notifications.** auth-service calls notifications-service `POST /api/v1/notifications/push` with the internal service token, the same path chat-service uses. That one call creates both the in-app (bell) row and the device push. The types are `interest_received` ("<Name> sent you an interest"), `interest_accepted` and `interest_declined`. The call is best-effort: if notifications-service is down, a warning is logged and the interest still goes through.

### Backend files

- approval-service: `models/member_interest.py`, `schemas/member_interest.py`, `repositories/member_interest_repository.py`, `services/member_interest_service.py`, `api/v1/interests.py`, and the new migration.
- auth-service: `api/v1/discovery.py` (search routes), `api/v1/interests.py`, `api/v1/profiles.py`, `repositories/discovery_repository.py` (`SearchFilters`, search/options queries, `HEIGHT_CM` parser, `is_candidate`, `search_by_name`), `services/discovery_service.py` (search, options, enriched `list_my_interests`, message on the profile page), `services/profile_service.py` (send/respond/withdraw rules and notifications), `services/interest_client.py` (message, withdraw, relays approval-service's 4xx messages), `services/notification_client.py` (`send_member_push`), `schemas/interest.py`, `schemas/discovery.py`.

## Frontend (`apps/web`)

- **`app/dashboard/search/page.tsx`**: rewritten. All the mock imports and `ComingSoon` stubs are gone.
  - **Basic tab:** age range, religion, mother tongue, state and city/district.
  - **Advanced tab:** the full filter set, with Apply and Reset.
  - **By ID tab.**
  - Every dropdown is filled from `/search/options`.
  - Results use the MatchCard grid with loading skeletons, an empty state, an error state with Retry, a sort control and Prev/Next pagination.
  - The whole search lives in the URL query string, so refresh, Back and shared links keep it.
  - The stat tiles show Results, Active Filters and Total Profiles.
  - The Saved Searches and Recently Searched tabs and their stat tiles were **removed**, since nothing backs them.
- **`components/dashboard/SendInterestDialog.tsx`** (new):
  - Shows the recipient's name and a textarea pre-filled from `/interests/default-message`, with a live `n/500` counter.
  - While sending, Send is disabled and shows a spinner.
  - On success it shows a toast and the card updates immediately. On failure it shows the server's error inline (for example the 409 message).
  - The same dialog is used on the profile page.
- **`components/dashboard/InterestActionButton.tsx` + `lib/interests/actions.ts`** (new): the per-card button.
  - Send Interest: none / declined / withdrawn.
  - Interest Sent (disabled): pending, sent by me.
  - Respond (links to the profile): pending, received.
  - Connected · Message: accepted.
  - The button sits **outside** the card's `<Link>` (new `action` slot on `MatchCard`), so clicking it never navigates. The E2E test checks this.
- **`lib/search/params.ts`** (new): search state ⇄ URL ⇄ API params, the active-filter count, and range helpers. It never sends a profile type.
- **`components/dashboard/search/SearchFilterFields.tsx`** (new): filter dropdowns shared by the Advanced tab and the dashboard's "Search Partner" sheet.
- **`components/dashboard/SearchFiltersPanel.tsx`**: now a working form. Its dropdowns were empty before; now they use the real options, and Search opens the results on the Search page.
- **`app/dashboard/interests/page.tsx`**: rewritten on `/interests/mine`.
  - Tabs: Received / Sent / Accepted / Declined / Pending, with real counts on the tabs and stat tiles.
  - Each row shows the other member's card, the message, a relative date and a status badge.
  - Actions: Accept/Decline (received pending), Withdraw (sent pending), View Profile, and Message (accepted). They update the list in place without a reload.
  - `?tab=` deep links work (the notification links use them).
- **`app/dashboard/profile/[id]/page.tsx`**: Send Interest opens the dialog. When an interest is pending or accepted, the page shows "Your message" or "<Name>'s message to you". After a decline or withdraw the button reads "Send Interest Again".
- **`app/dashboard/notifications/page.tsx`**: the Interest Notifications tab and the "Interest Alerts" tile now show real `interest_*` notifications (they were mock). Clicking one opens its link.
- **`app/dashboard/messages/page.tsx`**: now handles `?with=<user_id>` by opening, or starting, the conversation with that member. The profile page's Message link already used this parameter, but the page ignored it.
- **`lib/api/profiles.ts`, `lib/api/discovery.ts`**: added `sendInterest(profileId, message?)`, `withdrawInterest`, `listMyInterests(direction?)`, `getDefaultInterestMessage`, `searchProfiles`, `getSearchOptions`, plus the matching types.
- **Tests (new):** `components/dashboard/__tests__/SendInterestDialog.test.tsx` (pre-fill, counter, submit payload, empty → `null`, spinner/disabled, server error), `lib/search/__tests__/params.test.ts` (URL/query mapping, junk input, never sends `profile_type`, active-filter count), `lib/interests/__tests__/actions.test.ts` (button state for every status and direction).
- **`lib/demo/matrimony-mock.ts` was not deleted.** Search and Interests no longer import it, but 9 other dashboard pages still do.

### Fix outside the feature: session lost on page reload

`app/providers.tsx` `restoreSession()` posted to `/auth/refresh-token` directly instead of going through the de-duplicated `ensureFreshAccessToken()`. The backend rotates the refresh token on every use. So when two refreshes raced with the same token, the second got a 401 and the user was logged out on a full page load. Two things can cause that race: React StrictMode's double effect in dev, or a page's own early 401 in production. The browser test hit this as the groom. The fix is a two-line change to use the shared helper. After it, the E2E runs showed zero 401s.

---

## Test output

### Backend: `services\auth-service\venv\Scripts\python.exe scripts\api_smoke_search_interest.py`

This script registers 5 throwaway members (brides B1 and B2; grooms G1, G3, and an unapproved G2), runs every check below, then deletes them along with their interests and notifications. The search checks in (a) run as the real bride and groom demo accounts.

<details><summary>84/84 PASS (click to expand)</summary>

```
[PASS] a. bride search returns only grooms - 9 items
[PASS] a. bride search total == approved grooms in DB - 9 vs 9
[PASS] a. bride search excludes self
[PASS] a. unapproved groom never listed
[PASS] a. ?profile_type=bride is ignored
[PASS] a. groom search returns only brides - 8 items
[PASS] a. groom search excludes self
[PASS] b. filter religion narrows + includes match - 6 result(s)
[PASS] b. filter state narrows + includes match - 1 result(s)
[PASS] b. filter district narrows + includes match - 2 result(s)
[PASS] b. filter city alias narrows + includes match - 2 result(s)
[PASS] b. filter mother tongue narrows + includes match - 1 result(s)
[PASS] b. filter marital status narrows + includes match - 7 result(s)
[PASS] b. filter caste narrows + includes match - 1 result(s)
[PASS] b. filter education narrows + includes match - 1 result(s)
[PASS] b. filter occupation narrows + includes match - 1 result(s)
[PASS] b. filter rasi narrows + includes match - 1 result(s)
[PASS] b. filter nakshatra narrows + includes match - 1 result(s)
[PASS] b. age 30-34 includes 33yo, all within range
[PASS] b. height >= 178cm includes 180cm, excludes 5'7"
[PASS] b. height <= 172cm includes 5'7" (170cm), excludes 180cm
[PASS] b. combined filters AND together - 1
[PASS] b. pagination total stable across pages
[PASS] b. pagination page size + page number echoed
[PASS] b. pages are the right slices
[PASS] b. keyword never matches email
[PASS] b. keyword never matches phone
[PASS] b. keyword matches name
[PASS] b. keyword matches occupation
[PASS] b. /profiles/browse?search= no longer matches email - []
[PASS] b. /profiles/browse?search= no longer matches phone - []
[PASS] b. options come from visible profiles
[PASS] b. options exclude values only same-type profiles have
[PASS] c. opposite-type code -> 1
[PASS] c. code is case-insensitive
[PASS] c. same-type code -> 0
[PASS] c. own code -> 0
[PASS] c. unapproved code -> 0
[PASS] d. send with no body -> 201
[PASS] d. empty message stored as server default
[PASS] d. default message persisted in approval_db
[PASS] d. 501-char message -> 422 - 422
[PASS] d. custom message -> 201
[PASS] d. custom message stored exactly (trimmed)
[PASS] e. unapproved target -> 4xx - 404
[PASS] e. re-send while pending -> 409
[PASS] e. reverse send while pending -> 409
[PASS] e. same-type target -> 4xx - 422 {"error":{"code":"VALIDATION_ERROR","message":"You can only send interests to groom profiles"}}
[PASS] e. own profile target -> 4xx - 422 {"error":{"code":"VALIDATION_ERROR","message":"You cannot send an interest to your own profile"}}
[PASS] f. receiver's received list has it
[PASS] f. ...with the message
[PASS] f. ...with sender card data
[PASS] f. sender's sent list has both
[PASS] f. sent list direction
[PASS] f. search card shows pending/sent
[PASS] f. receiver's search card shows pending/received
[PASS] i. receiver cannot withdraw -> 403
[PASS] i. sender withdraws pending -> 200 withdrawn
[PASS] i. withdraw again -> 409
[PASS] i. re-send after withdraw -> pending, same row
[PASS] g. receiver accepts -> accepted
[PASS] i. cannot withdraw an accepted interest -> 409
[PASS] g. accepted on sender side
[PASS] g. accepted on receiver side
[PASS] g. bride search shows interest_status=accepted + user_id
[PASS] g. profile unlocked for sender
[PASS] g. profile unlocked for receiver
[PASS] e. send while accepted -> 409
[PASS] h. groom -> bride send -> 201
[PASS] h. bride declines -> declined
[PASS] h. groom sees Declined
[PASS] h. groom can re-send after decline -> pending
[PASS] h. still exactly one row for the pair - [<Record id=UUID('b164b24f-…') status='pending' message='Second try'>]
[PASS] h. the decliner can send the other way -> same row, flipped
[PASS] j. forged sender_user_id -> 403 - 403 {"detail":"You can only send an interest as yourself"}
[PASS] j. list someone else's interests -> 403 - 403 {"detail":"You can only list your own profile's interests"}
[PASS] j. list own interests -> 200
[PASS] j. status of someone else's pair -> 403 - 403
[PASS] k. receiver notified on send
[PASS] k. sender notified on accept
[PASS] k. sender notified on decline
[PASS] k. in-app feed (/notifications/me) shows it
[PASS] cleanup: removed 5 test members and their interests/notifications
[PASS] cleanup: demo bride<->groom interest state untouched

ALL PASS
```
</details>

`scripts/api_smoke_m03.py` (the existing discovery test, re-run as a regression check): `RESULT: ALL PASS` (32 checks). That script leaves throwaway "Disc …" profiles behind by design. I deleted the ones my runs created; the older ones were already there and I left them alone.

### Frontend

```
npx tsc --noEmit   -> no output (clean)
npx vitest run     -> Test Files  4 passed (4) | Tests  28 passed (28)
```

#### Lint

`npm run lint` reports `✖ 24 problems (15 errors, 9 warnings)` across 17 files, all from code that was already in the working tree (admin pages, LoginCard, auth store, `test_dev_login*.js`, …). **None of the files added here has a lint problem.** Of the files I edited, only `app/dashboard/messages/page.tsx` appears, with one error at line 226. That's the `?conversation=` effect that was already there. My `?with=` addition in the same file is lint-clean.

### Browser E2E (Google Chrome)

The test ran in real Chrome (Playwright `channel: "chrome"`, headless). The bride and groom each had their own isolated browser context, equivalent to a normal window plus an incognito one. There was also a separate 375×812 mobile context. To reproduce:

```
services\auth-service\venv\Scripts\python.exe scripts\e2e_search_interest_fixtures.py setup
set NODE_PATH=<folder where `npm i playwright` was run>\node_modules
node scripts\e2e_search_interest.cjs
services\auth-service\venv\Scripts\python.exe scripts\e2e_search_interest_fixtures.py cleanup
```

- `setup` adds 6 approved throwaway grooms so the bride's results run to a second page.
- `reset-pair` runs between the two directions of the test.
- `cleanup` removes everything the run created.

Playwright isn't a project dependency; I installed it in a temporary folder.

<details><summary>44/44 PASS, 0 console errors, 0 failed network requests (click to expand)</summary>

```
[PASS] bride: search lists only grooms - 13 grooms
[PASS] bride: Basic search runs with the chosen filters
[PASS] bride: Basic results are Hindu, Tamil Nadu grooms
[PASS] bride: Groom is in the results
[PASS] clicking Groom's Send Interest does not navigate
[PASS] dialog pre-filled with the server default message
[PASS] dialog shows the recipient
[PASS] dialog counter tracks the edit
[PASS] send: 201 with the edited message - 201
[PASS] card flips to 'Interest Sent' (disabled) immediately
[PASS] dashboard shows the sent interest awaiting a reply
[PASS] groom: notification 'Bride sent you an interest'
[PASS] groom: Received shows Bride with the edited message
[PASS] groom: accept -> 200
[PASS] groom: Bride now under Accepted
[PASS] bride: search keeps filters from the URL after reload
[PASS] bride: API says interest_status=accepted
[PASS] bride: Groom card shows Connected · Message
[PASS] bride: Interests > Accepted lists Groom
[PASS] bride: profile unlocked (contact visible, no lock notice)
[PASS] bride: profile shows her message
[PASS] bride: Message opens the chat thread
demo pair interest cleared
[PASS] groom: search lists only brides - 6 brides
[PASS] clicking Bride's Send Interest does not navigate
[PASS] groom: dialog pre-filled with the default
[PASS] groom: sent unedited -> stored default message
[PASS] groom: Bride card shows Interest Sent
[PASS] bride: Received shows Groom with the default message
[PASS] bride: row now Declined
[PASS] groom: sees the interest as Declined
[PASS] groom: Bride card offers Send Interest again
[PASS] clicking Bride's Send Interest does not navigate
[PASS] groom: re-send -> pending, same interest row
[PASS] advanced: Active Filters stat = 3
[PASS] advanced: results match all 3 filters - Groom 5'9" (175 cm), Karthik Subramanian 5'9"
[PASS] advanced: Reset clears filters
[PASS] empty results state shown
[PASS] By ID: CMGDEMO001 -> exactly Groom
[PASS] By ID: own/same-type code -> No matching profile
[PASS] pagination: more than one page of grooms - 13 total
[PASS] pagination: page 2 shows the remainder
[PASS] pagination: browser Back returns to page 1
[PASS] mobile 375px: no horizontal scroll on Search - overflow 0px
[PASS] mobile 375px: no horizontal scroll on Interests - overflow 0px

44/44 checks passed

Console errors / failed network requests (0):
```
</details>

Two issues from earlier runs were fixed before this final run:
- The session-refresh race described above.
- A cramped Accept/Decline button layout on the Interests row.

One earlier run also logged a single unidentified 404 console error. It didn't recur in the final run.

### Screenshots: `docs/screenshots/search-interest/`

| # | Step | # | Step |
|---|---|---|---|
| 01 | Bride: search, only grooms | 14 | Groom: card → Interest Sent |
| 02 | Bride: Basic search results | 15 | Bride: Received, with the default message |
| 03 | Dialog pre-filled with default | 16 | Bride: declined |
| 04 | Dialog with edited message, counter | 17 | Groom: sees Declined |
| 05 | Card → "Interest Sent" + toast | 18 | Groom: re-sent |
| 06 | Groom: interest notification | 19 | Advanced filters applied (3 active) |
| 07 | Groom: Received, with Bride's message | 20 | Empty results |
| 08 | Groom: accepted | 21 | By ID: found |
| 09 | Bride: search card "Connected · Message" | 22 | By ID: no matching profile |
| 10 | Bride: Interests › Accepted | 23 | Pagination, page 2 |
| 11 | Bride: profile unlocked + her message | 24 | Mobile 375px: Search |
| 12 | Bride: chat opened from Message | 25 | Mobile: Send Interest dialog |
| 13 | Groom: search, only brides | 26 | Mobile: Interests › Received |

---

## Out of scope / known limitations

- **Saved Searches and Recently Searched** were hidden instead of built. They'd need a new table and API. No fake numbers are shown.
- **"Best match" sort** is ranked by the existing Python compatibility score. It scores up to 1,000 filtered matches per request, then paginates. "Newest" and "Recently active" paginate in SQL.
- **The height filter** parses the free-text `height` column: an explicit "NNN cm" if present, otherwise feet'inches. A profile whose height can't be parsed drops out only when a height filter is set.
- **Card photos** in search results and the Interests list follow the member's `show_photos_to` setting and unlock on an accepted interest. Individually approved photo-access requests are only reflected on the full profile page, the same as the existing dashboard cards.
- **Interest ownership in approval-service** is inferred from the interest rows, because that service has no profile table. Listing a profile that has no interests returns `[]` to anyone, which reveals nothing. There's still no staff or admin view of member interests.
- **Other Notifications tabs** (Match Updates, Membership, Profile Activity) are still demo fixtures, because nothing in the backend produces those notifications yet.
- **`lib/demo/matrimony-mock.ts`** stays, since 9 other pages still import it.
- **The smoke tests' district values** are set directly in the DB: `district` and `place` are admin-scope fields that members can't change through `PATCH /profiles/me`.
- **Nothing was committed.** The working tree already had a lot of uncommitted work, and these changes sit alongside it.
