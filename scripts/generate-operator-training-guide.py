#!/usr/bin/env python3
"""Build the Czech PlanCheck operator-training PDF from the bundled screenshots."""

from pathlib import Path
import sys

try:
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_CENTER, TA_LEFT
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import (
        Image,
        KeepTogether,
        PageBreak,
        Paragraph,
        SimpleDocTemplate,
        Spacer,
        Table,
        TableStyle,
    )
    from reportlab.lib.utils import ImageReader
except ImportError as error:
    raise SystemExit(
        "Pro vytvoření PDF je potřeba knihovna ReportLab. "
        "Nainstalujte ji příkazem: python3 -m pip install reportlab"
    ) from error


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs" / "PlanCheck-skoleni-obsluhy.pdf"
SCREENSHOTS = ROOT / "docs" / "screenshots"

NAVY = colors.HexColor("#183553")
BLUE = colors.HexColor("#3479bd")
PALE_BLUE = colors.HexColor("#edf4fb")
PALE_GREEN = colors.HexColor("#eaf5ee")
PALE_RED = colors.HexColor("#faeaea")
TEXT = colors.HexColor("#263746")
MUTED = colors.HexColor("#5c6e7d")
BORDER = colors.HexColor("#d5e1ed")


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
        fontSize=12,
        leading=17,
        textColor=MUTED,
        spaceAfter=12,
    )
)
styles.add(
    ParagraphStyle(
        name="SectionTitle",
        fontName="GuideSans-Bold",
        fontSize=17,
        leading=21,
        textColor=NAVY,
        spaceBefore=1,
        spaceAfter=8,
    )
)
styles.add(
    ParagraphStyle(
        name="SubTitle",
        fontName="GuideSans-Bold",
        fontSize=11,
        leading=15,
        textColor=NAVY,
        spaceBefore=5,
        spaceAfter=4,
    )
)
styles.add(
    ParagraphStyle(
        name="GuideBody",
        fontName="GuideSans",
        fontSize=9,
        leading=13,
        textColor=TEXT,
        spaceAfter=5,
    )
)
styles.add(
    ParagraphStyle(
        name="GuideSmall",
        fontName="GuideSans",
        fontSize=8,
        leading=11,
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
        spaceAfter=3,
    )
)
styles.add(
    ParagraphStyle(
        name="TableHead",
        fontName="GuideSans-Bold",
        fontSize=8,
        leading=10,
        textColor=colors.white,
    )
)
styles.add(
    ParagraphStyle(
        name="TableCell",
        fontName="GuideSans",
        fontSize=7.6,
        leading=10,
        textColor=TEXT,
    )
)
styles.add(
    ParagraphStyle(
        name="CalloutTitle",
        fontName="GuideSans-Bold",
        fontSize=9,
        leading=12,
        textColor=NAVY,
        spaceAfter=3,
    )
)
styles.add(
    ParagraphStyle(
        name="CalloutBody",
        fontName="GuideSans",
        fontSize=8.5,
        leading=12,
        textColor=TEXT,
    )
)
styles.add(
    ParagraphStyle(
        name="Caption",
        fontName="GuideSans",
        fontSize=7.5,
        leading=10,
        alignment=TA_CENTER,
        textColor=MUTED,
        spaceBefore=4,
        spaceAfter=6,
    )
)
styles.add(
    ParagraphStyle(
        name="CoverEyebrow",
        fontName="GuideSans-Bold",
        fontSize=9,
        leading=12,
        textColor=BLUE,
        spaceAfter=7,
    )
)


def p(text, style="GuideBody"):
    return Paragraph(text, styles[style])


def bullet(text):
    return Paragraph(f"•&nbsp;&nbsp;{text}", styles["GuideBullet"])


def callout(title, body, background=PALE_BLUE, accent=BLUE):
    box = Table(
        [[p(title, "CalloutTitle")], [p(body, "CalloutBody")]],
        colWidths=[505],
        hAlign="LEFT",
    )
    box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), background),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                ("LINEBEFORE", (0, 0), (0, -1), 3, accent),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, 0), 8),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 2),
                ("TOPPADDING", (0, 1), (-1, 1), 1),
                ("BOTTOMPADDING", (0, 1), (-1, 1), 8),
            ]
        )
    )
    return box


