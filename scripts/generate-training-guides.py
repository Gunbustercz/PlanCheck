#!/usr/bin/env python3
"""Generate PlanCheck role-based training PDFs in Czech and English."""

import json
from pathlib import Path

try:
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_CENTER
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.lib.utils import ImageReader
    from reportlab.platypus import (
        Image,
        PageBreak,
        Paragraph,
        SimpleDocTemplate,
        Spacer,
        Table,
        TableStyle,
    )
except ImportError as error:
    raise SystemExit(
        "Pro vytvoření PDF je potřeba knihovna ReportLab. "
        "Nainstalujte ji příkazem: python3 -m pip install reportlab"
    ) from error


ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
SCREENSHOTS = DOCS / "screenshots"
APP_VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]

NAVY = colors.HexColor("#183553")
BLUE = colors.HexColor("#3479bd")
PALE_BLUE = colors.HexColor("#edf4fb")
PALE_RED = colors.HexColor("#faeaea")
TEXT = colors.HexColor("#263746")
MUTED = colors.HexColor("#5c6e7d")
BORDER = colors.HexColor("#d5e1ed")
RED = colors.HexColor("#b4232d")


def register_fonts():
    font_pairs = [
        (
            Path("/usr/share/fonts/dejavu/DejaVuSans.ttf"),
            Path("/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"),
        ),
        (
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
        ),
        (Path("C:/Windows/Fonts/arial.ttf"), Path("C:/Windows/Fonts/arialbd.ttf")),
        (
            Path("/System/Library/Fonts/Supplemental/Arial.ttf"),
            Path("/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
        ),
    ]
    fonts = next(
        ((regular, bold) for regular, bold in font_pairs if regular.exists() and bold.exists()),
        None,
    )
    if not fonts:
        raise SystemExit("Nenalezl jsem font TrueType s podporou českých znaků.")
    pdfmetrics.registerFont(TTFont("GuideSans", str(fonts[0])))
    pdfmetrics.registerFont(TTFont("GuideSans-Bold", str(fonts[1])))


register_fonts()

styles = getSampleStyleSheet()
styles.add(
    ParagraphStyle(
        name="GuideTitle",
        fontName="GuideSans-Bold",
        fontSize=26,
        leading=31,
        textColor=NAVY,
        spaceAfter=8,
    )
)
styles.add(
    ParagraphStyle(
        name="GuideSubtitle",
        fontName="GuideSans",
        fontSize=11,
        leading=16,
        textColor=MUTED,
        spaceAfter=10,
    )
)
styles.add(
    ParagraphStyle(
        name="SectionTitle",
        fontName="GuideSans-Bold",
        fontSize=16,
        leading=20,
        textColor=NAVY,
        spaceAfter=7,
    )
)
styles.add(
    ParagraphStyle(
        name="SubTitle",
        fontName="GuideSans-Bold",
        fontSize=10.5,
        leading=14,
        textColor=NAVY,
        spaceBefore=4,
        spaceAfter=4,
    )
)
styles.add(
    ParagraphStyle(
        name="GuideBody",
        fontName="GuideSans",
        fontSize=8.7,
        leading=12.4,
        textColor=TEXT,
        spaceAfter=4,
    )
)
styles.add(
    ParagraphStyle(
        name="GuideSmall",
        fontName="GuideSans",
        fontSize=7.6,
        leading=10,
        textColor=MUTED,
        spaceAfter=3,
    )
)
styles.add(
    ParagraphStyle(
        name="GuideBullet",
        parent=styles["GuideBody"],
        leftIndent=13,
        firstLineIndent=-9,
        bulletIndent=1,
        spaceAfter=2,
    )
)
styles.add(
    ParagraphStyle(
        name="TableHead",
        fontName="GuideSans-Bold",
        fontSize=7.6,
        leading=9.5,
        textColor=colors.white,
    )
)
styles.add(
    ParagraphStyle(
        name="TableCell",
        fontName="GuideSans",
        fontSize=7.3,
        leading=9.5,
        textColor=TEXT,
    )
)
styles.add(
    ParagraphStyle(
        name="CalloutTitle",
        fontName="GuideSans-Bold",
        fontSize=8.8,
        leading=11,
        textColor=NAVY,
        spaceAfter=2,
    )
)
styles.add(
    ParagraphStyle(
        name="CalloutBody",
        fontName="GuideSans",
        fontSize=8,
        leading=11,
        textColor=TEXT,
    )
)
styles.add(
    ParagraphStyle(
        name="Caption",
        fontName="GuideSans",
        fontSize=7,
        leading=9,
        alignment=TA_CENTER,
        textColor=MUTED,
        spaceBefore=3,
        spaceAfter=5,
    )
)
styles.add(
    ParagraphStyle(
        name="CoverEyebrow",
        fontName="GuideSans-Bold",
        fontSize=8.5,
        leading=11,
        textColor=BLUE,
        spaceAfter=6,
    )
)


def p(text, style="GuideBody"):
    return Paragraph(text, styles[style])


def bullet(text):
    return Paragraph(f"•&nbsp;&nbsp;{text}", styles["GuideBullet"])


def callout(title, body, alert=False):
    background = PALE_RED if alert else PALE_BLUE
    accent = RED if alert else BLUE
    result = Table(
        [[p(title, "CalloutTitle")], [p(body, "CalloutBody")]],
        colWidths=[505],
        hAlign="LEFT",
        splitByRow=0,
    )
    result.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), background),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                ("LINEBEFORE", (0, 0), (0, -1), 3, accent),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
                ("TOPPADDING", (0, 0), (-1, 0), 7),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 2),
                ("TOPPADDING", (0, 1), (-1, 1), 1),
                ("BOTTOMPADDING", (0, 1), (-1, 1), 7),
            ]
        )
    )
    return result


def table(headers, rows, widths, font_size=7.3):
    cell_style = ParagraphStyle(
        f"TableCell{font_size}",
        parent=styles["TableCell"],
        fontSize=font_size,
        leading=font_size + 2.2,
    )
    data = [[Paragraph(value, styles["TableHead"]) for value in headers]]
    data.extend([[Paragraph(value, cell_style) for value in row] for row in rows])
    result = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT", splitByRow=0)
    result.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PALE_BLUE]),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return result


def screenshot(filename, max_width=475, max_height=370):
    path = SCREENSHOTS / filename
    if not path.exists():
        raise SystemExit(f"Chybí obrázek: {path}")
    width, height = ImageReader(str(path)).getSize()
    scale = min(max_width / width, max_height / height)
    return Image(str(path), width=width * scale, height=height * scale)


