/**
 * Mobile / GitHub Pages API — deploy as Web App
 *
 * Deploy → New deployment → Web app
 *   Execute as: Me
 *   Who has access: Anyone
 *
 * Then paste the /exec URL into web/config.js
 *
 * Auth: Config sheet key "ApiToken" must match the token sent by the web app.
 * Set ApiToken once: edit Config sheet, or run setupApiToken from the script editor.
 */

function doGet(e) {
  try {
    e = e || {};
    var p = e.parameter || {};
    assertToken_(p.token);
    var action = String(p.action || 'dashboard').toLowerCase();
    var result;
    if (action === 'dashboard') result = getDashboardData();
    else if (action === 'bootstrap') result = getFormBootstrap();
    else if (action === 'summary') result = { text: getMonthlySummaryText() };
    else throw new Error('Unknown action: ' + action);
    return jsonOut_({ ok: true, data: result });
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
    var action = String(body.action || '').toLowerCase();
    var result;
    if (action === 'payment') result = savePayment(body);
    else if (action === 'expense') result = saveExpense(body);
    else if (action === 'summary') result = { text: getMonthlySummaryText() };
    else if (action === 'dashboard') result = getDashboardData();
    else if (action === 'bootstrap') result = getFormBootstrap();
    else throw new Error('Unknown action: ' + action);
    return jsonOut_({ ok: true, data: result });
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
