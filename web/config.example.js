// Copy to config.js and fill in after deploying the Apps Script Web App.
// config.js is gitignored — do not commit your token.

window.SUDHA_CONFIG = {
  // Deploy → Web app → copy the /exec URL
  apiUrl: "PASTE_APPS_SCRIPT_WEB_APP_URL_HERE",
  // From Config sheet ApiToken, or run setupApiToken() in Apps Script
  token: "PASTE_API_TOKEN_HERE",
  // Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Web client
  googleClientId: "PASTE_GOOGLE_OAUTH_WEB_CLIENT_ID.apps.googleusercontent.com",
  // Optional: open WhatsApp to a specific number (country code, digits only).
  // Leave blank to pick any chat/group after Send on WhatsApp.
  // whatsappPhone: "9198XXXXXXXX",
};