def page_chrome(language, role):
    if language == "en":
        label = (
            "PLANCHECK  |  OPERATOR TRAINING"
            if role == "operator"
            else "PLANCHECK  |  SETUP & ADMIN"
        )
        footer = (
            f"Version {APP_VERSION}  •  Operator training"
            if role == "operator"
            else f"Version {APP_VERSION}  •  Setup and administration"
        )
    else:
        label = (
            "PLANCHECK  |  ZAŠKOLENÍ OBSLUHY"
            if role == "operator"
            else "PLANCHECK  |  NASTAVENÍ A SPRÁVA"
        )
        footer = (
            f"Verze {APP_VERSION}  •  Zaškolení obsluhy"
            if role == "operator"
            else f"Verze {APP_VERSION}  •  Zaškolení seřizovače a správce"
        )

    def draw(canvas, doc):
        canvas.saveState()
        page_width, page_height = A4
        if doc.page > 1:
            canvas.setStrokeColor(BORDER)
            canvas.setLineWidth(0.6)
            canvas.line(42, page_height - 37, page_width - 42, page_height - 37)
            canvas.setFont("GuideSans-Bold", 7.3)
            canvas.setFillColor(NAVY)
            canvas.drawString(42, page_height - 29, label)
        canvas.setStrokeColor(BORDER)
        canvas.line(42, 34, page_width - 42, 34)
        canvas.setFont("GuideSans", 6.8)
        canvas.setFillColor(MUTED)
        canvas.drawString(42, 22, footer)
        canvas.drawRightString(page_width - 42, 22, f"{doc.page}")
        canvas.restoreState()

    return draw