def table(headers, rows, widths, font_size=7.6):
    cell_style = ParagraphStyle(
        f"TableCell{font_size}",
        parent=styles["TableCell"],
        fontSize=font_size,
        leading=font_size + 2.5,
    )
    data = [[Paragraph(value, styles["TableHead"]) for value in headers]]
    data.extend(
        [[Paragraph(value, cell_style) for value in row] for row in rows]
    )
    result = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT")
    result.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PALE_BLUE]),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    return result


def screenshot(filename, max_width=490, max_height=500):
    path = SCREENSHOTS / filename
    if not path.exists():
        raise SystemExit(f"Chybí obrázek: {path}")
    width, height = ImageReader(str(path)).getSize()
    scale = min(max_width / width, max_height / height)
    return Image(str(path), width=width * scale, height=height * scale)


def page_chrome(canvas, doc):
    canvas.saveState()
    page_width, page_height = A4
    if doc.page > 1:
        canvas.setStrokeColor(BORDER)
        canvas.setLineWidth(0.6)
        canvas.line(42, page_height - 37, page_width - 42, page_height - 37)
        canvas.setFont("GuideSans-Bold", 7.5)
        canvas.setFillColor(NAVY)
        canvas.drawString(42, page_height - 29, "PLANCHECK  |  ZAŠKOLENÍ OBSLUHY")
    canvas.setStrokeColor(BORDER)
    canvas.line(42, 34, page_width - 42, 34)
    canvas.setFont("GuideSans", 7)
    canvas.setFillColor(MUTED)
    canvas.drawString(42, 22, "Verze 0.9.2  •  Interní pomůcka k obsluze aplikace")
    canvas.drawRightString(page_width - 42, 22, f"Strana {doc.page}")
    canvas.restoreState()


doc = SimpleDocTemplate(
    str(OUTPUT),
    pagesize=A4,
    rightMargin=42,
    leftMargin=42,
    topMargin=53,
    bottomMargin=46,
    title="PlanCheck – zaškolení obsluhy",
    author="PlanCheck",
    subject="Praktický návod pro obsluhu měření a ukládání výsledků",
    pageCompression=1,
)

story = []

# 1. Úvod
story.extend(
    [
        Spacer(1, 9 * mm),
        p("PRAKTICKÝ PRŮVODCE PRO PRACOVIŠTĚ", "CoverEyebrow"),
        p("Zaškolení obsluhy<br/>PlanCheck", "GuideTitle"),
        p(
            "Jak připravit měření, správně zadat hodnoty, vyhodnotit toleranci "
            "a bezpečně uložit protokol.",
            "GuideSubtitle",
        ),
        callout(
            "Co se obsluha naučí",
            "Vybrat správný díl a obsluhu, zapsat sériové číslo, zadat všechny "
            "hodnoty, rozpoznat OK/NOK, zkontrolovat náhled PDF a ověřit uložení "
            "souborů DFQ a PDF.",
        ),
        Spacer(1, 5 * mm),
        screenshot("cs-measure.png", max_width=415, max_height=350),
        p(
            "Obrazovka měření. Ukázkové názvy a hodnoty na snímcích jsou pouze "
            "ilustrační – vždy pracujte podle platného plánu kontroly.",
            "Caption",
        ),
        callout(
            "Zásada pro každé měření",
            "Aplikace eviduje a vyhodnocuje zadané údaje; neurčuje, jak výrobek "
            "měřit ani zda jej lze uvolnit. Při NOK nebo nejasnosti postupujte "
            "podle schváleného pracovištního postupu.",
            background=PALE_RED,
            accent=colors.HexColor("#b4232d"),
        ),
        PageBreak(),
    ]
)

