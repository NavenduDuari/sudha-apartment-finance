/**
 * Sudha Apartment Finance — core ledger logic for the Web App API.
 * UI lives in web/ (GitHub Pages). Sheet is the database only.
 */

var SOCIETY_NAME = 'Sudha Apartment';
var LEDGER_SHEET = 'Ledger';
var OWNERS_SHEET = 'Owners';
var CONFIG_SHEET = 'Config';
var WHO_SHEET = 'WhoOwes';
var HOME_SHEET = 'Home';
var WA_SHEET = 'WA_Drafts';
var NOTICES_SHEET = 'Notices';

function parseEmailList_(raw) {
  return String(raw || '')
    .split(/[,;]+/)
    .map(function (s) {
      return String(s || '')
        .trim()
        .toLowerCase();
    })
    .filter(function (s) {
      return !!s;
    });
}

/** True if email is listed in Config AdminEmails. */
function isAdminEmail_(email) {
  var cfg = getConfig_();
  var admins = parseEmailList_(cfg.AdminEmails);
  if (!admins.length) return false;
  return admins.indexOf(String(email || '').trim().toLowerCase()) >= 0;
}

function getSheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) throw new Error('Missing sheet: ' + name);
  return sh;
}

function getConfig_() {
  var sh = getSheet_(CONFIG_SHEET);
  var data = sh.getDataRange().getValues();
  var map = {};
  for (var i = 1; i < data.length; i++) {
    if (data[i][0]) map[String(data[i][0]).trim()] = data[i][1];
  }
  return map;
}

function setConfig_(key, value) {
  var sh = getSheet_(CONFIG_SHEET);
  var data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === key) {
      sh.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  sh.appendRow([key, value, '']);
}

function formatINR_(n) {
  var num = Number(n) || 0;
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

function formatDate_(d) {
  if (!d) return '';
  if (Object.prototype.toString.call(d) === '[object Date]') {
    return Utilities.formatDate(d, Session.getScriptTimeZone() || 'Asia/Kolkata', 'dd MMM yyyy');
  }
  return String(d);
}

function monthLabel_(ym) {
  if (!ym || String(ym).length < 7) return String(ym || '');
  var parts = String(ym).split('-');
  var y = parts[0];
  var m = parseInt(parts[1], 10);
  var names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return names[m - 1] + ' ' + y;
}

function getOwners_() {
  var sh = getSheet_(OWNERS_SHEET);
  var last = sh.getLastRow();
  if (last < 2) return [];
  return sh
    .getRange(2, 1, last, 5)
    .getValues()
    .filter(function (r) {
      return r[0] && String(r[4] || 'Y').toUpperCase() !== 'N';
    })
    .map(function (r) {
      return { flat: String(r[0]).trim(), name: String(r[1] || ''), due: Number(r[3]) || 0 };
    });
}

function calendarMonthId_() {
  return Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone() || 'Asia/Kolkata',
    'yyyy-MM'
  );
}

function nextMonthId_(ym) {
  var parts = String(ym).split('-');
  var y = parseInt(parts[0], 10);
  var m = parseInt(parts[1], 10) + 1;
  if (m > 12) {
    m = 1;
    y++;
  }
  return y + '-' + (m < 10 ? '0' + m : String(m));
}

function resolveBillingStartMonth_() {
  var cfg = getConfig_();
  var start = normalizeForMonth_(cfg.BillingStartMonth || cfg.StartMonth || '');
  if (/^\d{4}-\d{2}$/.test(start)) {
    if (!cfg.BillingStartMonth) setConfig_('BillingStartMonth', start);
    return start;
  }

  var earliest = '';
  getLedgerRows_().forEach(function (r) {
    var fm = normalizeForMonth_(r.ForMonth || '');
    if (/^\d{4}-\d{2}$/.test(fm) && (!earliest || fm < earliest)) earliest = fm;
  });
  if (earliest) {
    setConfig_('BillingStartMonth', earliest);
    return earliest;
  }

  var cal = calendarMonthId_();
  setConfig_('BillingStartMonth', cal);
  return cal;
}

/** Billing months from BillingStartMonth through calendar today (no Months sheet). */
function monthsFromStart_() {
  var start = resolveBillingStartMonth_();
  var end = calendarMonthId_();
  if (start > end) start = end;
  var out = [];
  var cur = start;
  var guard = 0;
  while (cur <= end && guard < 600) {
    out.push({ id: cur, label: monthLabel_(cur) });
    cur = nextMonthId_(cur);
    guard++;
  }
  setConfig_('SummaryMonth', end);
  return out;
}