def operator_pages(language):
    en = language == "en"
    shot = "en" if en else "cs"
    if en:
        return [
            [
                Spacer(1, 7 * mm),
                p("PRACTICAL WORKSTATION GUIDE", "CoverEyebrow"),
                p("PlanCheck<br/>Operator Training", "GuideTitle"),
                p(
                    "A step-by-step guide to identifying a part, entering "
                    "measurements, checking results and saving reports.",
                    "GuideSubtitle",
                ),
                callout(
                    "What you will learn",
                    "Select the correct part and operator, enter the serial "
                    "number and every measured value, understand OK/NOK, "
                    "review the PDF preview and verify both output files.",
                ),
                Spacer(1, 4 * mm),
                screenshot(f"{shot}-measure.png", 415, 350),
                p(
                    "Example measurement screen. Names and values shown are "
                    "illustrative; always follow the current inspection plan.",
                    "Caption",
                ),
                callout(
                    "Important",
                    "PlanCheck records and evaluates entered data; it does not "
                    "decide how a part is measured or released. For an NOK "
                    "result or uncertainty, follow the approved work procedure.",
                    alert=True,
                ),
            ],
            [
                p("1. Before you start", "SectionTitle"),
                p(
                    "A new installation has no parts or operators configured. "
                    "The setup technician or administrator must first create "
                    "the part, verify its characteristics and limits, add the "
                    "operator list and select output folders.",
                ),
                table(
                    ["Your responsibility", "Check"],
                    [
                        ["Select the part", "The part name matches the job and inspection plan."],
                        ["Select the operator", "Your own name is selected; do not use another person's name."],
                        ["Enter the serial number", "It identifies the exact physical item being measured."],
                        ["Enter every value", "Use the correct characteristic and unit; do not leave fields blank."],
                        ["Review and confirm", "Check the live PDF preview, then read the save status for both files."],
                    ],
                    [180, 325],
                ),
                Spacer(1, 4 * mm),
                p("Main navigation", "SubTitle"),
                p(
                    "<b>Measurement</b> is the entry form. <b>History</b> stores "
                    "archived measurements and SPC charts. <b>PDF preview</b> "
                    "shows the current measurement or SPC report without saving "
                    "it. <b>Settings</b> is for authorized setup staff (optionally "
                    "PIN-protected). The language menu (<b>CS / EN / DE</b>) and "
                    "theme controls only change display preferences. <b>Touch "
                    "mode</b> compacts the top bar and opens a numeric keypad; "
                    "<b>Barcode scanner mode</b> recognizes parts via Master DMC.",
                ),
                callout(
                    "Do not change part setup",
                    "Characteristics, units and tolerance limits affect "
                    "evaluation. If the screen does not match the approved "
                    "inspection plan, stop and contact the responsible person.",
                    alert=True,
                ),
            ],
            [
                p("2. Enter a measurement", "SectionTitle"),
                p(
                    "On the <b>Measurement</b> page, work from top to bottom "
                    "and verify the selected part before entering values.",
                ),
                table(
                    ["Order", "Field", "Action"],
                    [
                        ["1", "Product / part", "Select the exact part for the job (or let Barcode scanner mode auto-select via Master DMC)."],
                        ["2", "Operator", "Select your own name (Surname First Name) from the list."],
                        ["3", "Serial number", "Enter or scan the identifier from the item or job documents."],
                        ["4", "Measured values", "Enter each numeric value, or pick OK/NOK for Dimension OK / NOK; watch the live Filled X / Y bar."],
                    ],
                    [45, 130, 330],
                ),
                Spacer(1, 3 * mm),
                screenshot(f"{shot}-measure.png", 430, 360),
                p("Sample screen; the displayed measurements are not production data.", "Caption"),
                callout(
                    "Keyboard",
                    "Enter in the serial-number field moves to the first value. "
                    "Enter in a value moves to the next characteristic. Enter "
                    "on the last value focuses Confirm results without auto-saving. "
                    "Shortcuts: Ctrl+Enter confirm, Ctrl+P PDF preview, Alt+1/2/3 switch pages.",
                ),
                p(
                    "If the part, operator or characteristics are missing, do "
                    "not work around the setup. Contact the setup technician "
                    "or administrator.",
                ),
            ],
            [
                p("3. Understand OK and NOK", "SectionTitle"),
                p(
                    "The application compares each numeric value against the "
                    "configured two-sided or one-sided tolerance limits (e.g., "
                    "Ra ≤ 1.6 µm or ≥ 10 mm). Values on either limit count as "
                    "within tolerance; values outside are NOK. For Dimension "
                    "OK / NOK, select the inspection result directly.",
                ),
                table(
                    ["Status", "Meaning", "Example"],
                    [
                        ["OK (green)", "Within the configured range, including its limits.", "Two-sided 24.95–25.05 or one-sided ≤ 1.6; value 0.9 → OK."],
                        ["NOK (red)", "Below the lower limit or above the upper limit.", "Range ≤ 1.6; value 2.1 → NOK (confirmation dialog on save)."],
                    ],
                    [78, 237, 190],
                ),
                Spacer(1, 3 * mm),
                screenshot(f"{shot}-measure.png", 405, 340),
                p("Example with two-sided, one-sided (≤ 1.6 µm), and OK/NOK characteristics and live progress status.", "Caption"),
                callout(
                    "If a result is NOK or serial is duplicate",
                    "Check that the value, unit and characteristic are correct. "
                    "Do not change a value to make it pass. PlanCheck displays a "
                    "confirmation prompt before saving any NOK value or duplicate "
                    "serial number. Follow the approved work procedure.",
                    alert=True,
                ),
                p(
                    "The application allows an NOK result to be saved after "
                    "confirmation so the actual measurement can be recorded. "
                    "Saving files does not mean the product is approved or released.",
                ),
            ],
            [
                p("4. Review the report and save", "SectionTitle"),
                p(
                    "Open <b>PDF preview</b> (or press Ctrl+P) before confirming. "
                    "The preview shows the overall OK/NOK verdict, nominal values, "
                    "and tolerances, but does not save the final PDF by itself.",
                ),
                screenshot(f"{shot}-pdf.png", 405, 365),
                p("Illustrative measurement report preview; the layout may differ.", "Caption"),
                p("Check these details before confirming", "SubTitle"),
                bullet("<b>Identity:</b> selected part, serial number and operator."),
                bullet("<b>Measurements:</b> characteristic, quantity, nominal, unit, value and tolerance."),
                bullet("<b>Results:</b> overall and per-item OK/NOK statuses; follow the work procedure for NOK."),
                callout(
                    "Confirm results",
                    "Click <b>Confirm results</b> after the final review. PlanCheck "
                    "archives the measurement and creates the enabled DFQ and/or "
                    "PDF files. Read the status message to verify where each file was saved.",
                ),
                callout(
                    "Save error",
                    "The application may report that one file was saved while "
                    "the other failed. Check the message and destination before "
                    "trying again, so you do not create an unintended duplicate.",
                    alert=True,
                ),
                p("Measurement history &amp; SPC analysis", "SubTitle"),
                p(
                    "Every confirmed measurement is automatically archived on "
                    "the <b>History</b> page with filters by part, OK/NOK, search "
                    "text, and <b>date range (Date from – Date to)</b>, plus "
                    "localized <b>CSV export</b>. From a measurement detail you "
                    "can run <b>Create PDF report</b> or <b>Re-export DFQ</b>. "
                    "The <b>Analysis (SPC)</b> tab plots the trend chart with "
                    "selectable sample range (25/50/100/200/all), Cp/Cpk capability, "
                    "PNG export, and vector <b>SPC PDF report</b>.",
                ),
                bullet("By default the archive is stored in <b>Documents/PlanCheck/measurements</b> of the user who installed the application."),
                bullet("The administrator can select a custom archive folder in <b>Settings → Backup → Measurement archive folder</b>."),
                bullet("In a browser without the desktop app, measurements are stored locally in the browser."),
            ],
            [
                p("5. Start the next item", "SectionTitle"),
                p(
                    "After a successful save, PlanCheck clears the serial number "
                    "and measured values automatically so you can start the next "
                    "piece immediately (the selected part and operator remain). "
                    "Use <b>Clear form</b> any time to reset an unfinished entry.",
                ),
                p("Quick checklist", "SubTitle"),
                bullet("Correct part, operator and serial number."),
                bullet("Every characteristic is filled in with the correct unit."),
                bullet("OK/NOK statuses and the PDF preview have been checked."),
                bullet("The status confirms enabled DFQ/PDF outputs were saved."),
                bullet("Unfinished work is saved automatically as a per-part draft."),
                p("Common situations", "SubTitle"),
                table(
                    ["Situation", "Action"],
                    [
                        ["Part or operator missing", "Stop and ask the administrator to update the setup."],
                        ["Preview does not match", "Check the selected part and current form; refresh and review again."],
                        ["File did not save", "Read the status, check the destination and whether either file already exists."],
                        ["Need another part", "Each part keeps its own draft automatically; switching back restores unfinished values."],
                    ],
                    [150, 355],
                ),
                Spacer(1, 3 * mm),
                callout(
                    "Remember",
                    "Correct identification, honest measurement data and "
                    "verified saving matter more than speed. When uncertain, "
                    "pause and follow the approved work procedure. Ask the "
                    "administrator to perform application updates.",
                ),
            ],
        ]

    return [
        [
            Spacer(1, 7 * mm),
            p("PRAKTICKÝ PRŮVODCE PRO PRACOVIŠTĚ", "CoverEyebrow"),
            p("Zaškolení obsluhy<br/>PlanCheck", "GuideTitle"),
            p(
                "Postup pro výběr dílu, zápis měření, kontrolu výsledků "
                "a bezpečné uložení protokolů.",
                "GuideSubtitle",
            ),
            callout(
                "Co se obsluha naučí",
                "Vybrat správný díl a obsluhu, zadat sériové číslo i všechny "
                "naměřené hodnoty, rozpoznat OK/NOK, zkontrolovat náhled PDF "
                "a ověřit uložení obou souborů.",
            ),
            Spacer(1, 4 * mm),
            screenshot(f"{shot}-measure.png", 415, 350),
            p(
                "Ukázka obrazovky měření. Názvy a hodnoty jsou pouze "
                "ilustrační; vždy pracujte podle platného plánu kontroly.",
                "Caption",
            ),
            callout(
                "Důležité",
                "Aplikace eviduje a vyhodnocuje zadané údaje; neurčuje, jak "
                "výrobek měřit ani zda jej lze uvolnit. Při NOK nebo nejasnosti "
                "postupujte podle schváleného pracovního postupu.",
                alert=True,
            ),
        ],
        [
            p("1. Než začnete", "SectionTitle"),
            p(
                "Nová instalace nemá nastavené díly ani obsluhy. Seřizovač "
                "nebo správce nejprve založí díl, ověří jeho charakteristiky "
                "a tolerance, doplní seznam obsluh a nastaví cílové složky.",
            ),
            table(
                ["Vaše odpovědnost", "Kontrola"],
                [
                    ["Vybrat díl", "Označení odpovídá zakázce a plánu kontroly."],
                    ["Vybrat obsluhu", "Je vybráno vaše jméno; nepoužívejte jméno jiné osoby."],
                    ["Zadat sériové číslo", "Identifikuje konkrétní měřený kus."],
                    ["Zadat všechny hodnoty", "Použijte správnou charakteristiku a jednotku; nic nevynechejte."],
                    ["Zkontrolovat a potvrdit", "Projděte náhled PDF a přečtěte stav uložení obou souborů."],
                ],
                [180, 325],
            ),
            Spacer(1, 4 * mm),
            p("Hlavní navigace", "SubTitle"),
            p(
                "<b>Měření</b> je formulář pro zadávání. <b>Historie</b> zobrazuje "
                "archivovaná měření a SPC grafy. <b>Náhled PDF</b> zobrazí aktuální "
                "protokol měření nebo SPC, ale samo jej neuloží. <b>Nastavení</b> je "
                "určeno pověřeným osobám (volitelně chráněné PIN kódem). Nabídka jazyka "
                "(<b>CS / EN / DE</b>) a vzhledu nemění data. <b>Dotykový režim</b> "
                "zmenší horní lištu a otevře numerickou klávesnici; <b>Režim čtečky</b> "
                "automaticky rozpoznává díly podle vzorového DMC kódu.",
            ),
            callout(
                "Neměňte nastavení dílu",
                "Charakteristiky, jednotky a tolerance ovlivňují vyhodnocení. "
                "Pokud obrazovka neodpovídá schválenému plánu kontroly, "
                "zastavte se a kontaktujte odpovědnou osobu.",
                alert=True,
            ),
        ],
        [
            p("2. Zadejte měření", "SectionTitle"),
            p(
                "Na stránce <b>Měření</b> postupujte shora dolů a před zadáním "
                "hodnot ověřte, že je vybraný správný díl.",
            ),
            table(
                ["Pořadí", "Pole", "Postup"],
                [
                    ["1", "Označení výrobku", "Vyberte přesný díl (nebo jej nechte přepnout automaticky čtečkou podle vzorového DMC)."],
                    ["2", "Obsluha", "Vyberte své jméno (Příjmení Jméno) ze seznamu."],
                    ["3", "Sériové číslo", "Zadejte nebo naskenujte identifikátor kusu z výrobní dokumentace."],
                    ["4", "Naměřené hodnoty", "Zadejte číselnou hodnotu, nebo vyberte OK/NOK; sledujte ukazatel Vyplněno X / Y."],
                ],
                [45, 130, 330],
            ),
            Spacer(1, 3 * mm),
            screenshot(f"{shot}-measure.png", 430, 360),
            p("Ukázkové hodnoty na snímku nejsou výrobními daty.", "Caption"),
            callout(
                "Klávesnice",
                "Enter v poli sériového čísla přesune kurzor k první hodnotě. "
                "Enter v hodnotě přejde na další charakteristiku. Enter u poslední "
                "hodnoty přesune fokus na Potvrdit výsledky bez automatického uložení. "
                "Zkratky: Ctrl+Enter uložit, Ctrl+P náhled PDF, Alt+1/2/3 přepnutí stránek.",
            ),
            p(
                "Pokud díl, obsluha nebo charakteristiky chybí, neobcházejte "
                "nastavení. Kontaktujte seřizovače nebo správce.",
            ),
        ],
        [
            p("3. Jak číst OK a NOK", "SectionTitle"),
            p(
                "Aplikace porovnává číselnou hodnotu s nastavenými oboustrannými "
                "nebo jednostrannými tolerančními mezemi (např. Ra ≤ 1,6 µm nebo "
                "≥ 10 mm). Hodnoty přesně na mezi jsou OK; hodnoty mimo rozsah jsou "
                "NOK. U Rozměru OK / NOK vyberte výsledek kontroly přímo.",
            ),
            table(
                ["Stav", "Význam", "Příklad"],
                [
                    ["OK (zelená)", "V nastaveném rozsahu včetně mezí.", "Oboustranně 24,95–25,05 nebo jednostranně ≤ 1,6; hodnota 0,9 → OK."],
                    ["NOK (červená)", "Pod dolní nebo nad horní mezí.", "Rozsah ≤ 1,6; hodnota 2,1 → NOK (při uložení dotaz na potvrzení)."],
                ],
                [78, 237, 190],
            ),
            Spacer(1, 3 * mm),
            screenshot(f"{shot}-measure.png", 405, 340),
            p("Ukázka oboustranné, jednostranné (≤ 1,6 µm) i atributivní charakteristiky OK/NOK s ukazatelem průběhu.", "Caption"),
            callout(
                "Při výsledku NOK nebo duplicitním sériovém čísle",
                "Ověřte správnou hodnotu, jednotku a charakteristiku. Neměňte "
                "zadanou hodnotu jen proto, aby vyšla jako OK. Před uložením "
                "NOK hodnoty nebo již existujícího sériového čísla si PlanCheck "
                "vyžádá potvrzení. Postupujte podle schváleného pracovního postupu.",
                alert=True,
            ),
            p(
                "Aplikace umožňuje uložit i NOK po potvrzení, aby bylo možné "
                "zaznamenat skutečný výsledek. Uložení souborů neznamená "
                "schválení ani uvolnění výrobku.",
            ),
        ],
        [
            p("4. Zkontrolujte protokol a uložte", "SectionTitle"),
            p(
                "Před potvrzením otevřete <b>Náhled PDF</b> (nebo Ctrl+P). "
                "Náhled ukazuje celkový výsledek OK/NOK, nominály i tolerance, "
                "sám však nevytvoří ani neuloží výsledný soubor.",
            ),
            screenshot(f"{shot}-pdf.png", 405, 365),
            p("Ilustrační náhled protokolu; vzhled se může lišit.", "Caption"),
            p("Před potvrzením porovnejte", "SubTitle"),
            bullet("<b>Identifikaci:</b> vybraný díl, sériové číslo a obsluhu."),
            bullet("<b>Měření:</b> charakteristiku, měřenou veličinu, nominál, jednotku, hodnotu a toleranci."),
            bullet("<b>Výsledky:</b> celkový stav i jednotlivé stavy OK/NOK; při NOK dodržte pracovní postup."),
            callout(
                "Potvrdit výsledky",
                "Po závěrečné kontrole klikněte na <b>Potvrdit výsledky</b>. "
                "Aplikace uloží záznam do Historie a vytvoří zapnuté soubory "
                "DFQ a/nebo PDF. Přečtěte hlášení a ověřte, kam se každý soubor uložil.",
            ),
            callout(
                "Chyba při ukládání",
                "Aplikace může oznámit, že jeden soubor uložila, ale druhý ne. "
                "Před opakováním zkontrolujte hlášení a cílovou složku, abyste "
                "nevytvořili nechtěnou duplicitu.",
                alert=True,
            ),
            p("Historie měření a SPC analýza", "SubTitle"),
            p(
                "Každé potvrzené měření se automaticky archivuje na stránce "
                "<b>Historie</b> s filtry podle dílu, stavu OK/NOK, textu i "
                "<b>rozmezí data (Datum od – Datum do)</b> a lokalizovaným "
                "<b>exportem do CSV</b>. Z detailu měření lze znovu spustit "
                "<b>Vytvořit PDF protokol</b> i <b>Znovu vytvořit DFQ</b>. "
                "Záložka <b>Analýza (SPC)</b> vykresluje trendový graf s volitelným "
                "rozsahem vzorků (25/50/100/200/vše), způsobilostí Cp/Cpk, "
                "exportem PNG a vektorovým <b>SPC PDF protokolem</b>.",
            ),
            bullet("Ve výchozím nastavení se archiv ukládá do složky <b>Dokumenty/PlanCheck/measurements</b> uživatele, který aplikaci nainstaloval."),
            bullet("Správce může zvolit vlastní složku archivu v <b>Nastavení → Záloha → Složka archivu měření (Historie)</b>."),
            bullet("V prohlížeči bez desktopové aplikace se měření ukládají lokálně do úložiště prohlížeče."),
        ],
        [
            p("5. Připravte další kus", "SectionTitle"),
            p(
                "Po úspěšném uložení PlanCheck automaticky vymaže sériové číslo "
                "a naměřené hodnoty, takže můžete rovnou pokračovat dalším kusem "
                "(vybraný díl a obsluha zůstanou). Tlačítko <b>Vyčistit formulář</b> "
                "můžete použít kdykoliv pro ruční vymazání rozpracovaného zadání.",
            ),
            p("Rychlý kontrolní seznam", "SubTitle"),
            bullet("Správný díl, obsluha a sériové číslo."),
            bullet("Každá charakteristika je vyplněna se správnou jednotkou."),
            bullet("Stavy OK/NOK i náhled PDF jsou zkontrolovány."),
            bullet("Hlášení potvrzuje uložení zapnutých výstupů DFQ/PDF."),
            bullet("Rozpracované měření se automaticky ukládá jako koncept pro každý díl zvlášť."),
            p("Běžné situace", "SubTitle"),
            table(
                ["Situace", "Postup"],
                [
                    ["Chybí díl nebo obsluha", "Zastavte se a požádejte správce o doplnění."],
                    ["Náhled nesouhlasí", "Zkontrolujte formulář a díl; obnovte náhled a projděte jej znovu."],
                    ["Soubor se neuložil", "Přečtěte stav, zkontrolujte složku a ověřte, zda druhý soubor nevznikl."],
                    ["Je třeba jiný díl", "Každý díl si automaticky uchovává vlastní koncept; po návratu se hodnoty obnoví."],
                ],
                [150, 355],
            ),
            Spacer(1, 3 * mm),
            callout(
                "Zapamatujte si",
                "Správná identifikace, pravdivé výsledky a ověřené uložení jsou "
                "důležitější než rychlost. Při nejasnosti práci přerušte a "
                "postupujte podle schváleného pracovního postupu. Aktualizaci "
                "aplikace přenechte správci.",
            ),
        ],
    ]


