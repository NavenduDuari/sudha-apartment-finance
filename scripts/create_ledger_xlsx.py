#!/usr/bin/env python3
"""Build Sudha Apartment Finance as a simple app-style Google Sheet workbook."""

from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side, NamedStyle
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

OUT = Path(__file__).resolve().parents[1] / "Sudha_Apartment_Finance_Ledger.xlsx"

# Calm, society-finance look — deep teal, soft paper, clear hierarchy
TEAL = "0B6E4F"
TEAL_DARK = "084C37"
CREAM = "F7F4EF"
INK = "1A1A1A"
MUTED = "5C6670"
CARD = "FFFFFF"
LINE = "E5E1DA"
WARN = "B45309"
GOOD = "0B6E4F"

HEADER_FILL = PatternFill("solid", fgColor=TEAL)
HEADER_FONT = Font(bold=True, color="FFFFFF", name="Calibri", size=11)
TITLE_FONT = Font(bold=True, size=22, color="FFFFFF", name="Calibri")
SUB_FONT = Font(size=12, color="D8F3E7", name="Calibri")
SECTION_FONT = Font(bold=True, size=13, color=TEAL_DARK, name="Calibri")
LABEL_FONT = Font(size=11, color=MUTED, name="Calibri")
VALUE_FONT = Font(bold=True, size=20, color=INK, name="Calibri")
BODY = Font(size=11, color=INK, name="Calibri")
INR = '₹#,##0'
THIN = Border(
    left=Side(style="thin", color=LINE),
    right=Side(style="thin", color=LINE),
    top=Side(style="thin", color=LINE),
    bottom=Side(style="thin", color=LINE),
)


def style_header(ws, row, cols):
    for c in range(1, cols + 1):
        cell = ws.cell(row, c)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center")


def set_widths(ws, widths):
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w


def fill_range(ws, start, end, color):
    fill = PatternFill("solid", fgColor=color)
    for row in ws[start:end]:
        for cell in row:
            cell.fill = fill


def apply_card_border(ws, min_row, min_col, max_row, max_col, color="0B6E4F"):
    """Draw a medium border around a rectangular card (outer edge only)."""
    side = Side(style="medium", color=color)
    for r in range(min_row, max_row + 1):
        for c in range(min_col, max_col + 1):
            cell = ws.cell(r, c)
            left = side if c == min_col else None
            right = side if c == max_col else None
            top = side if r == min_row else None
            bottom = side if r == max_row else None
            # Preserve existing none borders; only set edges
            cell.border = Border(
                left=left or Side(style=None),
                right=right or Side(style=None),
                top=top or Side(style=None),
                bottom=bottom or Side(style=None),
            )


