# Diploboard

CEO-cockpit voor Nederlandse ondernemers, voorheen "Factuurpagina".

## Next.js webapp

De app (cockpit, strategie, dossier en administratie) staat in [`web/`](web/).

🌐 Live webapp: [https://factuurpagina.vercel.app](https://factuurpagina.vercel.app)

Zie de [webapp-documentatie](web/README.md) voor installatie, demo-data, OCR en productiedeployment.

### Automatische deployment

Elke push naar `main` start via [`.github/workflows/deploy-production.yml`](.github/workflows/deploy-production.yml) een productie-deployment op Vercel. De workflow gebruikt de versleutelde GitHub Actions-secret `VERCEL_TOKEN`; zet nooit een Vercel-token in de repository.

## Factuurpagina: statische browserversie

De oorspronkelijke losse tool, los van Diploboard. Een eenvoudige, schone tool voor het maken van **Nederlandse BTW-facturen**. Draait volledig lokaal in de browser — geen server of database nodig.

🌐 Live versie: [https://datagovguy.github.io/factuurpagina/](https://datagovguy.github.io/factuurpagina/)

## Kenmerken

- **Nederlandse BTW-facturen** — 21%, 9%, 0%, KOR (vrijgesteld) en BTW verlegd
- **Meerdere facturen beheren** — opslaan, laden en wissen per factuurnummer
- **Bedrijfsgegevens eenmalig instellen** — worden onthouden voor nieuwe facturen
- **Logo uploaden** — max 500KB, wordt lokaal opgeslagen
- **Printbaar / PDF** — nette printlayout via de browser
- **Alles blijft lokaal** — opslag in `localStorage` (per browser/apparaat)

## Gebruik

1. Open `index.html` in je browser (of gebruik de live versie)
2. Klik op ⚙️ om je bedrijfsgegevens, bankrekening en logo in te stellen
3. Vul de klantgegevens en factuurregels in
4. Klik **Opslaan** om de factuur te bewaren
5. Klik **Print / PDF** om de factuur af te drukken of als PDF op te slaan

## Opslag

- **Instellingen** (bedrijf, bank, logo, kleur) worden apart bewaard en hergebruikt
- **Facturen** worden bewaard op factuurnummer — je kunt meerdere facturen opslaan en later terug Laden
- Alle data staat in de `localStorage` van je browser. Gebruik **Alle opgeslagen data wissen** in het instellingenmenu om alles te verwijderen.

## Bestanden

| Bestand | Omschrijving |
|---------|-------------|
| `index.html` | De complete applicatie (HTML + CSS + JS in één bestand) |
| `logo.png` | Optioneel standaardlogo (wordt gebruikt als er geen logo is geüpload) |
| `readme.md` | Dit bestand |