# 2. Role a rychlý přehled
story.extend(
    [
        p("1. Než začnete", "SectionTitle"),
        p(
            "PlanCheck se používá k ručnímu zadání naměřených údajů a tvorbě "
            "výstupních souborů. Před prvním použitím musí být aplikace "
            "nakonfigurována pro konkrétní díl a navazující systém.",
        ),
        p("Kdo co připravuje", "SubTitle"),
        table(
            ["Role", "Odpovědnost"],
            [
                [
                    "Správce / seřizovač",
                    "Založí díly, vyplní hlavičky, charakteristiky a tolerance, "
                    "spravuje seznam obsluh, cílové složky a mapování exportu.",
                ],
                [
                    "Obsluha",
                    "Vybere předepsaný díl a své jméno, zaznamená sériové číslo "
                    "a naměřené hodnoty, zkontroluje výsledek a uloží soubory.",
                ],
            ],
            [116, 389],
        ),
        Spacer(1, 4 * mm),
        callout(
            "Neměňte nastavení dílu bez oprávnění",
            "Název charakteristiky, měřicí jednotka a toleranční meze ovlivňují "
            "vyhodnocení. V případě nesouladu s plánem kontroly měření zastavte "
            "a požádejte odpovědnou osobu o opravu konfigurace.",
            background=PALE_RED,
            accent=colors.HexColor("#b4232d"),
        ),
        p("Rychlý postup každého kusu", "SubTitle"),
        table(
            ["Krok", "Co udělat", "Kontrola"],
            [
                ["1", "Vybrat výrobek/díl.", "Označení odpovídá zakázce a plánu."],
                ["2", "Vybrat obsluhu a zadat sériové číslo.", "Identita kusu je správná."],
                ["3", "Zadat každou naměřenou hodnotu.", "Je vyplněno vše; každé OK/NOK je přečteno."],
                ["4", "Otevřít náhled PDF.", "Údaje a výsledky odpovídají právě měřenému kusu."],
                ["5", "Potvrdit výsledky.", "Zobrazilo se potvrzení uložení DFQ i PDF."],
            ],
            [34, 226, 245],
        ),
        Spacer(1, 4 * mm),
        p("Co uvidíte v horní liště", "SubTitle"),
        p(
            "<b>Měření</b> je pracovní formulář, <b>Náhled PDF</b> otevře "
            "protokol pro kontrolu a <b>Nastavení</b> slouží ke konfiguraci. "
            "Přepínače vpravo mění jazyk a vzhled; samy o sobě nemění naměřené "
            "hodnoty. Nastavení může měnit jen pověřená osoba.",
        ),
        PageBreak(),
    ]
)

# 3. Příprava dílu
story.extend(
    [
        p("2. Příprava dílu a tolerancí", "SectionTitle"),
        p(
            "Nová instalace nemá předvyplněné díly ani obsluhy. Správce v "
            "<b>Nastavení → Díly</b> založí díl a následně vyplní jeho "
            "<b>Hlavičku</b> a <b>Charakteristiky</b>. Vybraný díl se použije "
            "i na stránce měření.",
        ),
        p(
            "Na obrázku je karta Hlavička. Přepínače v Nastavení jsou rozdělené "
            "na data dílu a systém/export; hlavička a charakteristiky se "
            "nastavují pro vybraný díl.",
            "GuideSmall",
        ),
        Spacer(1, 2 * mm),
        screenshot("cs-settings.png", max_width=365, max_height=390),
        p("Příklad obrazovky nastavení hlavičky dílu.", "Caption"),
        p("Co znamenají údaje charakteristiky", "SubTitle"),
        table(
            ["Údaj", "Vysvětlení pro obsluhu"],
            [
                ["Číslo a název", "Jednoznačně identifikují kontrolovanou položku podle plánu."],
                ["Typ a měřená veličina", "Popisují, co se měří (např. drsnost nebo průměr) a jak se hodnota zobrazuje."],
                ["Jednotka", "Jednotka, ve které se zadává výsledek. Zkontrolujte ji před přepisem."],
                ["Dolní / horní mez", "Povolený interval. Aplikace označí hodnotu mimo tento rozsah jako NOK."],
                ["Nominální hodnota", "Referenční hodnota pro charakteristiku; konfiguraci ověřuje správce podle dokumentace."],
            ],
            [128, 377],
        ),
        Spacer(1, 3 * mm),
        callout(
            "Před spuštěním výroby",
            "Správce musí porovnat hlavičku, pořadí charakteristik, jednotky a "
            "meze s aktuálním schváleným plánem kontroly. Změny uloží tlačítkem "
            "v příslušné kartě a ověří je na zkušebním kusu.",
        ),
        PageBreak(),
    ]
)

