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

Open the GitHub Pages URL → **Sign in with Google** → Record payment / expense / summary → Copy → WhatsApp.

Live site: https://navenduduari.github.io/sudha-apartment-finance/

Each save stores your Google email in Ledger **EnteredBy**.