def administrator_pages(language):
    en = language == "en"
    shot = "en-settings.png" if en else "cs-settings.png"
    if en:
        return [
            [
                Spacer(1, 7 * mm),
                p("CONFIGURATION AND HANDOVER GUIDE", "CoverEyebrow"),
                p("PlanCheck<br/>Setup Technician &amp; Administrator", "GuideTitle"),
                p(
                    "Prepare part data, operators and exports, then verify the "
                    "configuration before operators use it.",
                    "GuideSubtitle",
                ),
                callout(
                    "Who this guide is for",
                    "Setup technicians and administrators responsible for "
                    "parts, characteristics, tolerances, operator lists, "
                    "DFQ/PDF destinations and backups.",
                ),
                Spacer(1, 4 * mm),
                screenshot(shot, 415, 350),
                p("Settings screen; part header data are selected.", "Caption"),
                callout(
                    "Configuration is quality-critical",
                    "Incorrect part data or tolerance limits can lead to "
                    "incorrect status results. Configure only from approved "
                    "controlled documents and verify changes before handover.",
                    alert=True,
                ),
            ],
            [
                p("1. Create a part and define its data", "SectionTitle"),
                p(
                    "On first launch, a wizard lets you create the <b>main "
                    "administrator</b> (automatically added to the operator list) "
                    "and an optional <b>4–12 digit Settings PIN lock</b> (managed "
                    "later under <b>Settings → Admin &amp; PIN</b>). Open "
                    "<b>Settings → Parts</b>, click <b>Create new part</b> for a "
                    "clean empty part, then complete <b>Header</b> (including "
                    "optional <b>Master DMC</b> sample; First issue and Change "
                    "dates update automatically) and <b>Characteristics</b>.",
                ),
                screenshot(shot, 335, 285),
                p("The selected part is shown above the settings tabs.", "Caption"),
                table(
                    ["Characteristic field", "Configuration rule"],
                    [
                        ["Number and name", "Match the controlled inspection plan; reorder characteristics anytime with ↑ / ↓."],
                        ["Type and measured quantity", "Select the correct measurement type, quantity, and target Cpk (1, 1.33, or 1.67)."],
                        ["Unit", "Use the unit required by the measurement method and downstream report."],
                        ["Lower / upper limit", "Enter approved limits; for one-sided tolerances (e.g. Ra ≤ 1.6 µm), leave one limit blank."],
                        ["Nominal value", "Optional approved nominal value; verify it with the limits and export mapping."],
                    ],
                    [145, 360],
                ),
                Spacer(1, 3 * mm),
                callout(
                    "Duplicating a part",
                    "<b>Create new part</b> always starts a clean empty part. "
                    "To create a similar variant, use the <b>Duplicate</b> button "
                    "next to an existing part to clone its header and characteristics, "
                    "then review every copied field before use.",
                    alert=True,
                ),
            ],
            [
                p("2. Configure operators and DFQ export", "SectionTitle"),
                p("Operator list", "SubTitle"),
                p(
                    "Open <b>Settings → Operator</b> and add authorized names "
                    "in <b>Surname First Name</b> format (e.g. Smith John). Changes "
                    "save immediately and apply to all parts.",
                ),
                p("DFQ fields and file naming", "SubTitle"),
                p(
                    "In <b>Settings → DFQ settings</b>, review the mapping of "
                    "application data to K fields, K2009 values and the filename "
                    "template. Under <b>DFQ field mappings</b>, edit the shared "
                    "header separately from characteristic and result fields "
                    "for each selected type. Save all changes. The <code>{i}</code> "
                    "placeholder represents each characteristic. A new custom "
                    "numeric type copies the current Roughness mapping. "
                    "Dimension OK / NOK uses attribute type 1, K0020=1000 and "
                    "K0021=0 for OK or 1 for NOK. For one-sided numeric limits, "
                    "PlanCheck automatically emits K2120/{i}=0 or K2121/{i}=0 "
                    "when a limit is blank, and warns if characters outside "
                    "Windows-1250 are saved. Verify the output in Q-DAS / qs-STAT.",
                ),
                table(
                    ["Setting", "Check before release"],
                    [
                        ["Header K fields", "Part number, part name, drawing/revision and machine details use the expected K fields."],
                        ["Characteristic fields", "Characteristic number/name, unit, nominal value, limits and result map to the expected fields."],
                        ["K2009 by type", "Every assigned value, including any empty value, is approved for the receiving system."],
                        ["Filename template", "The generated name identifies the correct part and measurement; the .dfq extension is added automatically."],
                    ],
                    [140, 365],
                    font_size=7.1,
                ),
                p("DFQ destination", "SubTitle"),
                p(
                    "Select the target folder. By default, DFQ files are saved "
                    "directly in it. To use a shared subfolder, enter its name in "
                    "<b>Custom DFQ subfolder</b> and click <b>Save subfolder</b>. "
                    "Leave the field empty and save it to use no subfolder. "
                    "PlanCheck creates the subfolder when needed. Confirm the "
                    "account has permission to write there. In the desktop app, "
                    "the default path only sets where the selection dialog opens; "
                    "use <b>Select or change DFQ folder</b> to change the target.",
                ),
                callout(
                    "Export mapping must be tested",
                    "Create a controlled test export and validate the resulting "
                    "DFQ in the actual downstream system before production use.",
                    alert=True,
                ),
            ],
            [
                p("3. Configure PDF, appearance and backups", "SectionTitle"),
                p("PDF settings &amp; Appearance", "SubTitle"),
                p(
                    "In <b>Settings → PDF settings</b>, set the report title "
                    "and subtitle, filename template and target folder. Review "
                    "the live preview after changing the header. The filename "
                    "template supports <code>{{partName}}</code>, "
                    "<code>{{operator}}</code>, <code>{{serialNumber}}</code>, "
                    "<code>{{machineNumber}}</code> and <code>{{timestamp}}</code>; "
                    "the .pdf extension is added automatically. Under "
                    "<b>Settings → Appearance</b>, select Light/Dark mode and one "
                    "of <b>5 color palettes</b> (also synced to the splash screen "
                    "and SPC trend chart).",
                ),
                table(
                    ["Output", "Destination behaviour"],
                    [
                        ["DFQ", "Saved in the selected folder or its configured custom subfolder."],
                        ["PDF", "Saved in its separately selected folder."],
                        ["No destination selected", "The application uses its normal download/save flow; verify the actual destination."],
                    ],
                    [130, 375],
                ),
                p("Back up and restore", "SubTitle"),
                p(
                    "Use <b>Settings → Backup → Download backup</b> and store "
                    "the JSON file in an approved safe location. The backup "
                    "contains part data (including Master DMC), operators, the "
                    "administrator name, shared DFQ header, per-type mappings, "
                    "DFQ/PDF settings, theme and color palette. New backups "
                    "cannot be imported by older versions. Generated files, "
                    "selected target folders and the local PIN are excluded.",
                ),
                callout(
                    "Import replaces settings",
                    "Before importing, verify the backup file. A full import "
                    "replaces the corresponding settings. Select the DFQ and "
                    "PDF target folders again after restore.",
                    alert=True,
                ),
                p(
                    "Save each settings section with its own save button. "
                    "Check the confirmation message; deletion prompts offer a "
                    "short Undo period.",
                ),
                p("Measurement archive (History)", "SubTitle"),
                p(
                    "Confirmed measurements are archived as JSON files. By "
                    "default the archive is stored in "
                    "<b>Documents/PlanCheck/measurements</b> of the user who "
                    "installed the application — the application folder "
                    "(e.g. Program Files) is not writable. A custom folder can "
                    "be selected in <b>Settings → Backup → Measurement archive "
                    "folder (History)</b>; <b>Use default folder</b> restores "
                    "the default location. In the browser version the archive "
                    "lives in the browser's local storage.",
                ),
                callout(
                    "Back up the archive separately",
                    "The settings backup does not include the measurement "
                    "archive. Copy the archive folder (or the browser data) "
                    "separately before updates or reinstallations.",
                    alert=True,
                ),
            ],
            [
                p("4. Verify configuration and hand over", "SectionTitle"),
                p("Pre-production checklist", "SubTitle"),
                bullet("Part name and header values match the current controlled documents."),
                bullet("Characteristics, order, type, units, nominal values and limits have been independently checked."),
                bullet("Operator list contains the authorized names."),
                bullet("DFQ K-field mapping and K2009 values meet the downstream system specification."),
                bullet("DFQ and PDF folders are writable; test files are created in the expected locations."),
                bullet("A backup has been saved and its location recorded."),
                p("Run a controlled test", "SubTitle"),
                table(
                    ["Test", "Expected check"],
                    [
                        ["Value inside limits", "The live status is OK and both exports contain the expected value."],
                        ["Value on each limit", "The status is OK at the lower and upper limit."],
                        ["Value outside limits", "The status is NOK; follow the approved quality procedure and verify the actual data in exports."],
                        ["Save/output failure", "The error is visible and partial success (one file saved) is identified."],
                    ],
                    [155, 350],
                ),
                Spacer(1, 3 * mm),
                callout(
                    "Handover",
                    "Explain the operator workflow, NOK escalation, output "
                    "locations and who to contact. PlanCheck records and "
                    "evaluates data; it does not define the measurement method "
                    "or authorize product release.",
                    alert=True,
                ),
            ],
            [
                p("5. Update safely", "SectionTitle"),
                callout(
                    "Portable 0.9.5 and earlier",
                    "Do not use the built-in updater: it can delete files "
                    "including backups. Back up data outside the application "
                    "folder, download the new portable ZIP from "
                    '<link href="https://github.com/Gunbustercz/PlanCheck/releases">'
                    "PlanCheck Releases</link> and unpack it into a new folder.",
                    alert=True,
                ),
                Spacer(1, 4 * mm),
                p("Portable 0.9.6 and later", "SubTitle"),
                p(
                    "Before updating, finish the measurement and back up the "
                    "settings and output files separately. In <b>About</b>, "
                    "select <b>Check for updates</b> and confirm an available "
                    "safe portable update. Unsaved data are lost at restart. "
                    "While the package is downloading, a window with a download "
                    "progress bar is shown.",
                ),
                p(
                    "Allow enough free space for a copy of the complete "
                    "application folder. The updater verifies the package and "
                    "attempts to restore the previous version on failure. "
                    "After the new version confirms startup, the old copy is "
                    "removed. Follow any error message and keep separate backups.",
                ),
                p("Windows installer, Linux AppImage and Flatpak", "SubTitle"),
                p(
                    "For the <b>Windows installer</b> and <b>Linux AppImage</b>, "
                    "open <b>About → Check for updates</b>, confirm the download "
                    "(progress is displayed), and restart to install. For "
                    "<b>Linux Flatpak</b>, <b>About → Check for updates</b> "
                    "downloads and SHA-256 verifies the new <code>.flatpak</code> "
                    "bundle into <b>Documents/PlanCheck/updates</b>; click "
                    "<b>Open update</b> to install it in GNOME Software / Discover.",
                ),
            ],
        ]

    return [
        [
            Spacer(1, 7 * mm),
            p("PŘÍRUČKA PRO KONFIGURACI A PŘEDÁNÍ", "CoverEyebrow"),
            p("PlanCheck<br/>Zaškolení seřizovače a správce", "GuideTitle"),
            p(
                "Příprava údajů dílů, obsluh a exportů a ověření nastavení "
                "před předáním aplikace obsluze.",
                "GuideSubtitle",
            ),
            callout(
                "Pro koho je příručka určena",
                "Pro seřizovače a správce odpovědné za díly, charakteristiky, "
                "tolerance, seznam obsluh, cílové složky DFQ/PDF a zálohy.",
            ),
            Spacer(1, 4 * mm),
            screenshot(shot, 415, 350),
            p("Obrazovka nastavení s vybranými údaji hlavičky dílu.", "Caption"),
            callout(
                "Konfigurace ovlivňuje kvalitu",
                "Nesprávné údaje dílu nebo tolerance mohou vést k chybnému "
                "vyhodnocení. Nastavujte pouze podle schválených řízených "
                "dokumentů a změny před předáním ověřte.",
                alert=True,
            ),
        ],
        [
            p("1. Založte díl a zadejte jeho údaje", "SectionTitle"),
            p(
                "Při prvním spuštění aplikace nabídne průvodce vytvořením "
                "<b>hlavního správce</b> (automaticky se přidá do seznamu obsluh) "
                "a volitelného <b>4–12místného PIN zámku nastavení</b> (správa "
                "v <b>Nastavení → Správce a PIN</b>). V <b>Nastavení → Díly</b> "
                "tlačítkem <b>Založit nový díl</b> vytvoříte prázdný díl a vyplníte "
                "<b>Hlavičku</b> (včetně volitelného <b>vzorového DMC kódu</b>; "
                "Datum 1. vydání a Datum změny se udržují automaticky) a <b>Charakteristiky</b>.",
            ),
            screenshot(shot, 335, 285),
            p("Název vybraného dílu se zobrazuje nad skupinami karet nastavení.", "Caption"),
            table(
                ["Pole charakteristiky", "Pravidlo konfigurace"],
                [
                    ["Číslo a název", "Odpovídají řízenému plánu kontroly; pořadí lze kdykoliv měnit tlačítky ↑ / ↓."],
                    ["Typ a měřená veličina", "Zvolte správný druh měření, měřenou veličinu a cílové Cpk (1; 1,33; 1,67)."],
                    ["Jednotka", "Použijte jednotku odpovídající metodě měření a navazujícímu protokolu."],
                    ["Dolní / horní mez", "Zadejte schválené meze; u jednostranných tolerancí (např. Ra ≤ 1,6 µm) nechte jednu mez prázdnou."],
                    ["Nominální hodnota", "Volitelná schválená nominální hodnota; ověřte ji vůči mezím i exportu."],
                ],
                [145, 360],
            ),
            Spacer(1, 3 * mm),
            callout(
                "Duplikování dílu",
                "Tlačítko <b>Založit nový díl</b> vždy vytvoří čistý prázdný díl. "
                "Pro rychlé založení podobné varianty použijte tlačítko <b>Duplikovat</b> "
                "u existujícího dílu (zkopíruje hlavičku i charakteristiky) a každou "
                "převzatou hodnotu před použitím pečlivě zkontrolujte.",
                alert=True,
            ),
        ],
        [
            p("2. Nastavte obsluhy a export DFQ", "SectionTitle"),
            p("Seznam obsluh", "SubTitle"),
            p(
                "V <b>Nastavení → Obsluha</b> přidejte oprávněná jména ve formátu "
                "<b>Příjmení Jméno</b> (např. Novák Jan). Změny se ukládají ihned "
                "a platí společně pro všechny díly.",
            ),
            p("Pole DFQ a název souboru", "SubTitle"),
            p(
                "V <b>Nastavení → Nastavení DFQ</b> zkontrolujte mapování údajů "
                "aplikace na pole K, hodnoty K2009 a šablonu názvu souboru. "
                "V části <b>Mapování polí DFQ</b> upravte společnou hlavičku "
                "a zvlášť pole charakteristiky a výsledku pro každý vybraný typ. "
                "Všechny změny uložte. Zápis <code>{i}</code> označuje jednotlivé "
                "charakteristiky. Nový vlastní číselný typ převezme aktuální "
                "mapování Drsnosti. Rozměr OK / NOK používá atributivní typ 1, "
                "K0020=1000 a K0021=0 pro OK nebo 1 pro NOK. U jednostranných "
                "číselných tolerancí PlanCheck automaticky zapisuje K2120/{i}=0 "
                "nebo K2121/{i}=0 pro prázdnou mez a upozorní na znaky mimo "
                "Windows-1250. Výstup vždy ověřte v systému Q-DAS / qs-STAT.",
            ),
            table(
                ["Nastavení", "Kontrola před uvolněním konfigurace"],
                [
                    ["Hlavičková pole K", "Číslo a název dílu, výkres/revize a údaje stroje míří do očekávaných polí."],
                    ["Pole charakteristik", "Číslo/název, jednotka, nominální hodnota, meze a výsledek odpovídají specifikaci."],
                    ["K2009 podle typu", "Každá přiřazená hodnota včetně případné prázdné je pro navazující systém schválena."],
                    ["Šablona názvu", "Název identifikuje správný díl a měření; přípona .dfq se doplní automaticky."],
                ],
                [140, 365],
                font_size=7.1,
            ),
            p("Cílová složka DFQ", "SubTitle"),
            p(
                "Vyberte cílovou složku. Ve výchozím stavu se DFQ ukládá "
                "přímo do ní. Chcete-li použít společnou podsložku, zadejte její "
                "název do pole <b>Vlastní podsložka pro DFQ</b> a klikněte na "
                "<b>Uložit podsložku</b>. Pro ukládání bez podsložky pole "
                "vyprázdněte a uložte. PlanCheck ji vytvoří při ukládání, "
                "pokud chybí. Ověřte oprávnění účtu k zápisu. V desktopové "
                "aplikaci výchozí cesta určuje jen otevření dialogu; skutečný "
                "cíl změníte tlačítkem <b>Vybrat nebo změnit složku pro DFQ</b>.",
            ),
            callout(
                "Mapování exportu otestujte",
                "Vytvořte řízený testovací export a ověřte výsledný DFQ v "
                "reálném navazujícím systému ještě před výrobním použitím.",
                alert=True,
            ),
        ],
        [
            p("3. Nastavte PDF, vzhled a zálohování", "SectionTitle"),
            p("Nastavení PDF a vzhledu", "SubTitle"),
            p(
                "V <b>Nastavení → Nastavení PDF</b> zadejte hlavní nadpis "
                "protokolu, podnadpis, šablonu názvu a cílovou složku. Po "
                "změně hlavičky ověřte živý náhled. Šablona podporuje proměnné "
                "<code>{{partName}}</code>, <code>{{operator}}</code>, "
                "<code>{{serialNumber}}</code>, <code>{{machineNumber}}</code> "
                "a <code>{{timestamp}}</code>; přípona .pdf se doplní automaticky. "
                "V <b>Nastavení → Vzhled</b> zvolte světlý/tmavý režim a jednu z "
                "<b>5 barevných palet</b> (promítají se i do splash obrazovky a SPC grafu).",
            ),
            table(
                ["Výstup", "Chování cílové složky"],
                [
                    ["DFQ", "Uloží se do vybrané složky nebo její nastavené vlastní podsložky."],
                    ["PDF", "Uloží se do samostatně vybrané složky."],
                    ["Bez vybrané složky", "Použije se běžný způsob stažení/uložení; ověřte skutečné umístění."],
                ],
                [130, 375],
            ),
            p("Záloha a obnova", "SubTitle"),
            p(
                "Použijte <b>Nastavení → Záloha → Stáhnout zálohu</b> a JSON "
                "soubor uložte na schválené bezpečné místo. Záloha obsahuje "
                "údaje dílů (včetně vzorového DMC), obsluhy, jméno správce, "
                "společnou hlavičku DFQ, mapování pro jednotlivé typy, nastavení "
                "DFQ/PDF, motiv a barevnou paletu. Nové zálohy nelze importovat "
                "do starších verzí. Výsledné soubory, cílové složky a lokální PIN "
                "nejsou součástí zálohy.",
            ),
            callout(
                "Import nahrazuje nastavení",
                "Před importem ověřte soubor zálohy. Úplný import nahradí "
                "odpovídající nastavení. Po obnově znovu vyberte cílové "
                "složky DFQ a PDF.",
                alert=True,
            ),
            p(
                "Každou část nastavení ukládejte jejím vlastním tlačítkem. "
                "Ověřte potvrzovací hlášení; po smazání je krátce dostupné "
                "tlačítko Vrátit zpět.",
            ),
            p("Archiv měření (Historie)", "SubTitle"),
            p(
                "Potvrzená měření se archivují jako soubory JSON. Ve výchozím "
                "nastavení se archiv ukládá do složky "
                "<b>Dokumenty/PlanCheck/measurements</b> uživatele, který "
                "aplikaci nainstaloval — do složky aplikace (např. Program "
                "Files) nelze zapisovat. Vlastní složku lze vybrat v "
                "<b>Nastavení → Záloha → Složka archivu měření (Historie)</b>; "
                "tlačítko <b>Použít výchozí složku</b> obnoví výchozí umístění. "
                "V prohlížeči bez desktopové aplikace je archiv uložen lokálně "
                "v úložišti prohlížeče.",
            ),
            callout(
                "Archiv zálohujte zvlášť",
                "Záloha nastavení neobsahuje archiv měření. Před aktualizací "
                "nebo přeinstalací zkopírujte složku archivu (případně data "
                "prohlížeče) samostatně.",
                alert=True,
            ),
        ],
        [
            p("4. Ověřte konfiguraci a předejte ji", "SectionTitle"),
            p("Kontrolní seznam před výrobním použitím", "SubTitle"),
            bullet("Název dílu a údaje hlavičky odpovídají aktuálním řízeným dokumentům."),
            bullet("Charakteristiky, pořadí, typy, jednotky, nominály a meze byly nezávisle zkontrolovány."),
            bullet("Seznam obsahuje oprávněná jména obsluh."),
            bullet("Mapování K polí a hodnoty K2009 odpovídají specifikaci navazujícího systému."),
            bullet("Složky DFQ/PDF jsou zapisovatelné a testovací soubory vznikají na očekávaných místech."),
            bullet("Záloha byla vytvořena a její umístění je zaznamenané."),
            p("Proveďte řízený test", "SubTitle"),
            table(
                ["Test", "Co ověřit"],
                [
                    ["Hodnota uvnitř mezí", "Zobrazí se OK a oba exporty obsahují očekávanou hodnotu."],
                    ["Hodnota přesně na obou mezích", "Na dolní i horní mezi se zobrazí OK."],
                    ["Hodnota mimo meze", "Zobrazí se NOK; dodrží se schválený kvalitativní postup a výstup obsahuje skutečnou hodnotu."],
                    ["Chyba při ukládání", "Chyba je viditelná a aplikace rozliší částečný úspěch jednoho souboru."],
                ],
                [155, 350],
            ),
            Spacer(1, 3 * mm),
            callout(
                "Předání obsluze",
                "Vysvětlete postup měření, eskalaci NOK, umístění výstupů a "
                "kontaktní osobu. PlanCheck eviduje a vyhodnocuje údaje; "
                "neurčuje metodu měření ani neschvaluje uvolnění výrobku.",
                alert=True,
            ),
        ],
        [
            p("5. Bezpečně aktualizujte aplikaci", "SectionTitle"),
            callout(
                "Portable 0.9.5 a starší",
                "Nepoužívejte vestavěný aktualizátor: může smazat soubory "
                "včetně záloh. Zálohujte data mimo složku aplikace, stáhněte "
                'nový portable ZIP z <link href="https://github.com/Gunbustercz/PlanCheck/releases">'
                "vydání PlanCheck</link> a rozbalte jej do nové složky.",
                alert=True,
            ),
            Spacer(1, 4 * mm),
            p("Portable 0.9.6 a novější", "SubTitle"),
            p(
                "Před aktualizací dokončete měření a samostatně zálohujte "
                "nastavení i výstupní soubory. V <b>O aplikaci</b> zvolte "
                "<b>Zkontrolovat aktualizace</b> a případnou bezpečnou portable "
                "aktualizaci potvrďte. Při restartu se neuložené údaje ztratí. "
                "Během stahování balíčku se zobrazuje okno s průběhem stahování.",
            ),
            p(
                "Ponechte dostatek volného místa pro kopii celé složky "
                "aplikace. Aktualizátor ověří balíček a při chybě se pokusí "
                "obnovit původní verzi. Po potvrzeném spuštění nové verze "
                "původní kopii odstraní. Řiďte se chybovým hlášením a vždy "
                "uchovávejte samostatné zálohy.",
            ),
            p("Windows instalátor, Linux AppImage a Flatpak", "SubTitle"),
            p(
                "Pro <b>Windows instalátor</b> i <b>Linux AppImage</b> otevřete "
                "<b>O aplikaci → Zkontrolovat aktualizace</b>, potvrďte stažení "
                "(zobrazí se průběh) a po stažení aplikaci restartujte. Pro "
                "<b>Linux Flatpak</b> tlačítko <b>Zkontrolovat aktualizace</b> "
                "stáhne a ověří SHA-256 balíček <code>.flatpak</code> do "
                "<b>Dokumenty/PlanCheck/updates</b>; tlačítkem <b>Otevřít "
                "aktualizaci</b> jej nainstalujete v GNOME Software / Discover.",
            ),
        ],
    ]