function getMonthsList_() {
  return monthsFromStart_();
}

function monthsThrough_(throughYm) {
  var all = monthsFromStart_();
  var through = normalizeForMonth_(throughYm || '') || calendarMonthId_();
  return all
    .map(function (m) {
      return m.id;
    })
    .filter(function (id) {
      return id <= through;
    });
}

/** Arrears by flat using generated months (not WhoOwes sheet / Months tab). */
function getWhoOwesComputed_(throughYm) {
  var owners = getOwners_();
  var months = monthsThrough_(throughYm || calendarMonthId_());
  var ledger = getLedgerRows_();
  var who = [];
  owners.forEach(function (o) {
    var owe = 0;
    months.forEach(function (m) {
      var paid = 0;
      ledger.forEach(function (r) {
        if (
          String(r.Type || '').toUpperCase() === 'CREDIT' &&
          String(r.Flat || '').trim() === o.flat &&
          normalizeForMonth_(r.ForMonth || '') === m
        ) {
          paid += Number(r.Amount) || 0;
        }
      });
      if (paid + 0.001 < o.due) owe += o.due - paid;
    });
    if (owe > 0.5) {
      who.push({ flat: o.flat, name: o.name || '', outstanding: Math.round(owe) });
    }
  });
  return who;
}

function findLedgerHeaderMap_(sh) {
  var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var map = {};
  headers.forEach(function (h, i) {
    map[String(h).trim()] = i;
  });
  return map;
}

function rowToObj_(row, map) {
  var o = {};
  Object.keys(map).forEach(function (k) {
    o[k] = row[map[k]];
  });
  return o;
}

/** Sheets often coerces yyyy-MM into a Date — normalize back to yyyy-MM. */
function normalizeForMonth_(v) {
  if (v instanceof Date && !isNaN(v.getTime())) {
    return Utilities.formatDate(v, 'UTC', 'yyyy-MM');
  }
  var s = String(v == null ? '' : v).trim();
  if (/^\d{4}-\d{2}/.test(s)) return s.slice(0, 7);
  return s;
}

function getLedgerRows_() {
  var sh = getSheet_(LEDGER_SHEET);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var map = findLedgerHeaderMap_(sh);
  return sh
    .getRange(2, 1, last, sh.getLastColumn())
    .getValues()
    .map(function (r) {
      var o = rowToObj_(r, map);
      if (o.ForMonth != null && o.ForMonth !== '') {
        o.ForMonth = normalizeForMonth_(o.ForMonth);
      }
      return o;
    });
}

function getFlatOutstanding_(flat) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(WHO_SHEET);
  if (!sh) return null;
  var data = sh.getDataRange().getValues();
  for (var i = 2; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(flat).trim()) {
      return Number(data[i][4]) || 0;
    }
  }
  return null;
}

function ensureLedgerEnteredByHeader_() {
  var sh = getSheet_(LEDGER_SHEET);
  var map = findLedgerHeaderMap_(sh);
  if (map.EnteredBy == null) {
    var col = Math.max(sh.getLastColumn() + 1, 10);
    sh.getRange(1, col).setValue('EnteredBy');
  }
}

function appendLedgerRow_(obj) {
  ensureLedgerEnteredByHeader_();
  var sh = getSheet_(LEDGER_SHEET);
  var forMonth = normalizeForMonth_(obj.forMonth || '');
  sh.appendRow([
    obj.date || new Date(),
    obj.type,
    obj.flat || '',
    obj.category || '',
    Number(obj.amount) || 0,
    forMonth,
    obj.utr || '',
    obj.billLink || '',
    obj.note || '',
    obj.enteredBy || ''
  ]);
  // Force ForMonth as plain text so Sheets does not turn 2026-03 into a Date
  var row = sh.getLastRow();
  var map = findLedgerHeaderMap_(sh);
  var col = map.ForMonth != null ? map.ForMonth + 1 : 6;
  sh.getRange(row, col).setNumberFormat('@').setValue(forMonth);
  if (map.EnteredBy != null && obj.enteredBy) {
    sh.getRange(row, map.EnteredBy + 1).setValue(obj.enteredBy);
  }
}

function getBillsFolder_() {
  var cfg = getConfig_();
  var id = String(cfg.BillsFolderId || '').trim();
  if (!id) {
    var url = String(cfg.BillsFolderUrl || '');
    var m = url.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    if (m) id = m[1];
  }
  if (!id) {
    throw new Error('Set Config → BillsFolderUrl to your Drive Bills folder link.');
  }
  return DriveApp.getFolderById(id);
}