def build():
    wb = Workbook()

    # ========== HOME (app landing) ==========
    home = wb.active
    home.title = "Home"
    home.sheet_view.showGridLines = False
    # Wide side gutters so the card sits in the middle of the screen
    set_widths(home, [14, 20, 16, 16, 16, 16, 14])

    # Soft page background
    fill_range(home, "A1", "G34", CREAM)

    # Card area B2:F28 on white (border applied after fills so it is not wiped)
    fill_range(home, "B2", "F28", CARD)

    # Hero band inside card
    home.merge_cells("B3:F3")
    home.merge_cells("B4:F4")
    home.merge_cells("B5:F5")
    fill_range(home, "B3", "F6", TEAL)
    home["B3"] = "Sudha Apartment"
    home["B3"].font = TITLE_FONT
    home["B3"].alignment = Alignment(vertical="center", horizontal="center")
    home["B4"] = "Maintenance finance"
    home["B4"].font = SUB_FONT
    home["B4"].alignment = Alignment(horizontal="center")
    home["B5"] = "Use menu  Sudha Finance  → pick an action.  You do not need to edit cells."
    home["B5"].font = Font(size=11, color="E8F8F0", name="Calibri")
    home["B5"].alignment = Alignment(horizontal="center")
    home.row_dimensions[2].height = 12
    home.row_dimensions[3].height = 36
    home.row_dimensions[4].height = 20
    home.row_dimensions[5].height = 22
    home.row_dimensions[6].height = 10

    # KPI cards
    home["B8"] = "Bank balance"
    home["B8"].font = LABEL_FONT
    home["B8"].alignment = Alignment(horizontal="center")
    home.merge_cells("B9:C9")
    home["B9"] = '=IFERROR(VLOOKUP("OpeningBalance",Config!A:B,2,FALSE),0)+SUMIF(Ledger!B:B,"CREDIT",Ledger!E:E)-SUMIF(Ledger!B:B,"DEBIT",Ledger!E:E)'
    home["B9"].font = VALUE_FONT
    home["B9"].number_format = INR
    home["B9"].alignment = Alignment(horizontal="center")

    home["D8"] = "This month collected"
    home["D8"].font = LABEL_FONT
    home["D8"].alignment = Alignment(horizontal="center")
    home.merge_cells("D9:E9")
    home["D9"] = '=SUMIFS(Ledger!E:E,Ledger!B:B,"CREDIT",Ledger!F:F,IFERROR(VLOOKUP("SummaryMonth",Config!A:B,2,FALSE),""))'
    home["D9"].font = VALUE_FONT
    home["D9"].number_format = INR
    home["D9"].alignment = Alignment(horizontal="center")

    home["B10"] = "This month spent"
    home["B10"].font = LABEL_FONT
    home["B10"].alignment = Alignment(horizontal="center")
    home.merge_cells("B11:C11")
    home["B11"] = '=SUMIFS(Ledger!E:E,Ledger!B:B,"DEBIT",Ledger!F:F,IFERROR(VLOOKUP("SummaryMonth",Config!A:B,2,FALSE),""))'
    home["B11"].font = Font(bold=True, size=16, color=WARN, name="Calibri")
    home["B11"].number_format = INR
    home["B11"].alignment = Alignment(horizontal="center")

    home["D10"] = "Still owed by owners"
    home["D10"].font = LABEL_FONT
    home["D10"].alignment = Alignment(horizontal="center")
    home.merge_cells("D11:E11")
    home["D11"] = "=SUM(WhoOwes!E3:E17)"
    home["D11"].font = Font(bold=True, size=16, color=WARN, name="Calibri")
    home["D11"].number_format = INR
    home["D11"].alignment = Alignment(horizontal="center")

    # Quick tips — 3 bullets (no "What do you want to do?")
    home["B13"] = "Quick tips"
    home["B13"].font = SECTION_FONT
    home.merge_cells("B14:F14")
    home["B14"] = "•  Payments & expenses: Sudha Finance menu → fill the form → Save → copy WhatsApp message"
    home["B14"].font = Font(size=11, color=MUTED, name="Calibri")
    home.merge_cells("B15:F15")
    home["B15"] = "•  Owners tab: only when you need to change a name or monthly due amount"
    home["B15"].font = Font(size=11, color=MUTED, name="Calibri")
    home.merge_cells("B16:F16")
    home["B16"] = "•  Leave Ledger / Config alone unless you are fixing a mistake"
    home["B16"].font = Font(size=11, color=MUTED, name="Calibri")
    home.row_dimensions[14].height = 22
    home.row_dimensions[15].height = 22
    home.row_dimensions[16].height = 22

    home["B18"] = "Who still owes (top of list)"
    home["B18"].font = SECTION_FONT
    home["B19"] = "Flat"
    home["C19"] = "Name"
    home["D19"] = "Outstanding"
    for c in range(2, 5):
        cell = home.cell(19, c)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center")
    for i in range(8):
        r = 20 + i
        src = 3 + i  # WhoOwes data starts at row 3
        home.cell(r, 2, f'=IF(WhoOwes!E{src}>0,WhoOwes!A{src},"")')
        home.cell(r, 3, f'=IF(WhoOwes!E{src}>0,WhoOwes!B{src},"")')
        home.cell(r, 4, f'=IF(WhoOwes!E{src}>0,WhoOwes!E{src},"")')
        home.cell(r, 4).number_format = INR
        home.cell(r, 2).font = BODY
        home.cell(r, 3).font = BODY

    home.merge_cells("B28:F28")
    home["B28"] = "Full dues list → open the  WhoOwes  tab"
    home["B28"].font = Font(italic=True, size=10, color=MUTED, name="Calibri")
    home["B28"].alignment = Alignment(horizontal="center")

    apply_card_border(home, 2, 2, 28, 6, TEAL)

    # ========== WhoOwes ==========
    owes = wb.create_sheet("WhoOwes")
    owes.sheet_view.showGridLines = False
    set_widths(owes, [10, 20, 14, 14, 14])
    owes.merge_cells("A1:E1")
    owes["A1"] = "Who still owes maintenance"
    owes["A1"].font = Font(bold=True, size=16, color=TEAL_DARK, name="Calibri")
    owes["A2"] = "Flat"
    owes["B2"] = "Name"
    owes["C2"] = "Paid (all time)"
    owes["D2"] = "Note"
    owes["E2"] = "Outstanding"
    style_header(owes, 2, 5)
    for i in range(15):
        r = 3 + i
        owner_row = 2 + i
        owes.cell(r, 1, f"=Owners!A{owner_row}")
        owes.cell(r, 2, f"=Owners!B{owner_row}")
        owes.cell(r, 3, f'=IF(A{r}="","",SUMIFS(Ledger!E:E,Ledger!B:B,"CREDIT",Ledger!C:C,A{r}))')
        owes.cell(r, 3).number_format = INR
        owes.cell(r, 4, "Arrears computed in the web app (BillingStartMonth → today)")
        owes.cell(r, 4).font = Font(size=9, color=MUTED, name="Calibri")
        # Sheet Outstanding left blank — authoritative arrears are in the phone app
        owes.cell(r, 5, "")
        owes.cell(r, 5).number_format = INR
    owes["A19"] = "Total outstanding"
    owes["A19"].font = SECTION_FONT
    owes["E19"] = "=SUM(E3:E17)"
    owes["E19"].font = Font(bold=True, size=14, color=WARN, name="Calibri")
    owes["E19"].number_format = INR
    owes["A21"] = (
        "WhoOwes is view-only. Full arrears = Owners OpeningArrears + unpaid months from "
        "Config BillingStartMonth through today (computed in the web app). "
        "You may hide or delete the Months tab if it still exists."
    )
    owes["A21"].font = Font(size=10, color=MUTED, name="Calibri")

    # ========== Owners ==========
    wo = wb.create_sheet("Owners")
    wo.append(["Flat", "Name", "Phone", "MonthlyDue", "Active", "OpeningArrears"])
    style_header(wo, 1, 6)
    for i in range(1, 16):
        flat = f"A-{i}" if i <= 9 else f"B-{i - 9}"
        wo.append([flat, f"Owner {flat}", "", 3000, "Y", 0])
        wo.cell(i + 1, 4).number_format = INR
        wo.cell(i + 1, 6).number_format = INR
    set_widths(wo, [10, 18, 14, 12, 8, 14])
    wo.sheet_view.showGridLines = False

    # ========== Ledger (backend) ==========
    wl = wb.create_sheet("Ledger")
    headers = ["Date", "Type", "Flat", "Category", "Amount", "ForMonth", "UTR", "BillLink", "Note"]
    wl.append(headers)
    style_header(wl, 1, 9)
    wl.freeze_panes = "A2"
    # No sample noise for handoff — clean books
    for r in range(2, 1001):
        wl.cell(r, 5).number_format = INR
    dv = DataValidation(type="list", formula1='"CREDIT,DEBIT"', allow_blank=True)
    wl.add_data_validation(dv)
    dv.add("B2:B1000")
    set_widths(wl, [12, 10, 8, 14, 12, 12, 16, 28, 24])

    # Months sheet intentionally omitted — billing months are generated in Apps Script
    # from Config BillingStartMonth through calendar today.

    # ========== Config ==========
    ws = wb.create_sheet("Config")
    ws["A1"], ws["B1"], ws["C1"] = "Key", "Value", "Notes"
    style_header(ws, 1, 3)
    rows = [
        ("SocietyName", "Sudha Apartment", "Shown on receipts & summaries"),
        (
            "OpeningBalance",
            0,
            "Handover seed: bank cash before first Ledger row (₹)",
        ),
        ("SummaryMonth", "2026-12", "yyyy-MM — synced to calendar month by the app"),
        (
            "BillingStartMonth",
            "2026-12",
            "Handover seed: yyyy-MM first month for new dues (set to takeover month)",
        ),
        (
            "BillsFolderUrl",
            "https://drive.google.com/drive/folders/13nRJOEUaSAM5MZFWsmne2R5hE5hQJL1b",
            "Bills Drive folder",
        ),
        ("DefaultMonthlyDue", 3000, "Hint only — real dues live on Owners"),
        ("Timezone", "Asia/Kolkata", ""),
        ("UpiId", "", "Society UPI (for your reference)"),
    ]
    for i, (k, v, n) in enumerate(rows, 2):
        ws.cell(i, 1, k)
        ws.cell(i, 2, v)
        ws.cell(i, 3, n)
    set_widths(ws, [18, 55, 36])

    # ========== Help ==========
    help_ = wb.create_sheet("Help")
    help_.sheet_view.showGridLines = False
    set_widths(help_, [80])
    help_["A1"] = "How to use this app"
    help_["A1"].font = Font(bold=True, size=16, color=TEAL_DARK, name="Calibri")
    lines = [
        "",
        "Everyday (treasurer)",
        "• Someone paid maintenance → menu Sudha Finance → Record a payment → Save → Copy message → paste in WhatsApp group",
        "• Society spent money → Record an expense (bill link required) → Save",
        "• Month end → Make WhatsApp monthly summary → Copy → paste in group",
        "",
        "Occasionally",
        "• Change owner name / monthly due / OpeningArrears → Owners tab",
        "• Handover: Config OpeningBalance + BillingStartMonth; Owners OpeningArrears for prior dues",
        "• Billing months are automatic (Config BillingStartMonth → today) — no Months sheet",
        "",
        "Please avoid",
        "• Typing directly in Ledger (the forms do it for you)",
        "• Deleting old rows (add a correcting entry instead)",
        "• Recording an expense without uploading the bill to Drive first",
    ]
    for i, line in enumerate(lines, 2):
        help_.cell(i, 1, line)
        if line in ("Everyday (treasurer)", "Occasionally", "Please avoid"):
            help_.cell(i, 1).font = SECTION_FONT
        else:
            help_.cell(i, 1).font = BODY

    wb.save(OUT)
    print(f"Wrote {OUT}")


if __name__ == "__main__":
    build()