def build_pdf(role, language, pages, output, title, subject):
    doc = SimpleDocTemplate(
        str(output),
        pagesize=A4,
        rightMargin=42,
        leftMargin=42,
        topMargin=53,
        bottomMargin=46,
        title=title,
        author="PlanCheck",
        creator=f"PlanCheck {APP_VERSION}",
        subject=subject,
        pageCompression=1,
    )
    story = []
    for index, content in enumerate(pages):
        if index and (role != "administrator" or index == 1):
            story.append(PageBreak())
        elif index:
            story.append(Spacer(1, 6 * mm))
        if role == "administrator":
            for item in content:
                if isinstance(item, Paragraph) and item.style.name in ("SectionTitle", "SubTitle"):
                    item.keepWithNext = True
        story.extend(content)
    chrome = page_chrome(language, role)
    doc.build(story, onFirstPage=chrome, onLaterPages=chrome)
    print(output.relative_to(ROOT))


def main():
    guides = [
        (
            "operator",
            "cs",
            operator_pages("cs"),
            DOCS / "PlanCheck-skoleni-obsluhy-CS.pdf",
            "PlanCheck – zaškolení obsluhy",
            "Česká příručka pro obsluhu měření.",
        ),
        (
            "administrator",
            "cs",
            administrator_pages("cs"),
            DOCS / "PlanCheck-skoleni-serizovace-a-spravce-CS.pdf",
            "PlanCheck – zaškolení seřizovače a správce",
            "Česká příručka pro konfiguraci a předání aplikace.",
        ),
        (
            "operator",
            "en",
            operator_pages("en"),
            DOCS / "PlanCheck-operator-training-EN.pdf",
            "PlanCheck – Operator Training",
            "English operator training guide.",
        ),
        (
            "administrator",
            "en",
            administrator_pages("en"),
            DOCS / "PlanCheck-setup-admin-training-EN.pdf",
            "PlanCheck – Setup Technician and Administrator Training",
            "English configuration and handover guide.",
        ),
    ]
    for role, language, pages, output, title, subject in guides:
        build_pdf(role, language, pages, output, title, subject)


if __name__ == "__main__":
    main()