/**
 * Upload camera/gallery image from the web app into Drive Bills folder.
 * Expects payload.imageBase64 (raw or data-URL), optional imageMimeType / imageName.
 */
function uploadLedgerImage_(payload, kind) {
  var raw = String(payload.imageBase64 || '');
  if (!raw) return '';

  var mime = String(payload.imageMimeType || 'image/jpeg').split(';')[0].trim();
  if (mime.indexOf('image/') !== 0 && mime !== 'application/pdf') {
    throw new Error('Only image or PDF attachments are allowed.');
  }

  var b64 = raw;
  var dataUrl = raw.match(/^data:([^;]+);base64,(.+)$/);
  if (dataUrl) {
    mime = dataUrl[1] || mime;
    b64 = dataUrl[2];
  }
  b64 = b64.replace(/\s/g, '');
  // ~5.5MB decoded — keep Web App posts reliable on mobile
  if (b64.length > 7500000) {
    throw new Error('Image is too large. Use a smaller photo (under ~5 MB).');
  }

  var bytes;
  try {
    bytes = Utilities.base64Decode(b64);
  } catch (err) {
    throw new Error('Could not read the image. Try another photo.');
  }

  var ext = 'jpg';
  if (mime.indexOf('png') >= 0) ext = 'png';
  else if (mime.indexOf('webp') >= 0) ext = 'webp';
  else if (mime.indexOf('pdf') >= 0) ext = 'pdf';
  else if (mime.indexOf('jpeg') >= 0 || mime.indexOf('jpg') >= 0) ext = 'jpg';

  var stamp = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone() || 'Asia/Kolkata',
    'yyyyMMdd-HHmmss'
  );
  var label = kind === 'payment'
    ? String(payload.flat || 'pay').replace(/[^\w\-]+/g, '_')
    : String(payload.category || 'expense').replace(/[^\w\-]+/g, '_');
  var month = normalizeForMonth_(payload.forMonth || '');
  var name =
    (month ? month + '_' : '') +
    label +
    '_' +
    kind +
    '_' +
    stamp +
    '.' +
    ext;

  var folder = getBillsFolder_();
  var file = folder.createFile(Utilities.newBlob(bytes, mime, name));
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {
    // Still usable for the treasurer account even if sharing policy blocks this
  }
  return file.getUrl();
}

function resolveBillLink_(payload, kind, required) {
  var uploaded = '';
  if (payload && payload.imageBase64) {
    uploaded = uploadLedgerImage_(payload, kind);
  }
  var pasted = String((payload && payload.billLink) || '').trim();
  var link = uploaded || pasted;
  if (required && (!link || link.indexOf('http') !== 0)) {
    throw new Error(
      kind === 'expense'
        ? 'Add a bill photo (or paste a Drive link).'
        : 'Add a receipt photo (or paste a Drive link).'
    );
  }
  if (link && link.indexOf('http') !== 0) {
    throw new Error('Attachment link must start with http.');
  }
  return link || '';
}

function savePayment(payload) {
  if (!payload || !payload.flat) throw new Error('Choose a flat.');
  if (!(Number(payload.amount) > 0)) throw new Error('Enter amount greater than 0.');
  if (!payload.forMonth) throw new Error('Choose the month this payment is for.');

  var billLink = resolveBillLink_(payload, 'payment', false);
  var beforeDue = getFlatOutstanding_(payload.flat);
  appendLedgerRow_({
    date: payload.date ? new Date(payload.date) : new Date(),
    type: 'CREDIT',
    flat: payload.flat,
    category: 'Maintenance',
    amount: payload.amount,
    forMonth: payload.forMonth,
    utr: payload.utr || '',
    billLink: billLink,
    note: payload.note || '',
    enteredBy: payload.enteredBy || ''
  });

  var remaining =
    beforeDue === null ? null : Math.max(0, Number(beforeDue) - (Number(payload.amount) || 0));
  var receipt = buildReceiptText_({
    Flat: payload.flat,
    Amount: payload.amount,
    ForMonth: payload.forMonth,
    UTR: payload.utr || '',
    Date: payload.date ? new Date(payload.date) : new Date(),
    Note: payload.note || '',
    Remaining: remaining,
    BillLink: billLink,
    EnteredBy: payload.enteredBy || ''
  });
  writeWaDraft_('PaymentReceipt', receipt);
  return { ok: true, receipt: receipt, billLink: billLink, enteredBy: payload.enteredBy || '' };
}

