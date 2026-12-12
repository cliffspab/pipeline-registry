---
name: directory
description: "Activates on: a country, its capital, demonym or language; a foreign place name; an organisation, party, militant group, agency, airline or brand name."
---
# DIRECTORY

Lookup lists: directory.countries, directory.foreign_places and directory.organisations. Load the edit skill first if it is not in context; this file runs on its method. Search for the term in hand rather than reading end to end. The house method for numbers, dates, names and the rest is [P1] in `edit`.

```yaml
directory:
  countries:
    preferred_forms:
      Myanmar: Not Burma.
      Turkey: Use Turkey.
      Netherlands: Not Holland; government seat is The Hague (cap "The").
      DR Congo: Distinguish from Republic of Congo; DRC acceptable in headlines and body after full name.
      Czech Republic: Avoid Czechia.
      East Timor: Avoid Timor-Leste.
      Ivory Coast: Avoid Cote d'Ivoire.
      Gambia: Avoid "The Gambia".
    demonyms:
      Argentina: Argentine (people); Argentinian (things).
      Cambodia: Khmer = language only, not people.
      Comoros: Comoran (people); Comorian (language).
      Madagascar: Malagasy (plural same as singular).
      Mauritania: Mauritanian (not Mauritian).
      Niger: Nigerien (not Nigerian).
      Philippines: Filipino (male/neutral); Filipina (female).
      Somalia: Somali (people); Somalian (adjective for things).
      Vanuatu: Avoid Ni-Vanuatu.
    structure:
      Australia: Labor Party (no "u").
      Chad: Capital N'Djamena (apostrophe).
      Laos: Lao (not Laotian) for people.
      Malaysia: Putrajaya is admin capital; Kuala Lumpur is capital.
      Moldova: Avoid Moldavia.
      Monaco: Monte Carlo is a district, not the capital.
      Myanmar language: Language is Burmese (not Myanmar).
      Palestine: Ramallah is admin centre.
      South Africa: Three capitals — Pretoria (executive), Cape Town (legislative), Bloemfontein (judicial).
      Sri Lanka: Capital is Kotte (not Colombo).
      China: Taiwan separate; Hong Kong and Macau are SARs.
      United States: Write state names in full (New Jersey not NJ).
    the_article: >
      Drop "the" before Congo, Ukraine, Sudan, Lebanon. Keep "the" for adjective-led names
      (the United States, the Democratic Republic of Congo) and plural-form names
      (the Bahamas, the Maldives). Seychelles is NOT plural — named after a person — so no "the".

  foreign_places:
    AUSTRALIA: [Uluru (not Ayer's Rock), Western Australia (cap the W)]
    AZERBAIJAN: [Nagorny-Karabakh]
    BANGLADESH: [Cox's Bazar, Shah Porir Dwip]
    BELGIUM: [Molenbeek]
    BOSNIA & HERZEGOVINA: [Srebrenica]
    BRAZIL: [Brasilia, Sao Paulo]
    BURKINA FASO: [Ouagadougou]
    CAMBODIA: [Oddar Meanchey]
    CHILE: [Easter Island (not Rapa Nui)]
    CHINA: [Beijing (not Peking), Chongqing, Guangxi, Guangzhou (not Canton), Kashgar, Lhasa, Nanjing, Tiananmen Square, Urumqi, Xinjiang, Xishuangbanna]
    EGYPT: [Sharm el-Sheikh, Tahrir Square]
    GERMANY: [Cologne (not Koln), Dusseldorf]
    GREENLAND: [Nuuk (not Godthab)]
    HONG KONG: [Mong Kok, Wanchai]
    ICELAND: [Eyjafjallajokull (volcano), Reykjavik]
    INDIA: [Bengaluru (not Bangalore), Chhattisgarh, Kolkata (not Calcutta), Mumbai (not Bombay), Puducherry (not Pondicherry), Thiruvananthapuram]
    INDONESIA: [Yogyakarta]
    IRAN: [Lake Urmia, Tehran]
    IRAQ: ["Irbil (not Urbil, Arbil or Erbil)", Fallujah]
    ISRAEL: [al-Aqsa Mosque (lower case al-)]
    ITALY: [Naples (not Napoli), Pompeii]
    JAPAN: [Fukushima, Fukushima Dai-ichi nuclear plant, Yasukuni shrine]
    KAZAKHSTAN: [Baikonur]
    KIRIBATI: [Kiritimati Island (not Christmas Island)]
    MOLDOVA: [Transnistria]
    MONGOLIA: [Gandantegchenlin, Ulan Bator]
    MOROCCO: [Tangier]
    MYANMAR: [Irrawaddy, Ka Htaung Ni, Kawthaung (not Victoria Point), Mawlamyine (not Moulmein), Myawaddy, Myitkyina, Nay Pyi Taw, Tachileik, Thabyuchaung, Yangon (not Rangoon)]
    NEPAL: [Birganj, Everest Base Camp (all capped), Kathmandu, Khumbu Icefall, Nepalganj]
    NETHERLANDS: [The Hague (cap "The")]
    NIGERIA: [Maiduguri]
    NORTH KOREA: [Punggye-ri Nuclear Test Site, Rason (not Rajin)]
    RUSSIA: [Ekaterinburg, Nizhny Novgorod, Rostov-on-Don, St Petersburg]
    SOUTH AFRICA: [Hluhluwe-iMfolozi Game Reserve, KwaZulu-Natal]
    SWEDEN: [Gothenburg (not Goteburg)]
    SYRIA: [Ain al-Arab (prefer Kobane unless in quotes), Dara'a, Deir al-Zor, Douma, Hasakah, Hmeimim airbase (lower-case airbase), Kobane (preferred form), Raqqa]
    TANZANIA: [Dar-es-Salaam]
    TURKEY: [Taksim Square]
    UKRAINE: [Ilovaysk, Luhansk, Lviv]
    UNITED STATES: [Hawaii, Papahanaumokuakea Marine National Monument, Pearl Harbor, Washington DC]
    VIETNAM: [Da Nang, Gulf of Tonkin (not Tonkin Bay), Hanoi, Ho Chi Minh City (not Saigon), Hoi An]
    YEMEN: [Hadramawt, Sana'a, Seyoun]

  organisations:
    Abu Sayyaf: House form.
    al-Nusra Front: House form.
    al-Qaeda: House form.
    al-Qaeda in the Arabian Peninsula: Aqap after first reference.
    al-Shebab: House form.
    Ba'ath Party: House form.
    Hezbollah: House form.
    Houthis: House form.
    Islamic State: the Islamic State; the IS after first reference. Do not use Isil, Isis or Daesh unless in quotes.
    Jamaat-ul-Ahrar: House form.
    Labor Party: Australia — no "u".
    Malaysia Airlines: Not MalaysiaN.
    Medecins Sans Frontieres: Not Doctors Without Borders.
    Pavena Foundation: Example spelling trap; not Paveena.
    sharia law: Lower case.
    Shia: Not Shi'ite or Shiite.
    Yezidis: House form.
    Fifa: Never FIFA, eg "2026 Fifa World Cup".
    7-Eleven: Use exact form; not 7-11.
    AirAsia: One word; Asia capped.
```

Revision: `1DJKfk`
