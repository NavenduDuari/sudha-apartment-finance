/**
 * Optional Sheet layout helpers (Home / WhoOwes styling).
 * Day-to-day use is the GitHub Pages web app + Api.gs — not Sheet menus.
 *
 * Run rebuildHomeLayout() once if you want a clean Home tab for viewing.
 * Run ensureOpeningArrearsHeader() once to add Owners!F1 = OpeningArrears.
 */

/** One-shot: Owners column F header for handover arrears seed. */
function ensureOpeningArrearsHeader() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Owners');
  if (!sh) throw new Error('Missing Owners sheet');
  sh.getRange(1, 6).setValue('OpeningArrears');
  Logger.log('Owners!F1 set to OpeningArrears');
  return true;
}

var TEAL_ = '#0B6E4F';
var TEAL_DARK_ = '#084C37';
var CREAM_ = '#F7F4EF';
var CARD_ = '#FFFFFF';
var MUTED_ = '#5C6670';
var WARN_ = '#B45309';

function ensureMinimalSheets_(ss) {
  if (!ss.getSheetByName('WA_Drafts')) {
    var wa = ss.insertSheet('WA_Drafts');
    wa.getRange(1, 1, 1, 2).setValues([['Key', 'Text']]);
    wa.appendRow(['PaymentReceipt', '']);
    wa.appendRow(['MonthlySummary', '']);
    wa.appendRow(['ExpenseNotice', '']);
  }
}