# 4. Operátor, soubory a záloha
story.extend(
    [
        p("3. Obsluha, složky a záloha", "SectionTitle"),
        p("Seznam obsluh", "SubTitle"),
        p(
            "V <b>Nastavení → Obsluha</b> správce přidá jména, která se pak "
            "nabízejí při měření. Pokud není dostupné vaše jméno, nepoužívejte "
            "jméno jiné osoby – požádejte správce o doplnění seznamu.",
        ),
        p("Kam aplikace ukládá výstupy", "SubTitle"),
        table(
            ["Výstup", "Chování"],
            [
                [
                    "DFQ",
                    "Pokud je vybraná cílová složka, soubor se uloží do její "
                    "podsložky <b>FG4</b> (vytvoří se automaticky).",
                ],
                [
                    "PDF",
                    "Pokud je vybraná cílová složka PDF, protokol se uloží tam.",
                ],
                [
                    "Bez vybrané složky",
                    "Aplikace nabídne stažení/uložení obvyklým způsobem. "
                    "Zkontrolujte, kam soubor skutečně uložil systém.",
                ],
            ],
            [120, 385],
        ),
        Spacer(1, 4 * mm),
        callout(
            "DFQ a PDF jsou dva samostatné soubory",
            "Po potvrzení ověřte hlášení aplikace. Může oznámit, že jeden soubor "
            "byl uložen, ale druhý se nepodařilo uložit. V takovém případě "
            "zkontrolujte cílovou složku a závadu vyřešte před pokračováním.",
            background=PALE_RED,
            accent=colors.HexColor("#b4232d"),
        ),
        p("Záloha nastavení", "SubTitle"),
        p(
            "Správce pravidelně otevře <b>Nastavení → Záloha → Stáhnout zálohu</b> "
            "a bezpečně uloží JSON soubor. Záloha obsahuje konfiguraci dílů, "
            "obsluh, DFQ/PDF a vzhledu; neobsahuje vytvořené protokoly ani výběr "
            "cílových složek. Po obnově je nutné cílové složky vybrat znovu.",
        ),
        Spacer(1, 4 * mm),
        table(
            ["Téma", "Postup / význam"],
            [
                ["Název souboru", "Šablony názvů DFQ a PDF nastavuje správce. Před uložením zkontrolujte, že název patří správnému dílu a kusu."],
                ["PDF hlavička", "Nadpis a podnadpis protokolu lze změnit v Nastavení PDF; změnu ověřte v náhledu."],
                ["Změna dílu", "Přepnutí vybraného dílu při měření vymaže zadané sériové číslo a hodnoty."],
            ],
            [115, 390],
        ),
        PageBreak(),
    ]
)