function saveExpense(payload) {
  if (!payload || !payload.category) throw new Error('Enter a category (e.g. Cleaning, Lift, Water).');
  if (!(Number(payload.amount) > 0)) throw new Error('Enter amount greater than 0.');
  if (!payload.forMonth) throw new Error('Choose the month.');

  var billLink = resolveBillLink_(payload, 'expense', true);

  appendLedgerRow_({
    date: payload.date ? new Date(payload.date) : new Date(),
    type: 'DEBIT',
    category: payload.category,
    amount: payload.amount,
    forMonth: payload.forMonth,
    billLink: billLink,
    note: payload.note || '',
    enteredBy: payload.enteredBy || ''
  });

  var cfg = getConfig_();
  var society = cfg.SocietyName || SOCIETY_NAME;
  var msg = [
    '🧾 Expense — ' + society,
    payload.category + ' | ' + formatINR_(payload.amount) + ' | ' + monthLabel_(payload.forMonth),
    'Date: ' + formatDate_(payload.date ? new Date(payload.date) : new Date()),
    'Bill: ' + billLink
  ];
  if (payload.enteredBy) msg.push('By: ' + payload.enteredBy);
  msg = msg.join('\n');
  writeWaDraft_('ExpenseNotice', msg);
  return { ok: true, message: msg, billLink: billLink, enteredBy: payload.enteredBy || '' };
}

function buildReceiptText_(row) {
  var cfg = getConfig_();
  var society = cfg.SocietyName || SOCIETY_NAME;
  var lines = [
    '✅ Maintenance received — ' + society,
    'Flat: ' + (row.Flat || '') + ' | ' + formatINR_(row.Amount) + ' | For: ' + monthLabel_(row.ForMonth),
    'Date: ' + formatDate_(row.Date)
  ];
  if (row.UTR) lines.push('UTR: ' + row.UTR);
  if (row.Note) lines.push('Note: ' + row.Note);
  if (row.Remaining !== null && row.Remaining !== undefined) {
    if (Number(row.Remaining) > 0) lines.push('Still due: ' + formatINR_(row.Remaining));
    else lines.push('Dues clear ✓');
  }
  if (row.BillLink) lines.push('Receipt: ' + row.BillLink);
  if (row.EnteredBy) lines.push('By: ' + row.EnteredBy);
  return lines.join('\n');
}

function getFormBootstrap() {
  var cfg = getConfig_();
  var owners = getOwners_();
  var months = monthsFromStart_();
  var cal = calendarMonthId_();
  var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kolkata', 'yyyy-MM-dd');
  return {
    society: cfg.SocietyName || SOCIETY_NAME,
    summaryMonth: cal,
    billingStartMonth: resolveBillingStartMonth_(),
    billsFolderUrl: String(cfg.BillsFolderUrl || ''),
    today: today,
    owners: owners,
    months: months,
    defaultDue: owners.length ? owners[0].due : Number(cfg.DefaultMonthlyDue) || 3000
  };
}

function writeWaDraft_(key, value) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(WA_SHEET);
  if (!sh) {
    sh = ss.insertSheet(WA_SHEET);
    sh.appendRow(['Key', 'Text']);
    sh.hideSheet();
  }
  var data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === key) {
      sh.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  sh.appendRow([key, value]);
}

/** Notice board — Date / Title / Body sheet (auto-create header if missing). */
function getNotices() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(NOTICES_SHEET);
  if (!sh) {
    sh = ss.insertSheet(NOTICES_SHEET);
    sh.appendRow(['Date', 'Title', 'Body']);
    sh.setFrozenRows(1);
    return [];
  }
  var last = sh.getLastRow();
  if (last < 2) return [];
  var rows = sh.getRange(2, 1, last, 3).getValues();
  var out = [];
  rows.forEach(function (r) {
    var title = String(r[1] || '').trim();
    var body = String(r[2] || '').trim();
    if (!title && !body) return;
    var dateStr = '';
    if (r[0] instanceof Date && !isNaN(r[0].getTime())) {
      dateStr = Utilities.formatDate(
        r[0],
        Session.getScriptTimeZone() || 'Asia/Kolkata',
        'dd MMM yyyy'
      );
    } else {
      dateStr = String(r[0] || '').trim();
    }
    out.push({ date: dateStr, title: title || 'Notice', body: body });
  });
  out.reverse(); // newest first if appended chronologically
  return out;
}

