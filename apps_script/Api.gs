/**
 * Mobile / GitHub Pages API — deploy as Web App
 *
 * Deploy → New deployment → Web app
 *   Execute as: Me
 *   Who has access: Anyone
 *
 * Auth:
 *   1) Config ApiToken must match web/config.js token
 *   2) Google ID token (Sign in with Google) — email recorded as EnteredBy
 *   3) Optional Config AllowedEmails allowlist (comma-separated)
 *   4) Config AdminEmails — who can use Admin view / write actions
 *
 * Also set Config GoogleClientId to your OAuth Web client ID.
 */

function enrichUser_(user) {
  user = user || {};
  user.isAdmin = isAdminEmail_(user.email);
  return user;
}

function assertAdmin_(user) {
  if (!user || !user.isAdmin) {
    throw new Error('Admin access required. Add your email to Config AdminEmails.');
  }
}

function handleApiAction_(action, body, user) {
  body = body || {};
  if (action === 'dashboard') return getDashboardData();
  if (action === 'bootstrap') return getFormBootstrap();
  if (action === 'summary') {
    assertAdmin_(user);
    return { text: getMonthlySummaryText() };
  }
  if (action === 'me') return user;
  if (action === 'notices') return { notices: getNotices() };
  if (action === 'ledger') return { rows: getLedgerTable(body.limit || 50) };
  if (action === 'payment') {
    assertAdmin_(user);
    return savePayment(body);
  }
  if (action === 'expense') {
    assertAdmin_(user);
    return saveExpense(body);
  }
  throw new Error('Unknown action: ' + action);
}

function doGet(e) {
  try {
    e = e || {};
    var p = e.parameter || {};
    assertToken_(p.token);
    var user = enrichUser_(assertGoogleUser_(p.googleIdToken));
    var action = String(p.action || 'dashboard').toLowerCase();
    var result = handleApiAction_(action, p, user);
    return jsonOut_({ ok: true, data: result, user: user });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  try {
    var body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      body = e.parameter;
    }
    assertToken_(body.token);
    var user = enrichUser_(assertGoogleUser_(body.googleIdToken));
    body.enteredBy = user.email;
    body.enteredByName = user.name;

    var action = String(body.action || '').toLowerCase();
    var result = handleApiAction_(action, body, user);
    return jsonOut_({ ok: true, data: result, user: user });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err.message || err) });
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function assertToken_(token) {
  var cfg = getConfig_();
  var expected = String(cfg.ApiToken || '').trim();
  if (!expected) {
    throw new Error(
      'ApiToken not set. In Config sheet add Key=ApiToken and a long secret Value, or run setupApiToken().'
    );
  }
  if (String(token || '').trim() !== expected) {
    throw new Error('Invalid token');
  }
}

/**
 * Verify Google Identity Services ID token and optional email allowlist.
 * @return {{email:string, name:string}}
 */
function assertGoogleUser_(idToken) {
  if (!idToken) {
    throw new Error('Sign in with Google first.');
  }
  var cfg = getConfig_();
  var clientId = String(cfg.GoogleClientId || '').trim();
  if (!clientId) {
    throw new Error(
      'Config GoogleClientId is missing. Create an OAuth Web client and paste its Client ID into Config.'
    );
  }

  var url =
    'https://oauth2.googleapis.com/tokeninfo?id_token=' +
    encodeURIComponent(String(idToken));
  var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  if (resp.getResponseCode() !== 200) {
    throw new Error('Google sign-in expired or invalid. Sign in again.');
  }
  var info = JSON.parse(resp.getContentText());
  if (String(info.aud || '') !== clientId) {
    throw new Error('Google sign-in does not match this app (audience mismatch).');
  }
  var verified = info.email_verified === true || String(info.email_verified) === 'true';
  if (!verified) {
    throw new Error('Google email is not verified.');
  }
  var email = String(info.email || '')
    .trim()
    .toLowerCase();
  if (!email) {
    throw new Error('Google account has no email.');
  }

  var allowedRaw = String(cfg.AllowedEmails || '').trim();
  if (allowedRaw) {
    var allowed = parseEmailList_(allowedRaw);
    if (allowed.indexOf(email) < 0) {
      throw new Error('This Google account is not allowed: ' + email);
    }
  }

  return {
    email: email,
    name: String(info.name || info.given_name || '').trim()
  };
}

/**
 * One-time: creates a random ApiToken in Config.
 * Run from the editor, then open View → Logs (or Executions) to copy the token.
 * Do not use getUi().alert here — it often hangs when started from the script editor.
 */
function setupApiToken() {
  var token =
    'sudha-' +
    Utilities.getUuid().replace(/-/g, '').slice(0, 20);
  setConfig_('ApiToken', token);
  Logger.log('ApiToken saved. Copy this into web/config.js → token:');
  Logger.log(token);
  return token;
}

/**
 * Run once from the Apps Script editor (Run ▶) and click Allow
 * so UrlFetchApp can verify Google ID tokens.
 */
function authorizeExternalRequest() {
  var resp = UrlFetchApp.fetch('https://www.google.com', {
    muteHttpExceptions: true,
    followRedirects: true
  });
  Logger.log('External request OK. HTTP ' + resp.getResponseCode());
  return true;
}

/**
 * Helper: set GoogleClientId + AllowedEmails from the script editor.
 * Example:
 *   setupGoogleAuth('123456789-abc.apps.googleusercontent.com', 'you@gmail.com,other@gmail.com')
 */
function setupGoogleAuth(clientId, allowedEmailsCsv) {
  if (!clientId) throw new Error('Pass the OAuth Web Client ID.');
  setConfig_('GoogleClientId', String(clientId).trim());
  if (allowedEmailsCsv != null && String(allowedEmailsCsv).trim()) {
    setConfig_('AllowedEmails', String(allowedEmailsCsv).trim());
  }
  Logger.log('GoogleClientId saved.');
  Logger.log('AllowedEmails: ' + String(getConfig_().AllowedEmails || '(any verified Google email)'));
  return true;
}
