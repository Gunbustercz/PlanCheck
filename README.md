# PlanCheck – kontrola měření

Uživatelský návod najdete v [MANUAL.md](./MANUAL.md). Úplné znění licence GNU GPL v3 je přiloženo v souboru [LICENSE.txt](./LICENSE.txt) a je dostupné také ke stažení v okně „O aplikaci“. Oba soubory jsou součástí instalačního balíčku.

## Vytvoření Instalační aplikace pro Windows

Na Windows nainstalujte Node.js LTS a v této složce spusťte:

```powershell
npm install
npm run dist:win
```

Instalační soubor `.exe` vznikne ve složce `dist`. Pro spuštění aplikace bez instalátoru lze použít `npm start`.

Aplikace ukládá nastavení cílových složek do uživatelských dat Electronu. Pro DFQ vyberte cílovou složku; při ukládání souboru se v ní automaticky vytvoří nebo použije podsložka `FG4`.

Instalační balíček používá maximální kompresi a obsahuje pouze české a anglické jazykové soubory Electronu. Velikost nainstalované aplikace je z velké části dána samotným Electronem a jeho vykreslovacím jádrem.

## Automatizovaná kontrola

Před sestavením spusťte:

```powershell
npm test
```

Kontrola ověřuje heslování systémových záložek, možnost vrácení mazání zpět, zalamování PDF, automatické aktualizace a přítomnost Přípravy nového dílu v balíku.

## Automatické aktualizace

Aplikace umí zkontrolovat novou verzi a nabídnout stažení a instalaci. Publikování použije GitHub Releases podle konfigurace `build.publish` v souboru `package.json`.

Pro soukromý GitHub repozitář je při sestavení a publikování potřeba zadat platný GitHub Personal Access Token s oprávněním ke Release. Podepsaný Windows instalátor vyžaduje Code Signing certifikát a po jeho nasazení je nutné aktualizovat ověřovací certifikát sestavení.