# 5. Vyplnění měření
story.extend(
    [
        p("4. Založení a vyplnění měření", "SectionTitle"),
        p(
            "Na stránce <b>Měření</b> postupujte vždy zleva doprava a shora dolů. "
            "Před zápisem hodnot se ujistěte, že je vybraný správný díl.",
        ),
        table(
            ["Pořadí", "Pole", "Jak postupovat"],
            [
                ["1", "Označení výrobku", "Vyberte přesný díl podle výrobního příkazu / plánu."],
                ["2", "Obsluha", "Vyberte své jméno ze seznamu."],
                ["3", "Sériové číslo", "Opište identifikátor měřeného kusu bez záměny znaků."],
                ["4", "Naměřené hodnoty", "Zadejte každou hodnotu do odpovídající charakteristiky a zkontrolujte jednotku i stav."],
            ],
            [48, 132, 325],
        ),
        Spacer(1, 3 * mm),
        screenshot("cs-measure.png", max_width=450, max_height=430),
        p(
            "Příklad obsahuje čtyři charakteristiky. Čísla 0,9; 1,2; 2,4 a 7,1 "
            "jsou pouze ukázková a nejsou výrobními daty.",
            "Caption",
        ),
        callout(
            "Klávesnice",
            "Enter v poli sériového čísla přesune kurzor k první naměřené "
            "hodnotě. Enter v hodnotě přejde na další charakteristiku. "
            "Enter u poslední hodnoty výsledky sám nepotvrdí.",
        ),
        Spacer(1, 3 * mm),
        p(
            "Pokud je seznam charakteristik prázdný, chybí obsluha nebo nelze "
            "záznam potvrdit, nepokračujte obcházením kontroly. Kontaktujte "
            "správce konfigurace.",
        ),
        PageBreak(),
    ]
)

# 6. Tolerance a NOK
story.extend(
    [
        p("5. Jak číst OK a NOK", "SectionTitle"),
        p(
            "Aplikace porovnává zadanou číselnou hodnotu s dolní a horní "
            "toleranční mezí uloženou u charakteristiky. Hodnota na mezi se "
            "počítá jako v toleranci; hodnota pod dolní nebo nad horní mezí "
            "je mimo toleranci.",
        ),
        table(
            ["Stav", "Význam", "Příklad"],
            [
                ["OK (zelená)", "Hodnota je v nastaveném rozsahu včetně mezí.", "Rozsah 0–1,6; hodnota 0,9 → OK."],
                ["NOK (červená)", "Hodnota je nižší než dolní nebo vyšší než horní mez.", "Rozsah 0–6,3; hodnota 7,1 → NOK."],
            ],
            [78, 237, 190],
        ),
        Spacer(1, 4 * mm),
        screenshot("cs-measure.png", max_width=420, max_height=390),
        p(
            "Na ukázce je poslední hodnota 7,1 μm nad horní mezí 6,3 μm, proto "
            "je označena NOK. Všechna data na obrázku jsou demonstrační.",
            "Caption",
        ),
        callout(
            "Co dělat při NOK",
            "NOK není pokyn k přepsání hodnoty ani důkaz, že je možné kus uvolnit. "
            "Zkontrolujte, zda jste zapsali správnou hodnotu a jednotku. Pokud "
            "výsledek odpovídá měření, postupujte podle pravidel pracoviště "
            "(např. informujte odpovědnou osobu a oddělte kus).",
            background=PALE_RED,
            accent=colors.HexColor("#b4232d"),
        ),
        Spacer(1, 3 * mm),
        p(
            "Aplikace umožňuje uložit i měření s NOK, aby bylo možné zaznamenat "
            "skutečný výsledek. Uložení souborů samo o sobě neznamená schválení "
            "ani uvolnění výrobku.",
        ),
        PageBreak(),
    ]
)

