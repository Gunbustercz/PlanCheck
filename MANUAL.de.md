# Benutzerhandbuch – PlanCheck

Version 3.1.0

## 1. Zweck der Anwendung

PlanCheck ist eine Offline-Desktop-Anwendung zur Erfassung von Produktdaten und Messwerten, zur Prüfung gegen zweiseitige und einseitige Toleranzen, zur statistischen Prozessregelung (**SPC**) sowie zur Erstellung von **Q-DAS-DFQ-Dateien** und **vektorbasierten PDF-Protokollen**. Unterstützt werden sowohl numerische Merkmale als auch direkte **OK / NOK**-Prüfmerkmale und benutzerdefinierte Merkmalstypen.

Eine Neuinstallation startet ohne vorgefüllte Teile oder Bediener. Beim ersten Start führt ein Assistent durch die Anlage des **Hauptadministrators** (wird automatisch auch als Bediener gespeichert) zusammen mit einer **4–12-stelligen PIN-Sperre für die Einstellungen** (der Assistent kann auch übersprungen werden). Legen Sie anschließend mindestens ein Teil mit Kopfdaten und Merkmalen an.

## 2. Reguläre Messung

1. Wählen Sie auf der Seite **Messung** das Teil aus (im Barcodescanner-Modus erfolgt der Wechsel nach dem Scan automatisch).
2. Wählen Sie den **Bediener** (`Nachname Vorname`) und geben Sie die **Seriennummer** ein.
3. Füllen Sie alle Felder im Bereich **Messwerte** aus. Bei numerischen Werten zeigt die Anwendung sofort **✓ OK** oder **✕ NOK** sowie eine Live-Fortschrittsanzeige in der unteren Leiste (**Ausgefüllt X / Y**). Bei **Maß OK / NOK** wählen Sie das Ergebnis direkt aus.
   Mit **Enter** springen Sie zum nächsten Merkmal; Enter beim letzten Merkmal fokussiert **Ergebnisse bestätigen**, ohne automatisch zu speichern.
4. Über **PDF-Vorschau** (oder `Strg+P`) prüfen Sie das Protokoll inkl. **Gesamtergebnis OK / NOK**, Nennwert, Messgröße und Toleranzen.
5. Mit **Ergebnisse bestätigen** (oder `Strg+Enter`) werden die Messung im Verlauf archiviert und die aktivierten Ausgabedateien (DFQ / PDF) erstellt. Bei **NOK**-Werten oder einer **bereits im Verlauf vorhandenen Seriennummer** fragt die Anwendung vor dem Speichern zur Sicherheit nach. Nach dem Speichern wird das Formular automatisch für das nächste Stück geleert.

Mit **Formular leeren** löschen Sie Seriennummer und Messwerte; gewähltes Teil und Bediener bleiben erhalten.

### Touch-Modus und Barcodescanner-Modus

- **Touch-Modus:** verkleinert die obere Leiste für mehr Arbeitsfläche auf Werkstatt-Touchscreens, vergrößert Eingabefelder und blendet einen kontextbezogenen Ziffernblock ein (inkl. `±`, lokalisiertem Dezimaltrennzeichen und Navigation **↑ Zurück / ↓ Weiter**).
- **Barcodescanner-Modus:** erkennt kombinierte Codes (`TEILECODE|SERIENNUMMER`) sowie reguläre DMC-/Barcodes anhand des gespeicherten **Referenz-DMC-Codes (Master)** des Teils (Anfang, Ende, Mitte sowie optionale Platzhalter `*` und `?`). Ein manueller Teilewechsel bleibt jederzeit ohne Verlust des gescannten Codes möglich.

## 3. Speicherorte der Ausgabedateien

Legen Sie unter **Einstellungen → DFQ-Einstellungen** und **PDF-Einstellungen** die Zielordner fest:

1. Wählen Sie unter **DFQ-Einstellungen** den Zielordner über **DFQ-Ordner auswählen oder ändern**.
2. Optional können Sie unter **DFQ-Einstellungen** einen gemeinsamen **Eigenen Unterordner für DFQ** angeben; ein leeres Feld speichert direkt im Zielordner.
3. Wählen Sie unter **PDF-Einstellungen** den Zielordner für PDF-Protokolle separat aus.

Die Erzeugung von DFQ- und PDF-Dateien lässt sich jeweils separat über die zugehörigen Schalter aktivieren oder deaktivieren.

## 4. Einstellungen der Anwendung

Die Einstellungen sind in zwei Gruppen gegliedert:

- **Teiledaten:** *Teile*, *Kopfdaten*, *Merkmale*.
- **System / Export:** *Bediener*, *DFQ-Einstellungen*, *PDF-Einstellungen*, *Erscheinungsbild*, *Admin & PIN*, *Sicherung*.

Überblick:

- **Teile:** Über **Neues Teil anlegen** erstellen Sie ein leeres Teil; über **Duplizieren** kopieren Sie ein bestehendes Teil inkl. Kopfdaten und Merkmalen für eine neue Variante.
- **Kopfdaten:** Produkt- und Maschinendaten für DFQ und PDF sowie optionaler **Referenz-DMC-Code** für den Scanner-Modus. **Erstausgabedatum** und **Änderungsdatum** werden beim Anlegen bzw. Ändern automatisch gepflegt.
- **Merkmale:** Nummer, Bezeichnung, Messgröße, Typ, Klasse, Einheit, **untere und obere Toleranzgrenze**, optionaler Nennwert und **Ziel-Cpk** (`1`, `1,33`, `1,67`; Standard `1,33`). Bei **einseitigen Toleranzen** (z. B. Rauheit `Ra ≤ 1,6 µm` oder Mindestmaß `≥ 10 mm`) kann eine der beiden Grenzen leer bleiben. Die Reihenfolge lässt sich per **↑** / **↓** anpassen.
- **Bediener:** Gemeinsame Bedienerliste im Format `Nachname Vorname` (z. B. `Mustermann Max`). Änderungen werden sofort gespeichert.
- **DFQ-Einstellungen:** Gemeinsame Kopfdaten, typspezifische K-Feld-Zuordnungen, `K2009`-Werte, Dateinamensvorlage, Zielordner und Unterordner.
- **PDF-Einstellungen:** Hauptüberschrift, Untertitel, Dateinamensvorlage, Zielordner und Live-Vorschau.
- **Erscheinungsbild:** Wahl aus **5 Farbpaletten** (*Nordic Teal*, *Stahlblau*, *Präzisions-Indigo*, *Werkstatt-Bernstein*, *Wald-Smaragd*) sowie Hell- und Dunkelmodus. Design, Palette und Sprache gelten auch für den Startbildschirm und das SPC-Diagramm.
- **Admin & PIN:** Name des Hauptadministrators und optionale PIN (4–12 Ziffern, lokal als SHA-256-Hash gespeichert) zum Schutz der Einstellungen.
- **Sicherung:** Export/Import aller Einstellungen als JSON sowie Auswahl eigener Ordner für Sicherungen und Messarchiv.

Tastenkombinationen: `Strg+Enter` Messung speichern, `Strg+P` PDF-Vorschau, `Alt+1` / `Alt+2` / `Alt+3` Wechsel zwischen Messung, Verlauf und Einstellungen.

## 4.1 Sprache der Anwendung

PlanCheck unterstützt **Tschechisch (CS)**, **Englisch (EN)** und **Deutsch (DE)**. Wählen Sie die Sprache über das Sprachmenü rechts in der oberen Leiste (unterstützt auch Pfeiltasten). Die Auswahl wirkt sich auf die gesamte Oberfläche, den Startbildschirm, CSV-/PDF-Exporte und dieses Handbuch aus.

## 4.2 Verlauf und SPC-Analyse

Jede bestätigte Messung wird automatisch als JSON-Datei im Messarchiv (`Dokumente/PlanCheck/measurements` oder benutzerdefinierter Ordner) gespeichert und auf der Seite **Verlauf** angezeigt:

- **Messliste:** Filter nach Teil, OK/NOK, Suche (Seriennummer, Bediener, Teil) und **Datumsbereich (Datum von – Datum bis)**, Gut-Anteil-Übersicht sowie **CSV-Export** (UTF-8 BOM für Excel mit Dezimalkomma und `OK`/`NOK` bei Attributmerkmalen).
- **Messdetail:** Tabelle mit zweiseitigen und einseitigen Toleranzen, **PDF-Protokoll erstellen**, **DFQ erneut erstellen** und **Aus Verlauf löschen**.
- **Analyse (SPC):** Interaktives Trenddiagramm mit Toleranzband, USL/LSL, Nennwert und Mittelwert (`X̄`), wählbarer **Stichprobenumfang** (`Letzte 25 / 50 / 100 / 200 / Alle Messungen`), Prozessfähigkeit `Cp` / `Cpk` gegen das Ziel-Cpk (inkl. Behandlung ohne Streuung `s = 0`), **PNG-Export** und vektorbasiertes **SPC-PDF-Protokoll**. Über **PDF-Vorschau** in der oberen Leiste sehen Sie die 1:1-Vorschau des SPC-Protokolls.

## 5. Sicherung und Wiederherstellung

Über **Einstellungen → Sicherung → Sicherung herunterladen** speichern Sie alle Teile, Kopfdaten (inkl. Referenz-DMC), Merkmale, Toleranzen, Bediener, DFQ/PDF-Einstellungen, Hell-/Dunkelmodus und Farbpalette in einer JSON-Datei. Zielordner, Ausgabedateien und die lokale PIN sind nicht Bestandteil der Sicherung.

## 6. Aktualisierung der Anwendung

Erstellen Sie vor einer Aktualisierung eine Sicherung außerhalb des Anwendungsordners.

- **Windows-Installer & Linux AppImage:** Über **Über die App → Nach Updates suchen** prüfen, herunterladen und mit Neustart installieren.
- **Windows Portable:** Über **Über die App → Nach Updates suchen** wird das SHA-256-geprüfte Portable-Paket geladen, sicher ausgetauscht und bei Fehlern automatisch zurückgerollt.
- **Linux Flatpak:** Über **Über die App → Nach Updates suchen** wird das SHA-256-geprüfte `.flatpak`-Paket nach `Dokumente/PlanCheck/updates` geladen und über **Update öffnen** direkt in der Softwareverwaltung (GNOME Software / Discover) geöffnet.

## 7. Lizenz und Unterstützung

PlanCheck steht unter der **GNU GPL v3** (vollständiger Text unter **Über die App → GNU-GPL-v3-Lizenz**). Links zum **GitHub**-Repository und zu **Ko-fi** finden Sie ebenfalls im Fenster *Über die App*.

## 8. Praxishinweis

Prüfen Sie vor dem produktiven Einsatz alle Kopfdaten, Merkmale, Toleranzgrenzen und DFQ-Zuordnungen gegen den gültigen Prüfplan und die Anforderungen des nachgelagerten Q-DAS-/qs-STAT-Systems.
