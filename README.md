# Zaaktijdlijn

Zet de gebeurtenissen van een zaak op een tijdlijn, met hun bron en hun onzekerheid. Het programma corrigeert klokken die verkeerd liepen en laat zien welke volgorde vaststaat en welke niet. Gemaakt voor forensische casussen in een studie.

*English: puts the events of a case on a timeline with their source and uncertainty, corrects clocks that were wrong, and shows which order is certain. Use the English button at the top.*

<!-- screenshots:start -->
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark.png"><img src="docs/screenshots/overview.png" alt="Een verzonnen inbraak op de tijdlijn, verdeeld per persoon, met onzekere tijden en een persoon die op twee plaatsen tegelijk zou zijn" width="1200"></picture>
<!-- screenshots:end -->

## Gebruiken

1. Download `Case-Timeline.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Klik op *Nieuwe zaak* en voeg gebeurtenissen en bronnen toe, of open eerst het verzonnen voorbeeld.
4. Bewaar je werk met *Zaak opslaan*. Er wordt niets vanzelf bewaard.

Installeren is niet nodig.

## Wat het kan

- **Onzekere tijden:** een moment, ergens tussen twee tijden, uiterlijk, op zijn vroegst, of een periode. Elke tijd kan een marge krijgen. `22:14` telt als de hele minuut, niet als 22:14:00.
- **Klokken corrigeren:** je vult per bron in hoeveel de klok voor of achter liep. Alle gebeurtenissen van die bron schuiven mee.
- **Volgorde:** klik op een gebeurtenis om te zien wat er zeker eerder of later was, wat zeker overlapt en waarvan de volgorde onbekend is.
- **Controle:** een persoon die zeker op twee plaatsen tegelijk zou zijn, krijgt een melding.
- **Status:** vastgesteld, verklaard en aangenomen zien er verschillend uit, ook in zwart-wit.
- **Verdelen** per persoon, plaats of bron. Lange lege stukken kunnen worden ingekort.
- **Exporteren:** de figuur als PNG of SVG voor een verslag, de tabel als CSV. De figuur toont het deel dat je op het scherm ziet.
- **Tabel openen:** een CSV met minstens de kolommen `Gebeurtenis` en `Datum`. Andere kolommen: `Tijd`, `Einddatum`, `Eindtijd`, `Tijdsoort`, `Marge`, `Status`, `Personen`, `Plaats`, `Bron` en `Notitie`. Zonder status telt een regel als aangenomen.

## Zo rekent het

Van elke gebeurtenis bepaalt het programma de vroegste en laatste mogelijke tijd: de tijd van de bron, min de afwijking van de klok, met de marges van de gebeurtenis en de klok erbij. A kwam zeker eerder dan B als de laatste tijd van A voor de vroegste tijd van B ligt. Komen A en B van dezelfde bron, dan telt de marge van de klok niet mee, want die fout is voor beide gelijk.

De richtlijn van SWGDE voor camerabeelden vraagt om de tijd van het systeem en de echte tijd vast te leggen en het verschil te berekenen ([Best Practices for Data Acquisition from Digital Video Recorders](https://www.swgde.org/wp-content/uploads/2023/11/2018-04-25-SWGDE-Best-Practices-for-Data-Acquis.pdf), versie 1.0, paragraaf 10.1). Dat verschil vul je hier bij de bron in.

## Internet en updates

Je gegevens blijven op je eigen computer. Zodra je een zaak begint of opent, blokkeert de browser elke verbinding. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Waar je op moet letten

- Voor studie en oefening. Het programma is niet gevalideerd voor echt zaakonderzoek.
- Een verkeerde tijd of een te kleine marge geeft een verkeerde conclusie.
- Alle tijden zijn de kloktijd ter plaatse. Voor een bron in UTC vul je zelf het verschil in. Rond het ingaan of eindigen van de zomertijd moet je zelf corrigeren.
- De controle op twee plaatsen tegelijk houdt geen rekening met reistijd.
- Getest in Chromium, met verzonnen gegevens. Niet getest in Firefox en Safari.
- [Caseline](https://github.com/lgommans/Caseline) maakt ook tijdlijnen van zaken, maar heeft een PHP-server nodig en noemt geen onzekerheid of klokcorrectie.

## Voor ontwikkelaars

Dit is JavaScript in één HTML-bestand, zodat het zonder installatie werkt en de figuur direct in de browser ontstaat. Er zijn geen dependencies. `calc.js` rekent met tijd, `figure.js` tekent de figuur, `app.js` is de interface, `text.js` bevat de teksten en `example.js` de verzonnen zaak. De bestanden die met `kit` beginnen zijn in elke tool uit [tool-starter](https://github.com/svgbml/tool-starter) hetzelfde.

```
node --test       # tests
node build.js     # maakt dist/Case-Timeline.html
node click.js     # gebruikt het programma in een echte browser (heeft Playwright nodig)
node look.js      # maakt schermafbeeldingen (heeft Playwright nodig)
```

Nieuwe versie uitbrengen: verhoog `version` in `tool.js` en start bij *Actions* de workflow *Release*. Die maakt de release en zet het programma op de branch `program`, waar de updater kijkt. De updater werkt alleen als de repository openbaar is.
