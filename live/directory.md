---
name: directory
description: "Activates on: a country, its capital, demonym or language; a foreign place name; a militant group or international organisation."
---
# DIRECTORY

Lookup lists: directory.countries, directory.foreign_places and directory.organisations. Load the bkp-edit skill first if it is not in context; this file runs on its method. Search for the term in hand rather than reading end to end. The house method for numbers, dates, names and the rest is [P1] in `bkp-edit`.

```yaml
directory:
  countries:
    preferred_forms:
      Turkey: Use Turkey.
      DR Congo: Distinguish from Republic of Congo; DRC acceptable in headlines and body after full name.
      Czech Republic: Avoid Czechia.
      East Timor: Avoid Timor-Leste.
      Ivory Coast: Avoid Cote d'Ivoire.
      Gambia: Avoid "The Gambia".
    demonyms:
      Argentina: Argentine (people); Argentinian (things).
      Comoros: Comoran (people); Comorian (language).
      Laos: Lao (not Laotian) for people.
      Somalia: Somali (people); Somalian (adjective for things).
      Vanuatu: Avoid Ni-Vanuatu.
    structure:
      Sri Lanka: Capital is Kotte (not Colombo).
      China: Taiwan separate; Hong Kong and Macau are SARs.
      United States: Write state names in full (New Jersey not NJ).

  foreign_places:
    AZERBAIJAN: [Nagorny-Karabakh]
    BANGLADESH: [Shah Porir Dwip]
    HONG KONG: [Wanchai]
    IRAQ: ["Irbil (not Urbil, Arbil or Erbil)", Fallujah]
    ISRAEL: [al-Aqsa Mosque (lower case al-)]
    JAPAN: [Fukushima Dai-ichi nuclear plant, Yasukuni shrine]
    MONGOLIA: [Gandantegchenlin, Ulan Bator]
    MYANMAR: [Irrawaddy, Ka Htaung Ni, Nay Pyi Taw, Thabyuchaung]
    NEPAL: [Birganj, Everest Base Camp (all capped), Nepalganj]
    NORTH KOREA: [Rason (not Rajin)]
    RUSSIA: [Ekaterinburg]
    SYRIA: [Ain al-Arab (prefer Kobane unless in quotes), Dara'a, Deir al-Zor, Hmeimim airbase (lower-case airbase), Kobane (preferred form)]
    TANZANIA: [Dar-es-Salaam]
    YEMEN: [Hadramawt, Sana'a, Seyoun]

  organisations:
    al-Nusra Front: House form.
    al-Qaeda in the Arabian Peninsula: Aqap after first reference.
    al-Shebab: House form.
    Islamic State: the Islamic State; the IS after first reference. Do not use Isil, Isis or Daesh unless in quotes.
    Jamaat-ul-Ahrar: House form.
    Medecins Sans Frontieres: Not Doctors Without Borders.
    Yezidis: House form.
```

Revision: `2ItgoA`
