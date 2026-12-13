# Mobile app (GitHub Pages + Apps Script API)

Phone-friendly UI. Google Sheet stays the database.

```
Phone → GitHub Pages (web/) → Google Sign-In → Apps Script Web App API → Sheet
```

## 1. Add API script to the Sheet

In your finance Sheet:

1. **Extensions → Apps Script**
2. Keep **`Code.gs`** + **`Api.gs`** (paste from `apps_script/` or Drive Scripts)
3. **Delete `AppUi.gs`** if present (old Sheet menu/sidebar — not used)
4. Save

Sheet menus are intentionally gone; the phone web app is the UI.

## 2. Create API token

In Apps Script: select function **`setupApiToken`** → **Run** → Allow permissions.  
Copy the token shown (also stored in Sheet **Config** as `ApiToken`).

## 3. Deploy Web App (this is the API host — Google runs it)

1. **Deploy → New deployment**
2. Type: **Web app**
3. Description: `Sudha mobile API`
4. **Execute as:** Me
5. **Who has access:** Anyone
6. **Deploy** → copy the **Web app URL** (`…/exec`)

If you change `Api.gs` / `Code.gs` later: **Deploy → Manage deployments → Edit (pencil) → New version → Deploy**.

## 4. Google Sign-In (OAuth Web Client)

1. Open [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials)
2. Select or create a project
3. **Configure consent screen** (External is fine) → add yourself as a test user if the app is in Testing
4. **Create credentials → OAuth client ID → Web application**
5. Authorized JavaScript origins:
   - `https://navenduduari.github.io`
   - `http://localhost:8080` (local preview)
6. Copy the **Client ID** (`….apps.googleusercontent.com`)

### Sheet Config rows

| Key | Value |
|-----|--------|
| `GoogleClientId` | the Client ID from above |
| `AllowedEmails` | optional — who may Google sign-in (admins); ignored for Member reads |
| `AdminEmails` | who can use **Admin** view / record payment & expense |
| `OpeningBalance` | Bank cash seed (₹) before ledger CREDITS/DEBITS — set on treasurer handover |
| `BillingStartMonth` | `yyyy-MM` first month for **new** dues (set to takeover month, e.g. `2026-12`). App generates months through **today** — no **Months** sheet |

### Handover (new treasurer)

Set these once in the Sheet (no Admin web UI):

1. **Config `OpeningBalance`** = current bank / society cash (₹).
2. **Config `BillingStartMonth`** = the month you take over (`yyyy-MM`). Fresh monthly dues start here.
3. **Owners column F `OpeningArrears`** = ₹ each flat already owed *before* that month (0 if clear). Outstanding in the app = OpeningArrears + unpaid months from BillingStartMonth → today.

When someone pays old catch-up: record payment(s) for the right **For month**, and/or lower that flat’s `OpeningArrears` on Owners after a lump settlement.

Or in Apps Script run:

```js
setupGoogleAuth('YOUR_CLIENT_ID.apps.googleusercontent.com', 'you@gmail.com')
```

Then add Config row `AdminEmails` = `you@gmail.com` (treasurer emails).

**Member** home / ledger / notices need **no Google login** (ApiToken in the web app only).  
**Admin** needs Google Sign-In + `AdminEmails`.  
If `AllowedEmails` is set, it only applies when signing in with Google.  
If `AdminEmails` is blank, nobody gets Admin (Member-only).

### Notices & polls

Sheets **`Notices`** and **`Votes`** are auto-created by the API.

- **Admin → Post a notice**: plain announcement, or fill ≥2 options to make a **poll**.
- After post: **Send on WhatsApp** (Admin only) with announce text.
- Admin board: **Share on WhatsApp** (notice text or live poll results).
- **Member** board: view + vote by picking **flat** + option (one vote per flat; changing choice updates). No WhatsApp on Member.

## 5. Configure the web UI

```bash
cp web/config.example.js web/config.js
```

```js
window.SUDHA_CONFIG = {
  apiUrl: "https://script.google.com/macros/s/XXXX/exec",
  token: "sudha-…",
  googleClientId: "….apps.googleusercontent.com",
};
```

GitHub Pages secrets (this repo):

- `SUDHA_API_URL`
- `SUDHA_API_TOKEN`
- `SUDHA_GOOGLE_CLIENT_ID`

## 6. Everyday (mobile)

1. Open the Pages URL — **Member** overview loads with no login  
2. Bottom nav: **Home** / **Ledger** / **Settings**  
3. Treasurers: **Settings → Sign in with Google**, then switch to **Admin** (email must be in `AdminEmails`)  
4. Admin: record payment / expense / notice or poll / WhatsApp summary (**Send on WhatsApp**)  
5. Member: account overview, notice board (vote on polls by flat), defaulters  
6. Photos upload to Drive **Bills**; Google email saved in Ledger **EnteredBy**

### Month filters (generated list)

- Billing months = Config **`BillingStartMonth`** → calendar month (Asia/Kolkata). No Months sheet.
- **Home** (Admin + Member): **In / out for month** select filters only collections/expenses for that month. Bank balance and defaulters stay all-time / full arrears.
- Default home/summary month = **calendar today** (`yyyy-MM`). Choice is kept in `sessionStorage` for the session.
- **WhatsApp summary**: Admin picks **Summary month**; text/arrears use months through that selection.
- Payment **For month** dropdown uses the same generated list (past months allowed); pay **date** stays today (read-only).

After changing `Code.gs` / `Api.gs`, always **Deploy → Manage deployments → New version**.

### UrlFetch / Google sign-in permission

If the app errors with `script.external_request` / `UrlFetchApp.fetch`:

1. In Apps Script, open **Project settings** (gear) → check **Show "appsscript.json" manifest**
2. Ensure `appsscript.json` includes scope `https://www.googleapis.com/auth/script.external_request` (see `apps_script/appsscript.json`)
3. Select function **`authorizeExternalRequest`** → **Run** → **Allow** / Review permissions
4. **Deploy → Manage deployments → New version** again

## Local preview

```bash
cd web
python3 -m http.server 8080
# open http://localhost:8080
```

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| “Not configured” banner | Fill `config.js` / GitHub secrets |
| Sign-in button missing | Set `googleClientId`; allow origin `https://navenduduari.github.io` |
| Audience mismatch | Config `GoogleClientId` must match web `googleClientId` |
| Account not allowed | Add email to Config `AllowedEmails` |
| Invalid token | Match Config `ApiToken` |
| Bad API response | Redeploy Web App as **Anyone**; use `/exec` URL not `/dev` |
| Sheet not updating | Web App must be bound to the finance spreadsheet project |
