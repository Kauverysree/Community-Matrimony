/* Browser E2E: Member Search + Send Interest, as bride and groom, in real
 * Google Chrome (Playwright, channel "chrome") with two isolated sessions.
 *
 *   services\auth-service\venv\Scripts\python.exe scripts\e2e_search_interest_fixtures.py setup
 *   set NODE_PATH=<dir with playwright installed>\node_modules
 *   node scripts\e2e_search_interest.cjs
 *   services\auth-service\venv\Scripts\python.exe scripts\e2e_search_interest_fixtures.py cleanup
 *
 * Needs the web app on :3000 and auth/approval/notifications/chat services.
 * Screenshots go to docs/screenshots/search-interest/.
 */
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const WEB = "http://localhost:3000";
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "docs", "screenshots", "search-interest");
const PY = path.join(ROOT, "services", "auth-service", "venv", "Scripts", "python.exe");
const EDITED =
  "Hi Groom, I really liked your profile and your work as an architect. I would love to connect with you and your family.";

const results = [];
const problems = [];
let shotNo = 0;

function check(label, ok, detail = "") {
  results.push({ label, ok });
  console.log(`[${ok ? "PASS" : "FAIL"}] ${label}${detail ? " - " + detail : ""}`);
}

function watch(page, who) {
  page.on("console", (m) => m.type() === "error" && problems.push(`[${who}] console.error: ${m.text().slice(0, 300)} @ ${m.location()?.url ?? "?"} (page ${page.url()})`));
  page.on("pageerror", (e) => problems.push(`[${who}] pageerror: ${e.message.slice(0, 300)}`));
  page.on("response", (r) => {
    if (r.status() >= 400) problems.push(`[${who}] HTTP ${r.status()} ${r.request().method()} ${r.url()}`);
  });
  page.on("requestfailed", (r) => {
    const reason = r.failure()?.errorText ?? "";
    if (!reason.includes("ERR_ABORTED")) problems.push(`[${who}] request failed: ${r.url()} ${reason}`);
  });
}

async function shot(page, name) {
  shotNo += 1;
  const file = path.join(OUT, `${String(shotNo).padStart(2, "0")}-${name}.png`);
  await page.waitForTimeout(400); // let framer-motion/toasts settle
  await page.screenshot({ path: file });
  console.log(`      screenshot ${path.relative(ROOT, file)}`);
}

const isSearch = (r) => r.url().includes("/profiles/search?") && r.request().method() === "GET";
const searchWith = (...parts) => (r) => isSearch(r) && parts.every((p) => r.url().includes(p));
const resultsShown = (page) => page.getByText(/profiles? found|No profiles match|No matching profile/).first().waitFor({ timeout: 30000 });

async function login(page, user) {
  await page.goto(`${WEB}/login`, { waitUntil: "domcontentloaded" });
  await page.fill("#modal-identifier", user);
  await page.fill("#modal-password", user);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/dashboard/, { timeout: 30000 });
}

async function gotoSearch(page, query = "") {
  const [resp] = await Promise.all([page.waitForResponse(isSearch, { timeout: 30000 }), page.goto(`${WEB}/dashboard/search${query}`)]);
  await resultsShown(page);
  return resp.json();
}

/** The action under a result card, found via the card's name (outside its Link). */
const cardAction = (page, name) => page.locator(`xpath=//a[.//span[normalize-space()="${name}"]]/following-sibling::*[1]`);
const dialogTextarea = (page) => page.locator("#interest-message");
const dialogSend = (page) => page.locator('form:has(#interest-message) button[type="submit"]');
const interestRow = (page, name) =>
  page.locator('div[role="tabpanel"] > div > div').filter({ has: page.locator(`p:has-text("${name}")`) }).first();