/** Rebuild Home: view-only dashboard card (no Sheet CTAs — use the web app). */
function rebuildHomeLayout() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Home');
  if (!sh) sh = ss.insertSheet('Home', 0);
  sh.clear();
  sh.setHiddenGridlines(true);
  sh.setTabColor(TEAL_);

  sh.setColumnWidth(1, 100);
  sh.setColumnWidth(2, 140);
  sh.setColumnWidth(3, 110);
  sh.setColumnWidth(4, 110);
  sh.setColumnWidth(5, 110);
  sh.setColumnWidth(6, 110);
  sh.setColumnWidth(7, 100);

  sh.getRange('A1:G34').setBackground(CREAM_);
  sh.getRange('B2:F28').setBackground(CARD_);

  sh.getRange('B3:F3').merge();
  sh.getRange('B4:F4').merge();
  sh.getRange('B5:F5').merge();
  sh.getRange('B3:F6').setBackground(TEAL_).setFontColor('#FFFFFF');
  sh.getRange('B3')
    .setValue('Sudha Apartment')
    .setFontSize(22)
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');
  sh.getRange('B4')
    .setValue('Maintenance finance')
    .setFontSize(12)
    .setFontColor('#D8F3E7')
    .setHorizontalAlignment('center');
  sh.getRange('B5')
    .setValue('Use the mobile web app for payments & expenses. This Sheet is the ledger.')
    .setFontSize(11)
    .setFontColor('#E8F8F0')
    .setHorizontalAlignment('center');
  sh.setRowHeight(2, 12);
  sh.setRowHeight(3, 36);
  sh.setRowHeight(4, 20);
  sh.setRowHeight(5, 22);
  sh.setRowHeight(6, 10);

  sh.getRange('B8').setValue('Bank balance').setFontColor(MUTED_).setHorizontalAlignment('center');
  sh.getRange('B9:C9').merge();
  sh.getRange('B9')
    .setFormula(
      '=IFERROR(VLOOKUP("OpeningBalance",Config!A:B,2,FALSE),0)+SUMIF(Ledger!B:B,"CREDIT",Ledger!E:E)-SUMIF(Ledger!B:B,"DEBIT",Ledger!E:E)'
    )
    .setFontSize(20)
    .setFontWeight('bold')
    .setNumberFormat('₹#,##0')
    .setHorizontalAlignment('center');

  sh.getRange('D8').setValue('This month collected').setFontColor(MUTED_).setHorizontalAlignment('center');
  sh.getRange('D9:E9').merge();
  sh.getRange('D9')
    .setFormula(
      '=SUMIFS(Ledger!E:E,Ledger!B:B,"CREDIT",Ledger!F:F,IFERROR(VLOOKUP("SummaryMonth",Config!A:B,2,FALSE),""))'
    )
    .setFontSize(20)
    .setFontWeight('bold')
    .setNumberFormat('₹#,##0')
    .setHorizontalAlignment('center');

  sh.getRange('B10').setValue('This month spent').setFontColor(MUTED_).setHorizontalAlignment('center');
  sh.getRange('B11:C11').merge();
  sh.getRange('B11')
    .setFormula(
      '=SUMIFS(Ledger!E:E,Ledger!B:B,"DEBIT",Ledger!F:F,IFERROR(VLOOKUP("SummaryMonth",Config!A:B,2,FALSE),""))'
    )
    .setFontSize(16)
    .setFontWeight('bold')
    .setFontColor(WARN_)
    .setNumberFormat('₹#,##0')
    .setHorizontalAlignment('center');

  sh.getRange('D10').setValue('Still owed by owners').setFontColor(MUTED_).setHorizontalAlignment('center');
  sh.getRange('D11:E11').merge();
  sh.getRange('D11')
    .setFormula('=SUM(WhoOwes!E3:E17)')
    .setFontSize(16)
    .setFontWeight('bold')
    .setFontColor(WARN_)
    .setNumberFormat('₹#,##0')
    .setHorizontalAlignment('center');

  sh.getRange('B13').setValue('Quick tips').setFontWeight('bold').setFontSize(13).setFontColor(TEAL_DARK_);
  sh.getRange('B14:F14').merge();
  sh.getRange('B14')
    .setValue('•  Day-to-day: open the mobile web app (GitHub Pages) — not this Sheet')
    .setFontColor(MUTED_)
    .setFontSize(11);
  sh.getRange('B15:F15').merge();
  sh.getRange('B15')
    .setValue('•  Owners tab: only when you need to change a name or monthly due amount')
    .setFontColor(MUTED_)
    .setFontSize(11);
  sh.getRange('B16:F16').merge();
  sh.getRange('B16')
    .setValue('•  Leave Ledger / Config alone unless you are fixing a mistake')
    .setFontColor(MUTED_)
    .setFontSize(11);

  sh.getRange('B18').setValue('Who still owes (top of list)').setFontWeight('bold').setFontSize(13).setFontColor(TEAL_DARK_);
  sh.getRange('B19').setValue('Flat');
  sh.getRange('C19').setValue('Name');
  sh.getRange('D19').setValue('Outstanding');
  sh.getRange('B19:D19')
    .setBackground(TEAL_)
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setHorizontalAlignment('center');

  for (var i = 0; i < 8; i++) {
    var r = 20 + i;
    var src = 3 + i;
    sh.getRange(r, 2).setFormula('=IF(WhoOwes!E' + src + '>0,WhoOwes!A' + src + ',"")');
    sh.getRange(r, 3).setFormula('=IF(WhoOwes!E' + src + '>0,WhoOwes!B' + src + ',"")');
    sh.getRange(r, 4)
      .setFormula('=IF(WhoOwes!E' + src + '>0,WhoOwes!E' + src + ',"")')
      .setNumberFormat('₹#,##0');
  }

  sh.getRange('B28:F28').merge();
  sh.getRange('B28')
    .setValue('Full dues list → WhoOwes tab')
    .setFontStyle('italic')
    .setFontSize(10)
    .setFontColor(MUTED_)
    .setHorizontalAlignment('center');

  sh.getRange('B2:F28').setBorder(
    true,
    true,
    true,
    true,
    false,
    false,
    TEAL_,
    SpreadsheetApp.BorderStyle.SOLID_MEDIUM
  );

  ensureMinimalSheets_(ss);
  ss.setActiveSheet(sh);
  Logger.log('Home layout rebuilt. Use the web app for payments/expenses.');
}

function hideBackendSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  // Months tab is unused (billing months are generated in Code.gs); hide if still present.
  ['Config', 'Months', 'Ledger', 'WA_Drafts', 'Dashboard'].forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (sh && !sh.isSheetHidden()) sh.hideSheet();
  });
}

function showAllSheets() {
  SpreadsheetApp.getActiveSpreadsheet()
    .getSheets()
    .forEach(function (sh) {
      if (sh.isSheetHidden()) sh.showSheet();
    });
  Logger.log('All sheets visible.');
}
