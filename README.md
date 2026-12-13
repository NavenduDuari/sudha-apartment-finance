# Sudha Apartment — Finance

**Google Sheet = database.** **Mobile web app = day-to-day UI.**

## Links

- Drive folder: https://drive.google.com/drive/folders/18gM6rZsvsaHGOdo8DF-iAAlWkQXpFCU2
- Sheet: https://docs.google.com/spreadsheets/d/1n8Oa-URLcHJ5TjLIrKSGY1mwqGTdle3Mv5kYGbxBs7U/edit

## Apps Script files (Sheet project)

| File | Keep? | Role |
|------|-------|------|
| `Code.gs` | Yes | Ledger logic (save payment/expense, dashboard, summary) |
| `Api.gs` | Yes | Web App API for the phone UI |
| `Setup.gs` | Optional | Rebuild Home / show-hide tabs |
| `AppUi.gs` | **Removed** | Old Sheet menu/sidebar — not used on mobile |

## Setup

→ **[DEPLOY_MOBILE.md](DEPLOY_MOBILE.md)**

## Everyday

Open https://navenduduari.github.io/sudha-apartment-finance/

- **Member** (no login): balance, notices/polls (vote by flat), defaulters, ledger  
- **Admin** (Google Sign-In + Config `AdminEmails`): payment / expense / notice or poll / summary + WhatsApp share  
- Bottom nav: Home · Ledger · Settings  

Admin saves store your Google email in Ledger **EnteredBy**.