/** View-only ledger rows for the mobile Ledger tab. */
function getLedgerTable(limit) {
  limit = Number(limit) || 50;
  if (limit < 1) limit = 50;
  if (limit > 200) limit = 200;
  var rows = getLedgerRows_().map(function (r, idx) {
    var d = r.Date;
    var dateStr = '';
    var sortKey = idx;
    if (d instanceof Date && !isNaN(d.getTime())) {
      dateStr = Utilities.formatDate(d, Session.getScriptTimeZone() || 'Asia/Kolkata', 'dd MMM yyyy');
      sortKey = d.getTime();
    } else {
      dateStr = String(d || '').trim();
    }
    var type = String(r.Type || '').toUpperCase();
    return {
      date: dateStr,
      sortKey: sortKey,
      type: type,
      flat: String(r.Flat || '').trim(),
      category: String(r.Category || '').trim(),
      amount: Number(r.Amount) || 0,
      forMonth: normalizeForMonth_(r.ForMonth || ''),
      billLink: String(r.BillLink || '').trim(),
      note: String(r.Note || '').trim(),
      enteredBy: String(r.EnteredBy || '').trim()
    };
  });
  rows.sort(function (a, b) {
    return (b.sortKey || 0) - (a.sortKey || 0);
  });
  return rows.slice(0, limit).map(function (r) {
    return {
      date: r.date,
      type: r.type,
      flat: r.flat,
      category: r.category,
      amount: r.amount,
      forMonth: r.forMonth,
      forMonthLabel: r.forMonth ? monthLabel_(r.forMonth) : '',
      billLink: r.billLink,
      note: r.note,
      enteredBy: r.enteredBy
    };
  });
}

/** Dashboard numbers for Home / mobile API */
function getDashboardData(monthOpt) {
  var cfg = getConfig_();
  var months = monthsFromStart_();
  var cal = calendarMonthId_();
  var viewMonth = normalizeForMonth_(monthOpt || '') || cal;
  if (!/^\d{4}-\d{2}$/.test(viewMonth)) viewMonth = cal;
  if (viewMonth > cal) viewMonth = cal;

  var opening = Number(cfg.OpeningBalance) || 0;
  var ledger = getLedgerRows_();
  var credits = 0;
  var debits = 0;
  var monthCollections = 0;
  var monthExpenses = 0;
  ledger.forEach(function (r) {
    var type = String(r.Type || '').toUpperCase();
    var amt = Number(r.Amount) || 0;
    var forMonth = normalizeForMonth_(r.ForMonth || '');
    if (type === 'CREDIT') {
      credits += amt;
      if (forMonth === viewMonth) monthCollections += amt;
    }
    if (type === 'DEBIT') {
      debits += amt;
      if (forMonth === viewMonth) monthExpenses += amt;
    }
  });
  var who = getWhoOwesComputed_(cal);
  var totalOutstanding = who.reduce(function (s, x) {
    return s + x.outstanding;
  }, 0);
  return {
    society: cfg.SocietyName || SOCIETY_NAME,
    summaryMonth: viewMonth,
    summaryMonthLabel: monthLabel_(viewMonth),
    calendarMonth: cal,
    months: months,
    bankBalance: opening + credits - debits,
    monthCollections: monthCollections,
    monthExpenses: monthExpenses,
    totalOutstanding: totalOutstanding,
    whoOwes: who,
    billsFolderUrl: String(cfg.BillsFolderUrl || ''),
    sheetUrl: SpreadsheetApp.getActiveSpreadsheet().getUrl()
  };
}

