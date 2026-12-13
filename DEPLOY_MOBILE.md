# Mobile app (GitHub Pages + Apps Script API)

Phone-friendly UI. Google Sheet stays the database.

```
Phone → GitHub Pages (web/) → Apps Script Web App API → Sheet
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

## 4. Configure the web UI

```bash
cp web/config.example.js web/config.js
```

Edit `web/config.js`:

```js
window.SUDHA_CONFIG = {
  apiUrl: "https://script.google.com/macros/s/XXXX/exec",
  token: "sudha-…",
};
```

## 5. Host on GitHub Pages

1. Create a GitHub repo (public is fine if you keep `config.js` private — see note below)
2. Push the `web/` folder contents to the repo root **or** set Pages source to `/web`
3. Settings → Pages → Deploy from branch → `main` / `/` (or `/web`)
4. Open `https://<you>.github.io/<repo>/` on your phone

### Token safety

- Prefer a **private** GitHub repo, **or**
- Don’t commit `config.js` (it’s in `.gitignore`); set config only on the machine that builds, **or**
- Enter token once on the phone and store in `localStorage` (can add later)

## 6. Everyday (mobile)

1. Open the Pages URL  
2. **Record a payment** (optional UPI screenshot) / **Record an expense** (bill photo) / **Monthly summary**  
3. Photos upload to Drive **Bills** and the link is stored on the Ledger row  
4. **Copy for WhatsApp** → paste in the group  

After changing `Code.gs`, always **Deploy → Manage deployments → New version**.  

## Local preview

```bash
cd web
python3 -m http.server 8080
# open http://localhost:8080
```

(API calls still need a deployed Web App URL + token.)

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| “Not configured” banner | Fill `config.js` |
| Invalid token | Match Config `ApiToken` / re-run `setupApiToken` |
| Bad API response | Redeploy Web App as **Anyone**; use `/exec` URL not `/dev` |
| CORS / blocked | Confirm POST uses `text/plain` (already in `app.js`); try Chrome; redeploy |
| Sheet not updating | Web App must be bound to the finance spreadsheet project |
