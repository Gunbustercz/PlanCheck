# Benutzerhandbuch – PlanCheck

Version 2.5.0

## 1. Zweck der Anwendung

Die Anwendung dient zur Erfassung von Produktdaten und Messwerten, zur Prüfung der Messwerte gegen festgelegte Toleranzen sowie zur Erstellung von DFQ-Dateien (Q-DAS) und vektorbasierten PDF-Protokollen. Unterstützt werden sowohl numerische Merkmale als auch direkte OK/NOK-Prüfmerkmale und benutzerdefinierte Merkmalstypen.

Eine Neuinstallation startet ohne vorgefüllte Teile oder Bediener. Beim ersten Start können Sie den Hauptadministrator (wird automatisch auch als Bediener gespeichert) und eine PIN für die Einstellungen anlegen. Legen Sie anschließend mindestens ein Teil mit Kopfdaten und Merkmalen an.

## 2. Reguläre Messung

1. Wählen Sie auf der Seite **Messung** die Produktbezeichnung aus.
2. Wählen Sie den **Bediener** aus und geben Sie die **Seriennummer** ein (oder scannen Sie den DMC-/Barcode).
3. Füllen Sie alle Felder im Bereich **Messwerte** aus. Bei numerischen Werten zeigt die Anwendung sofort **OK** (innerhalb der Toleranz) oder **NOK** (außerhalb der Toleranz). Bei **Maß OK / NOK** wählen Sie das Prüfergebnis direkt aus.
   Nach Eingabe eines numerischen Werts springen Sie mit **Enter** zum nächsten Merkmal. Enter beim letzten Merkmal speichert die Messung nicht automatisch.
4. Über **PDF-Vorschau** können Sie das Protokoll jederzeit prüfen.
5. Mit **Ergebnisse bestätigen** werden die Messung archiviert und die aktivierten Ausgabedateien (DFQ/PDF) erzeugt. Ein NOK-Wert wird markiert, verhindert jedoch nicht das Speichern.

Mit **Formular leeren** löschen Sie Seriennummer und Messwerte; Produkt und Bediener bleiben erhalten.

Über **Touch-Modus** werden Eingabefelder und Schaltflächen vergrößert und ein integrierter Ziffernblock eingeblendet. Im **Barcodescanner-Modus** erkennt die Anwendung nach `Enter` sowohl kombinierte Codes (`TEILECODE|SERIENNUMMER`) als auch Ähnlichkeiten zu einem gespeicherten **Referenz-DMC-Code** eines Teils, wechselt das Teil automatisch (ein manueller Wechsel bleibt jederzeit möglich) und bereitet das Formular nach dem Speichern direkt für das nächste Stück vor.

## 3. Speicherorte der Ausgabedateien

Legen Sie unter **Einstellungen → DFQ-Einstellungen** und **PDF-Einstellungen** die Zielordner fest:

1. Wählen Sie in **DFQ-Einstellungen** den Zielordner über **DFQ-Ordner auswählen oder ändern**.
2. Optional können Sie einen **Eigenen Unterordner für DFQ** festlegen; ein leeres Feld speichert direkt im Zielordner.
3. Wählen Sie in **PDF-Einstellungen** den Ausgabeordner für PDF-Protokolle separat aus.

Die Erzeugung von DFQ- und PDF-Dateien lässt sich jeweils separat über den Schalter **DFQ-Datei beim Bestätigen der Messung erstellen** bzw. **PDF-Protokoll beim Bestätigen der Messung erstellen** ein- oder ausschalten.

## 4. Einstellungen der Anwendung

Öffnen Sie die Einstellungen über die Schaltfläche **Einstellungen**:

- **Teile:** Über **Neues Teil anlegen** erstellen Sie neue Teile.
- **Kopfdaten:** Pflege aller Produkt- und Maschinenkopfdaten für DFQ und PDF sowie des optionalen **Referenz-DMC-Codes** zur automatischen Teileerkennung im Barcodescanner-Modus.
- **Merkmale:** Nummer, Bezeichnung, Messgröße, Typ, Klasse, Einheit, untere/obere Toleranzgrenze, Nennwert und **Ziel-Cpk** (`1`, `1,33`, `1,67`, Standard `1,33`).
- **Bediener:** Gemeinsame Bedienerliste für die Messung.
- **DFQ-Einstellungen:** Gemeinsame Kopfdaten, typspezifische Feldzuordnungen, K2009-Werte, Dateinamensvorlage, Zielordner und Unterordner.
- **PDF-Einstellungen:** Hauptüberschrift, Untertitel, Dateinamensvorlage, Zielordner und Live-Vorschau.
- **Admin & PIN:** Name des Hauptadministrators und Einstellungssperre (PIN mit 4–12 Ziffern, lokal als SHA-256-Hash gespeichert).
- **Sicherung:** Export und Import aller Einstellungen als JSON-Datei sowie Auswahl des Ordners für Sicherungen und das Messarchiv.

Tastenkombinationen: `Strg+Enter` Messung speichern, `Strg+P` PDF-Vorschau, `Alt+1` / `Alt+2` / `Alt+3` Wechsel zwischen Messung, Verlauf und Einstellungen.

## 4.1 Dunkelmodus

Über die Schaltfläche **Dunkelmodus / Hellmodus** rechts in der oberen Leiste wechseln Sie das Farbschema. Die Auswahl bleibt nach einem Neustart erhalten.

## 4.2 Sprache der Anwendung

PlanCheck unterstützt **Tschechisch (CS)**, **Englisch (EN)** und **Deutsch (DE)**. Über die Globus-Schaltfläche rechts in der oberen Leiste wechseln Sie die Sprache (CS → EN → DE). Die Auswahl wirkt sich auf die gesamte Oberfläche, Dialoge, dieses Handbuch und generierte PDF-Protokolle aus.

## 4.3 Verlauf und SPC-Analyse

Jede bestätigte Messung wird automatisch als JSON-Datei im Messarchiv (`Dokumente/PlanCheck/measurements` oder benutzerdefinierter Ordner) gespeichert und auf der Seite **Verlauf** angezeigt:

- **Messliste:** Suche nach Seriennummer, Bediener oder Teil, Filter nach OK/NOK, Detailansicht, nachträglicher PDF-Export und **CSV-Export** (UTF-8 BOM für Excel).
- **Analyse:** Interaktives SPC-Diagramm mit Toleranzband, Nennwert, Mittelwert (`X̄`), Standardabweichung (`s`), `Cp`, `Cpk` (bewertet gegen das gewählte Ziel-Cpk), PNG-Export und vektorbasiertem **SPC-PDF-Protokoll**.

## 5. Sicherung und Wiederherstellung

Über **Einstellungen → Sicherung → Sicherung herunterladen** speichern Sie alle Teile, Kopfdaten (inkl. Referenz-DMC), Merkmale, Toleranzen, Bediener, DFQ/PDF-Einstellungen und das Farbschema in einer JSON-Datei. Zielordner und die lokale PIN sind nicht Bestandteil der Sicherung.

## 6. Aktualisierung der Anwendung

Erstellen Sie vor einer Aktualisierung eine Sicherung außerhalb des Anwendungsordners.

- **Windows-Installer & Linux AppImage:** Über **Über die App → Nach Updates suchen** prüfen, herunterladen und mit Neustart installieren.
- **Windows Portable (ab 0.9.6):** Über **Über die App → Nach Updates suchen** wird das SHA-256-geprüfte Portable-Paket geladen und sicher ausgetauscht.
- **Flatpak:** Über **Über die App → Nach Updates suchen** wird das SHA-256-geprüfte `.flatpak`-Paket nach `Dokumente/PlanCheck/updates` heruntergeladen und per **Update öffnen** direkt in der Softwareverwaltung (GNOME Software / Discover) geöffnet.

## 7. Lizenz

PlanCheck steht unter der **GNU General Public License, Version 3 (GNU GPL v3)**. Den vollständigen Lizenztext finden Sie unter **Über die App → GNU-GPL-v3-Lizenz**.

## 8. Praxishinweis

Prüfen Sie vor dem produktiven Einsatz alle Kopfdaten, Merkmale, Toleranzgrenzen und DFQ-Zuordnungen gegen den gültigen Prüfplan und die Anforderungen des nachgelagerten Q-DAS-/CAQ-Systems.