/** WhatsApp monthly summary text (no UI) */
function getMonthlySummaryText(monthOpt) {
  var cfg = getConfig_();
  var society = cfg.SocietyName || SOCIETY_NAME;
  var months = monthsFromStart_();
  var cal = calendarMonthId_();
  var summaryMonth = normalizeForMonth_(monthOpt || '') || cal;
  if (!/^\d{4}-\d{2}$/.test(summaryMonth)) summaryMonth = cal;
  if (summaryMonth > cal) summaryMonth = cal;

  var opening = Number(cfg.OpeningBalance) || 0;
  var owners = getOwners_();
  var ledger = getLedgerRows_();

  var credits = 0;
  var debits = 0;
  var monthCollections = 0;
  var monthExpenses = 0;
  var flatsPaidForMonth = {};

  ledger.forEach(function (r) {
    var type = String(r.Type || '').toUpperCase();
    var amt = Number(r.Amount) || 0;
    var forMonth = normalizeForMonth_(r.ForMonth || '');
    if (type === 'CREDIT') {
      credits += amt;
      if (forMonth === summaryMonth) {
        monthCollections += amt;
        if (r.Flat) flatsPaidForMonth[String(r.Flat).trim()] = true;
      }
    }
    if (type === 'DEBIT') {
      debits += amt;
      if (forMonth === summaryMonth) monthExpenses += amt;
    }
  });

  var closing = opening + credits - debits;
  var paidCount = 0;
  owners.forEach(function (o) {
    if (flatsPaidForMonth[o.flat]) paidCount++;
  });

  var monthsThrough = monthsThrough_(summaryMonth);

  var arrearsLines = [];
  var totalArrears = 0;
  owners.forEach(function (o) {
    var unpaid = [];
    var owe = 0;
    monthsThrough.forEach(function (m) {
      var paid = 0;
      ledger.forEach(function (r) {
        if (
          String(r.Type || '').toUpperCase() === 'CREDIT' &&
          String(r.Flat || '').trim() === o.flat &&
          normalizeForMonth_(r.ForMonth || '') === m
        ) {
          paid += Number(r.Amount) || 0;
        }
      });
      if (paid + 0.001 < o.due) {
        unpaid.push(monthLabel_(m).split(' ')[0]);
        owe += o.due - paid;
      }
    });
    if (owe > 0.5) {
      totalArrears += owe;
      arrearsLines.push(o.flat + ' – ' + unpaid.join(', ') + ' (' + formatINR_(owe) + ')');
    }
  });

  var billsFolder = cfg.BillsFolderUrl || '';
  var ledgerUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  var lines = [
    '📊 ' + society + ' – ' + monthLabel_(summaryMonth) + ' summary',
    '',
    'Opening balance: ' + formatINR_(opening),
    'Collections (' + monthLabel_(summaryMonth) + '): ' + formatINR_(monthCollections) + ' (' + paidCount + '/' + owners.length + ' flats)',
    'Expenses (' + monthLabel_(summaryMonth) + '): ' + formatINR_(monthExpenses),
    'Closing balance: ' + formatINR_(closing),
    '',
    'Arrears (as of ' + monthLabel_(summaryMonth) + '):'
  ];
  if (!arrearsLines.length) lines.push('None — all clear ✓');
  else {
    arrearsLines.forEach(function (l) {
      lines.push(l);
    });
    lines.push('Total arrears: ' + formatINR_(totalArrears));
  }
  lines.push('');
  if (billsFolder) lines.push('Bills folder: ' + billsFolder);
  lines.push('Ledger: ' + ledgerUrl);

  var text = lines.join('\n');
  writeWaDraft_('MonthlySummary', text);
  return text;
}

/** Admin helper — run from Apps Script editor if needed */
function validateLedger() {
  var rows = getLedgerRows_();
  var issues = [];
  rows.forEach(function (r, idx) {
    var line = idx + 2;
    var type = String(r.Type || '').toUpperCase();
    var amt = Number(r.Amount) || 0;
    if (!type) issues.push('Row ' + line + ': missing Type');
    if (!(amt > 0)) issues.push('Row ' + line + ': Amount must be > 0');
    if (type === 'CREDIT') {
      if (!r.Flat) issues.push('Row ' + line + ': payment needs Flat');
      if (!r.ForMonth) issues.push('Row ' + line + ': payment needs ForMonth');
    }
    if (type === 'DEBIT') {
      if (!r.Category) issues.push('Row ' + line + ': expense needs Category');
      if (!r.BillLink) issues.push('Row ' + line + ': expense needs Bill link');
    }
  });
  var msg = issues.length ? 'Please fix:\n\n' + issues.slice(0, 25).join('\n') : 'Books look good ✓';
  Logger.log(msg);
  return { ok: !issues.length, issues: issues };
}

/**
 * Months are generated from BillingStartMonth → today (no Months sheet).
 * Kept for editor convenience — refreshes SummaryMonth to calendar month.
 */
function addNextMonth() {
  var months = monthsFromStart_();
  var cal = calendarMonthId_();
  Logger.log(
    'Months are auto-generated (' +
      months.length +
      ' from ' +
      resolveBillingStartMonth_() +
      ' to ' +
      cal +
      '). SummaryMonth set to ' +
      cal +
      '.'
  );
  return cal;
}