# 7. Náhled a potvrzení
story.extend(
    [
        p("6. Kontrola protokolu a uložení", "SectionTitle"),
        p(
            "Ještě před uložením klikněte na <b>Náhled PDF</b>. Jde o kontrolní "
            "náhled aktuálního formuláře; sám o sobě soubor neukládá.",
        ),
        screenshot("cs-pdf.png", max_width=420, max_height=430),
        p("Ukázka protokolu PDF v náhledu aplikace.", "Caption"),
        p("Před potvrzením porovnejte", "SubTitle"),
        bullet("<b>Díl a identifikaci:</b> výrobek, sériové číslo, obsluhu a údaje hlavičky."),
        bullet("<b>Každou položku:</b> pořadí, název charakteristiky, jednotku a zapsanou hodnotu."),
        bullet("<b>Výsledek:</b> OK/NOK a toleranční meze; při NOK uplatněte pracovištní postup."),
        Spacer(1, 2 * mm),
        callout(
            "Potvrdit výsledky",
            "Po závěrečné kontrole klikněte na <b>Potvrdit výsledky</b>. Aplikace "
            "vytvoří DFQ i PDF a zobrazí, zda se každý soubor uložil do vybrané "
            "složky, nebo byl stažen. Pokračujte až po přečtení této zprávy.",
        ),
        Spacer(1, 3 * mm),
        p("Když se objeví chyba", "SubTitle"),
        p(
            "Přečtěte celé chybové hlášení. Pokud se DFQ uložilo a PDF ne, "
            "aplikace to výslovně oznámí. Zkontrolujte oprávnění a cílové "
            "složky, případně požádejte správce. Neopakujte bez rozmyslu "
            "potvrzení – ověřte, zda už soubor nevznikl, abyste nevytvořili "
            "duplicitní záznam.",
        ),
        PageBreak(),
    ]
)

# 8. Další kus a závěrečný checklist
story.extend(
    [
        p("7. Další kus, časté situace a checklist", "SectionTitle"),
        p("Vyčištění formuláře", "SubTitle"),
        p(
            "Po dokončeném kusu klikněte na <b>Vyčistit formulář</b> před "
            "zadáním dalšího kusu. Vymaže sériové číslo a naměřené hodnoty; "
            "vybraný díl a obsluha zůstanou vybrané. Tlačítko nemačkejte, "
            "dokud jste neověřili, že se předchozí výstupy uložily.",
        ),
        p("Rychlé řešení běžných situací", "SubTitle"),
        table(
            ["Situace", "Co udělat"],
            [
                ["Díl nebo obsluha chybí.", "Zastavte se a požádejte správce o doplnění. Nevybírejte jiný díl/jméno jako náhradu."],
                ["NOK, ale hodnota vypadá správně.", "Ověřte jednotku, desetinné místo a správnou charakteristiku; potom postupujte podle pravidel pro neshodu."],
                ["Náhled neodpovídá právě zadaným údajům.", "Zkontrolujte formulář a vybraný díl; obnovte náhled a před potvrzením znovu projděte protokol."],
                ["Soubor se neuložil.", "Přečtěte stavové hlášení, ověřte složku a oprávnění a zjistěte, zda už některý výstup nevznikl."],
                ["Je třeba měřit jiný díl.", "Přepnutí dílu smaže rozpracované sériové číslo a hodnoty. Nejprve dokončete nebo si ověřte aktuální záznam."],
            ],
            [150, 355],
            font_size=7.3,
        ),
        Spacer(1, 4 * mm),
        p("Kontrolní seznam před odchodem od stanice", "SubTitle"),
        bullet("Správný díl, obsluha a sériové číslo."),
        bullet("Všechny charakteristiky vyplněné; jednotky a OK/NOK zkontrolované."),
        bullet("Náhled PDF odpovídá měřenému kusu."),
        bullet("Potvrzovací zpráva potvrzuje uložení obou souborů; případnou chybu jsem vyřešil/a."),
        bullet("Formulář jsem vyčistil/a až po ověření výsledků a výstupů."),
        Spacer(1, 3 * mm),
        callout(
            "Zapamatujte si",
            "Správně zaznamenaná hodnota, správně vybraný kus a ověřené uložení "
            "jsou důležitější než rychlost. Při pochybnosti měření pozastavte "
            "a řiďte se schváleným pracovním postupem.",
        ),
        Spacer(1, 4 * mm),
        p(
            "Vydání: PlanCheck 0.9.2. Tato příručka vysvětluje používání "
            "aplikace; nenahrazuje plán kontroly, metrologický postup, "
            "pracovní instrukci ani pravidla pro uvolnění výrobku.",
            "GuideSmall",
        ),
    ]
)

doc.build(story, onFirstPage=page_chrome, onLaterPages=page_chrome)
print(OUTPUT)