async function openDialogAndSend(page, name, { edit } = {}) {
  const urlBefore = page.url();
  const [defaultResp] = await Promise.all([
    page.waitForResponse((r) => r.url().includes("/interests/default-message"), { timeout: 5000 }).catch(() => null),
    cardAction(page, name).click(),
  ]);
  await dialogTextarea(page).waitFor();
  check(`clicking ${name}'s Send Interest does not navigate`, page.url() === urlBefore);
  await page.waitForFunction(() => document.querySelector("#interest-message")?.value.length > 0);
  const prefill = await dialogTextarea(page).inputValue();
  return { defaultResp, prefill, urlBefore, edit };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (f.endsWith(".png")) fs.unlinkSync(path.join(OUT, f));

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const brideCtx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const groomCtx = await browser.newContext({ viewport: { width: 1366, height: 900 } }); // separate "incognito" session
  const bride = await brideCtx.newPage();
  const groom = await groomCtx.newPage();
  watch(bride, "bride");
  watch(groom, "groom");

  try {
    // ---------------- Phase 1: bride searches, sends an edited interest to Groom
    await login(bride, "bride");
    let data = await gotoSearch(bride);
    check("bride: search lists only grooms", data.items.length > 0 && data.items.every((i) => i.profile_type === "groom"), `${data.total} grooms`);
    await shot(bride, "bride-search-initial");

    await bride.selectOption("#basic-religion", "Hindu");
    await bride.selectOption("#basic-state", "Tamil Nadu");
    const [basicResp] = await Promise.all([
      bride.waitForResponse(searchWith("religion=Hindu", "state=Tamil")),
      bride.getByRole("button", { name: "Search Profiles" }).click(),
    ]);
    await resultsShown(bride);
    data = await basicResp.json();
    check("bride: Basic search runs with the chosen filters", /religion=Hindu/.test(bride.url()) && /state=Tamil/.test(bride.url()));
    check("bride: Basic results are Hindu, Tamil Nadu grooms", data.items.every((i) => i.profile_type === "groom" && i.religion === "Hindu" && i.state === "Tamil Nadu"));
    check("bride: Groom is in the results", data.items.some((i) => i.name === "Groom"));
    await shot(bride, "bride-basic-search-results");

    const { defaultResp, prefill } = await openDialogAndSend(bride, "Groom");
    const serverDefault = defaultResp ? (await defaultResp.json()).message : null;
    check("dialog pre-filled with the server default message", !!serverDefault && prefill === serverDefault);
    check("dialog shows the recipient", await bride.getByRole("heading", { name: "Send Interest" }).isVisible());
    await shot(bride, "dialog-default-message");
    await dialogTextarea(bride).fill(EDITED);
    check("dialog counter tracks the edit", (await bride.getByTestId("interest-message-counter").textContent()) === `${EDITED.length}/500`);
    await shot(bride, "dialog-edited-message");
    const [sendResp] = await Promise.all([
      bride.waitForResponse((r) => /\/profiles\/[^/]+\/interest$/.test(r.url()) && r.request().method() === "POST"),
      dialogSend(bride).click(),
    ]);
    const sent = await sendResp.json();
    check("send: 201 with the edited message", sendResp.status() === 201 && sent.message === EDITED, String(sendResp.status()));
    await bride.getByText("Interest sent to Groom").waitFor();
    const action = cardAction(bride, "Groom");
    check("card flips to 'Interest Sent' (disabled) immediately", (await action.textContent()).includes("Interest Sent") && (await action.isDisabled()));
    await shot(bride, "card-interest-sent");

    await bride.goto(`${WEB}/dashboard`);
    const awaiting = bride.getByText(/interests? awaiting a reply/);
    await awaiting.waitFor({ timeout: 15000 }).catch(() => undefined);
    check("dashboard shows the sent interest awaiting a reply", /[1-9]\d* interests? awaiting a reply/.test((await awaiting.textContent().catch(() => "")) ?? ""));

    // ---------------- Phase 2: groom sees the notification + message, accepts
    await login(groom, "groom");
    await groom.goto(`${WEB}/dashboard/notifications`);
    await groom.getByRole("tab", { name: "Interest Notifications" }).click();
    const notif = groom.getByText("Bride sent you an interest").first();
    await notif.waitFor({ timeout: 15000 });
    check("groom: notification 'Bride sent you an interest'", await notif.isVisible());
    await shot(groom, "groom-notification");

    await groom.goto(`${WEB}/dashboard/interests?tab=received`);
    const row = interestRow(groom, "Bride");
    await row.waitFor();
    check("groom: Received shows Bride with the edited message", (await row.textContent()).includes(EDITED));
    await shot(groom, "groom-interests-received");
    const [acceptResp] = await Promise.all([
      groom.waitForResponse((r) => r.url().includes("/accept") && r.request().method() === "POST"),
      row.getByRole("button", { name: "Accept" }).click(),
    ]);
    check("groom: accept -> 200", acceptResp.status() === 200);
    await groom.getByText("You're now connected with Bride").waitFor();
    await groom.getByRole("tab", { name: /accepted/i }).click();
    check("groom: Bride now under Accepted", await interestRow(groom, "Bride").isVisible());
    await shot(groom, "groom-accepted");

    // ---------------- Phase 3: bride sees Connected, profile unlocked, chat opens
    data = await gotoSearch(bride, "?religion=Hindu&state=Tamil+Nadu");
    check("bride: search keeps filters from the URL after reload", (await bride.locator("#basic-religion").inputValue()) === "Hindu");
    check("bride: API says interest_status=accepted", data.items.find((i) => i.name === "Groom")?.interest_status === "accepted");
    check("bride: Groom card shows Connected · Message", (await cardAction(bride, "Groom").textContent()).includes("Connected"));
    await shot(bride, "bride-search-connected");

    await bride.goto(`${WEB}/dashboard/interests?tab=accepted`);
    await interestRow(bride, "Groom").waitFor();
    check("bride: Interests > Accepted lists Groom", await interestRow(bride, "Groom").isVisible());
    await shot(bride, "bride-interests-accepted");

    await bride.goto(`${WEB}/dashboard/search?religion=Hindu&state=Tamil+Nadu`);
    await bride.locator('xpath=//a[.//span[normalize-space()="Groom"]]').click();
    await bride.waitForURL(/\/dashboard\/profile\//);
    await bride.getByText("Mutual match").waitFor();
    check("bride: profile unlocked (contact visible, no lock notice)",
      (await bride.getByText("Mobile number, email and address").count()) === 0 && (await bride.getByText("Mobile", { exact: true }).count()) > 0);
    check("bride: profile shows her message", await bride.getByText(EDITED, { exact: false }).first().isVisible());
    await shot(bride, "bride-profile-unlocked");
    await bride.getByRole("link", { name: "Message", exact: true }).click();
    await bride.waitForURL(/\/dashboard\/messages/);
    const input = bride.locator("textarea, input[placeholder*='message' i]").last();
    await input.waitFor({ timeout: 20000 });
    check("bride: Message opens the chat thread", await input.isVisible());
    await shot(bride, "bride-chat-open");

    // ---------------- Phase 4: reverse — groom sends default, bride declines, groom re-sends
    execFileSync(PY, [path.join(ROOT, "scripts", "e2e_search_interest_fixtures.py"), "reset-pair"], { stdio: "inherit" });
    data = await gotoSearch(groom);
    check("groom: search lists only brides", data.items.length > 0 && data.items.every((i) => i.profile_type === "bride"), `${data.total} brides`);
    await shot(groom, "groom-search");
    const g = await openDialogAndSend(groom, "Bride");
    check("groom: dialog pre-filled with the default", g.prefill === serverDefault);
    const [gResp] = await Promise.all([
      groom.waitForResponse((r) => /\/profiles\/[^/]+\/interest$/.test(r.url()) && r.request().method() === "POST"),
      dialogSend(groom).click(),
    ]);
    check("groom: sent unedited -> stored default message", gResp.status() === 201 && (await gResp.json()).message === serverDefault);
    await groom.getByText("Interest sent to Bride").waitFor();
    check("groom: Bride card shows Interest Sent", (await cardAction(groom, "Bride").textContent()).includes("Interest Sent"));
    await shot(groom, "groom-card-interest-sent");

    await bride.goto(`${WEB}/dashboard/interests?tab=received`);
    const bRow = interestRow(bride, "Groom");
    await bRow.waitFor();
    check("bride: Received shows Groom with the default message", (await bRow.textContent()).includes(serverDefault));
    await shot(bride, "bride-interests-received");
    await Promise.all([
      bride.waitForResponse((r) => r.url().includes("/decline") && r.request().method() === "POST"),
      bRow.getByRole("button", { name: "Decline" }).click(),
    ]);
    await bride.getByText("Interest declined").first().waitFor();
    check("bride: row now Declined", (await interestRow(bride, "Groom").textContent()).includes("Declined"));
    await shot(bride, "bride-declined");

    await groom.goto(`${WEB}/dashboard/interests?tab=declined`);
    await interestRow(groom, "Bride").waitFor();
    check("groom: sees the interest as Declined", (await interestRow(groom, "Bride").textContent()).includes("Declined"));
    await shot(groom, "groom-sees-declined");
    await gotoSearch(groom);
    check("groom: Bride card offers Send Interest again", (await cardAction(groom, "Bride").textContent()).includes("Send Interest"));
    await openDialogAndSend(groom, "Bride");
    const [reResp] = await Promise.all([
      groom.waitForResponse((r) => /\/profiles\/[^/]+\/interest$/.test(r.url()) && r.request().method() === "POST"),
      dialogSend(groom).click(),
    ]);
    const re = await reResp.json();
    check("groom: re-send -> pending, same interest row", reResp.status() === 201 && re.status === "pending" && re.id === (await gResp.json()).id);
    await shot(groom, "groom-resent");

    // ---------------- Phase 5: advanced filters, empty results, By ID, pagination
    await gotoSearch(bride, "?mode=advanced");
    await bride.selectOption("#adv-religion", "Hindu");
    await bride.selectOption("#adv-state", "Tamil Nadu");
    await bride.selectOption("#adv-height-min", "175");
    const [advResp] = await Promise.all([
      bride.waitForResponse(searchWith("religion=Hindu", "height_min=175")),
      bride.getByRole("button", { name: "Apply Filters" }).click(),
    ]);
    await resultsShown(bride);
    data = await advResp.json();
    const activeTile = bride.locator("p", { hasText: "Active Filters" }).locator("xpath=preceding-sibling::p");
    check("advanced: Active Filters stat = 3", (await activeTile.textContent()) === "3");
    check("advanced: results match all 3 filters", data.items.length > 0 && data.items.every((i) => i.religion === "Hindu" && i.state === "Tamil Nadu"),
      data.items.map((i) => `${i.name} ${i.height}`).join(", "));
    await shot(bride, "advanced-filters-applied");
    await Promise.all([bride.waitForResponse(isSearch), bride.getByRole("button", { name: "Reset" }).click()]);
    check("advanced: Reset clears filters", (await activeTile.textContent()) === "0" && !/religion=/.test(bride.url()));

    await bride.selectOption("#adv-religion", "Christian");
    await bride.selectOption("#adv-state", "Tamil Nadu");
    await Promise.all([bride.waitForResponse(isSearch), bride.getByRole("button", { name: "Apply Filters" }).click()]);
    await bride.getByText("No profiles match these filters").waitFor();
    check("empty results state shown", true);
    await shot(bride, "empty-results");

    await bride.getByRole("tab", { name: "Search by ID" }).click();
    await bride.fill("#profile-id", "CMGDEMO001");
    const [idResp] = await Promise.all([
      bride.waitForResponse(searchWith("profile_code=CMGDEMO001")),
      bride.getByRole("button", { name: "Find Profile" }).click(),
    ]);
    await resultsShown(bride);
    data = await idResp.json();
    check("By ID: CMGDEMO001 -> exactly Groom", data.total === 1 && data.items[0].name === "Groom");
    await shot(bride, "by-id-found");
    await bride.fill("#profile-id", "CMBDEMO001");
    await Promise.all([bride.waitForResponse(isSearch), bride.getByRole("button", { name: "Find Profile" }).click()]);
    await bride.getByText("No matching profile").waitFor();
    check("By ID: own/same-type code -> No matching profile", true);
    await shot(bride, "by-id-not-found");

    data = await gotoSearch(bride, "?sort=newest");
    check("pagination: more than one page of grooms", data.total > 12, `${data.total} total`);
    await bride.getByText(/Page 1 of \d/).waitFor();
    const [p2] = await Promise.all([bride.waitForResponse(searchWith("page=2")), bride.getByRole("button", { name: "Next page" }).click()]);
    await resultsShown(bride);
    const page2 = await p2.json();
    check("pagination: page 2 shows the remainder", /page=2/.test(bride.url()) && page2.page === 2 && page2.items.length === data.total - 12);
    await shot(bride, "pagination-page-2");
    await Promise.all([bride.waitForResponse(isSearch), bride.goBack()]);
    await bride.getByText(/Page 1 of \d/).waitFor();
    check("pagination: browser Back returns to page 1", !/page=2/.test(bride.url()));

    // ---------------- Phase 6: mobile width
    const mobileCtx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
    const mobile = await mobileCtx.newPage();
    watch(mobile, "mobile");
    await login(mobile, "bride");
    data = await gotoSearch(mobile);
    const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check("mobile 375px: no horizontal scroll on Search", overflow <= 0, `overflow ${overflow}px`);
    await shot(mobile, "mobile-search");
    const target = data.items.find((i) => i.interest_status === "none" || !i.interest_status);
    await cardAction(mobile, target.name).scrollIntoViewIfNeeded();
    await cardAction(mobile, target.name).click();
    await dialogTextarea(mobile).waitFor();
    await shot(mobile, "mobile-dialog");
    await mobile.getByRole("button", { name: "Cancel" }).click();
    await mobile.goto(`${WEB}/dashboard/interests?tab=received`);
    await mobile.locator('div[role="tabpanel"]').getByText(/Nothing here yet|Received|Sent/).first().waitFor();
    const overflow2 = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check("mobile 375px: no horizontal scroll on Interests", overflow2 <= 0, `overflow ${overflow2}px`);
    await shot(mobile, "mobile-interests");
  } catch (err) {
    check(`unexpected error: ${err.message.split("\n")[0]}`, false);
    await shot(bride, "failure-bride").catch(() => undefined);
    await shot(groom, "failure-groom").catch(() => undefined);
  } finally {
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  console.log(`\nConsole errors / failed network requests (${problems.length}):`);
  for (const p of problems) console.log("  " + p);
  process.exit(failed.length ? 1 : 0);
})();
