# Apps Script (API only — no Sheet menu)

1. Open the finance Sheet → **Extensions → Apps Script**
2. Keep only:
   - **`Code.gs`** (from `apps_script/Code.gs` or Drive Scripts)
   - **`Api.gs`**
   - Optional: **`Setup.gs`**
3. **Delete `AppUi.gs`** if it still exists (old sidebar/menu UI)
4. Save
5. Set Config `ApiToken` (already set) → **Deploy → Web app** — see **DEPLOY_MOBILE.md**

There is no `Sudha Finance` menu anymore. Use the mobile web app.
