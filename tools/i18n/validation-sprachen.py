"""Erzeugt lang/de/validation.php und lang/nl/validation.php aus der
englischen Vorlage. Fehlt eine Uebersetzung, bricht der Lauf ab — so kann
kein Schluessel stillschweigend englisch bleiben."""
import json, io, collections, os, subprocess

# Relativ zum Projekt, nicht zum Rechner, auf dem es zufaellig einmal lief.
WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def englische_vorlage():
    """lang/en/validation.php als Dateiverzeichnis einlesen.

    Frueher stand hier der Pfad zu einer Zwischendatei auf einem bestimmten
    Rechner — ausserhalb davon lief das Werkzeug gar nicht.
    """
    roh = subprocess.run(
        ['php', '-r', 'echo json_encode(require $argv[1]);',
         os.path.join(WURZEL, 'lang/en/validation.php')],
        capture_output=True, text=True, check=True,
    ).stdout

    return json.loads(roh, object_pairs_hook=collections.OrderedDict)


EN = englische_vorlage()

DE = {
 'accepted': ':attribute muss angenommen werden.',
 'accepted_if': ':attribute muss angenommen werden, wenn :other :value ist.',
 'active_url': ':attribute ist keine gültige Adresse.',
 'after': ':attribute muss ein Datum nach :date sein.',
 'after_or_equal': ':attribute muss ein Datum ab :date sein.',
 'alpha': ':attribute darf nur Buchstaben enthalten.',
 'alpha_dash': ':attribute darf nur Buchstaben, Ziffern, Binde- und Unterstriche enthalten.',
 'alpha_num': ':attribute darf nur Buchstaben und Ziffern enthalten.',
 'any_of': ':attribute ist ungültig.',
 'array': ':attribute muss eine Liste sein.',
 'ascii': ':attribute darf nur Zeichen und Satzzeichen aus dem ASCII-Zeichensatz enthalten.',
 'before': ':attribute muss ein Datum vor :date sein.',
 'before_or_equal': ':attribute muss ein Datum bis :date sein.',
 'between.array': ':attribute muss zwischen :min und :max Einträge haben.',
 'between.file': ':attribute muss zwischen :min und :max Kilobyte gross sein.',
 'between.numeric': ':attribute muss zwischen :min und :max liegen.',
 'between.string': ':attribute muss zwischen :min und :max Zeichen lang sein.',
 'boolean': ':attribute muss ja oder nein sein.',
 'can': ':attribute enthält einen unzulässigen Wert.',
 'confirmed': 'Die Bestätigung von :attribute stimmt nicht überein.',
 'contains': ':attribute fehlt ein erforderlicher Wert.',
 'current_password': 'Das Passwort ist nicht korrekt.',
 'date': ':attribute ist kein gültiges Datum.',
 'date_equals': ':attribute muss dem :date entsprechen.',
 'date_format': ':attribute entspricht nicht dem Format :format.',
 'decimal': ':attribute muss :decimal Nachkommastellen haben.',
 'declined': ':attribute muss abgelehnt werden.',
 'declined_if': ':attribute muss abgelehnt werden, wenn :other :value ist.',
 'different': ':attribute und :other müssen sich unterscheiden.',
 'digits': ':attribute muss :digits Ziffern haben.',
 'digits_between': ':attribute muss zwischen :min und :max Ziffern haben.',
 'dimensions': ':attribute hat unzulässige Bildmasse.',
 'distinct': ':attribute enthält einen doppelten Wert.',
 'doesnt_contain': ':attribute darf keinen der folgenden Werte enthalten: :values.',
 'doesnt_end_with': ':attribute darf nicht mit einem der folgenden Werte enden: :values.',
 'doesnt_start_with': ':attribute darf nicht mit einem der folgenden Werte beginnen: :values.',
 'email': ':attribute muss eine gültige E-Mail-Adresse sein.',
 'encoding': ':attribute muss in :encoding kodiert sein.',
 'ends_with': ':attribute muss mit einem der folgenden Werte enden: :values.',
 'enum': ':attribute ist ungültig.',
 'exists': ':attribute ist ungültig.',
 'extensions': ':attribute muss eine der folgenden Dateiendungen haben: :values.',
 'file': ':attribute muss eine Datei sein.',
 'filled': ':attribute darf nicht leer sein.',
 'gt.array': ':attribute muss mehr als :value Einträge haben.',
 'gt.file': ':attribute muss grösser als :value Kilobyte sein.',
 'gt.numeric': ':attribute muss grösser als :value sein.',
 'gt.string': ':attribute muss länger als :value Zeichen sein.',
 'gte.array': ':attribute muss mindestens :value Einträge haben.',
 'gte.file': ':attribute muss mindestens :value Kilobyte gross sein.',
 'gte.numeric': ':attribute muss mindestens :value sein.',
 'gte.string': ':attribute muss mindestens :value Zeichen lang sein.',
 'hex_color': ':attribute muss eine gültige Hexadezimalfarbe sein.',
 'image': ':attribute muss ein Bild sein.',
 'in': ':attribute ist ungültig.',
 'in_array': ':attribute kommt in :other nicht vor.',
 'in_array_keys': ':attribute muss mindestens einen der folgenden Schlüssel enthalten: :values.',
 'integer': ':attribute muss eine ganze Zahl sein.',
 'ip': ':attribute muss eine gültige IP-Adresse sein.',
 'ipv4': ':attribute muss eine gültige IPv4-Adresse sein.',
 'ipv6': ':attribute muss eine gültige IPv6-Adresse sein.',
 'json': ':attribute muss gültiges JSON sein.',
 'list': ':attribute muss eine Liste sein.',
 'lowercase': ':attribute darf nur Kleinbuchstaben enthalten.',
 'lt.array': ':attribute muss weniger als :value Einträge haben.',
 'lt.file': ':attribute muss kleiner als :value Kilobyte sein.',
 'lt.numeric': ':attribute muss kleiner als :value sein.',
 'lt.string': ':attribute muss kürzer als :value Zeichen sein.',
 'lte.array': ':attribute darf höchstens :value Einträge haben.',
 'lte.file': ':attribute darf höchstens :value Kilobyte gross sein.',
 'lte.numeric': ':attribute darf höchstens :value sein.',
 'lte.string': ':attribute darf höchstens :value Zeichen lang sein.',
 'mac_address': ':attribute muss eine gültige MAC-Adresse sein.',
 'max.array': ':attribute darf höchstens :max Einträge haben.',
 'max.file': ':attribute darf höchstens :max Kilobyte gross sein.',
 'max.numeric': ':attribute darf höchstens :max sein.',
 'max.string': ':attribute darf höchstens :max Zeichen lang sein.',
 'max_digits': ':attribute darf höchstens :max Ziffern haben.',
 'mimes': ':attribute muss eine Datei des Typs :values sein.',
 'mimetypes': ':attribute muss eine Datei des Typs :values sein.',
 'min.array': ':attribute muss mindestens :min Einträge haben.',
 'min.file': ':attribute muss mindestens :min Kilobyte gross sein.',
 'min.numeric': ':attribute muss mindestens :min sein.',
 'min.string': ':attribute muss mindestens :min Zeichen lang sein.',
 'min_digits': ':attribute muss mindestens :min Ziffern haben.',
 'missing': ':attribute darf nicht vorhanden sein.',
 'missing_if': ':attribute darf nicht vorhanden sein, wenn :other :value ist.',
 'missing_unless': ':attribute darf nur vorhanden sein, wenn :other :value ist.',
 'missing_with': ':attribute darf nicht vorhanden sein, wenn :values vorhanden ist.',
 'missing_with_all': ':attribute darf nicht vorhanden sein, wenn :values vorhanden sind.',
 'multiple_of': ':attribute muss ein Vielfaches von :value sein.',
 'not_in': ':attribute ist ungültig.',
 'not_regex': ':attribute hat ein unzulässiges Format.',
 'numeric': ':attribute muss eine Zahl sein.',
 'password.letters': ':attribute muss mindestens einen Buchstaben enthalten.',
 'password.mixed': ':attribute muss mindestens einen Gross- und einen Kleinbuchstaben enthalten.',
 'password.numbers': ':attribute muss mindestens eine Ziffer enthalten.',
 'password.symbols': ':attribute muss mindestens ein Sonderzeichen enthalten.',
 'password.uncompromised': 'Dieses Passwort ist in einem Datenleck aufgetaucht. Bitte wählen Sie ein anderes.',
 'present': ':attribute muss vorhanden sein.',
 'present_if': ':attribute muss vorhanden sein, wenn :other :value ist.',
 'present_unless': ':attribute muss vorhanden sein, ausser :other ist :value.',
 'present_with': ':attribute muss vorhanden sein, wenn :values vorhanden ist.',
 'present_with_all': ':attribute muss vorhanden sein, wenn :values vorhanden sind.',
 'prohibited': ':attribute ist nicht zulässig.',
 'prohibited_if': ':attribute ist nicht zulässig, wenn :other :value ist.',
 'prohibited_if_accepted': ':attribute ist nicht zulässig, wenn :other angenommen wurde.',
 'prohibited_if_declined': ':attribute ist nicht zulässig, wenn :other abgelehnt wurde.',
 'prohibited_unless': ':attribute ist nur zulässig, wenn :other in :values enthalten ist.',
 'prohibits': ':attribute schliesst :other aus.',
 'regex': ':attribute hat ein unzulässiges Format.',
 'required': ':attribute muss ausgefüllt werden.',
 'required_array_keys': ':attribute muss Einträge für :values enthalten.',
 'required_if': ':attribute muss ausgefüllt werden, wenn :other :value ist.',
 'required_if_accepted': ':attribute muss ausgefüllt werden, wenn :other angenommen wurde.',
 'required_if_declined': ':attribute muss ausgefüllt werden, wenn :other abgelehnt wurde.',
 'required_unless': ':attribute muss ausgefüllt werden, ausser :other ist :values.',
 'required_with': ':attribute muss ausgefüllt werden, wenn :values vorhanden ist.',
 'required_with_all': ':attribute muss ausgefüllt werden, wenn :values vorhanden sind.',
 'required_without': ':attribute muss ausgefüllt werden, wenn :values fehlt.',
 'required_without_all': ':attribute muss ausgefüllt werden, wenn keines von :values vorhanden ist.',
 'same': ':attribute und :other müssen übereinstimmen.',
 'size.array': ':attribute muss genau :size Einträge haben.',
 'size.file': ':attribute muss :size Kilobyte gross sein.',
 'size.numeric': ':attribute muss :size sein.',
 'size.string': ':attribute muss :size Zeichen lang sein.',
 'starts_with': ':attribute muss mit einem der folgenden Werte beginnen: :values.',
 'string': ':attribute muss Text sein.',
 'timezone': ':attribute muss eine gültige Zeitzone sein.',
 'unique': ':attribute ist bereits vergeben.',
 'uploaded': ':attribute konnte nicht hochgeladen werden.',
 'uppercase': ':attribute darf nur Grossbuchstaben enthalten.',
 'url': ':attribute muss eine gültige Adresse sein.',
 'ulid': ':attribute muss eine gültige ULID sein.',
 'uuid': ':attribute muss eine gültige UUID sein.',
}

NL = {
 'accepted': ':attribute moet worden geaccepteerd.',
 'accepted_if': ':attribute moet worden geaccepteerd wanneer :other :value is.',
 'active_url': ':attribute is geen geldig adres.',
 'after': ':attribute moet een datum na :date zijn.',
 'after_or_equal': ':attribute moet een datum vanaf :date zijn.',
 'alpha': ':attribute mag alleen letters bevatten.',
 'alpha_dash': ':attribute mag alleen letters, cijfers, streepjes en lage streepjes bevatten.',
 'alpha_num': ':attribute mag alleen letters en cijfers bevatten.',
 'any_of': ':attribute is ongeldig.',
 'array': ':attribute moet een lijst zijn.',
 'ascii': ':attribute mag alleen tekens en leestekens uit de ASCII-tekenset bevatten.',
 'before': ':attribute moet een datum voor :date zijn.',
 'before_or_equal': ':attribute moet een datum tot :date zijn.',
 'between.array': ':attribute moet tussen :min en :max items bevatten.',
 'between.file': ':attribute moet tussen :min en :max kilobyte groot zijn.',
 'between.numeric': ':attribute moet tussen :min en :max liggen.',
 'between.string': ':attribute moet tussen :min en :max tekens lang zijn.',
 'boolean': ':attribute moet ja of nee zijn.',
 'can': ':attribute bevat een ongeldige waarde.',
 'confirmed': 'De bevestiging van :attribute komt niet overeen.',
 'contains': 'In :attribute ontbreekt een vereiste waarde.',
 'current_password': 'Het wachtwoord is niet juist.',
 'date': ':attribute is geen geldige datum.',
 'date_equals': ':attribute moet gelijk zijn aan :date.',
 'date_format': ':attribute komt niet overeen met het formaat :format.',
 'decimal': ':attribute moet :decimal decimalen hebben.',
 'declined': ':attribute moet worden afgewezen.',
 'declined_if': ':attribute moet worden afgewezen wanneer :other :value is.',
 'different': ':attribute en :other moeten verschillen.',
 'digits': ':attribute moet :digits cijfers bevatten.',
 'digits_between': ':attribute moet tussen :min en :max cijfers bevatten.',
 'dimensions': ':attribute heeft ongeldige afmetingen.',
 'distinct': ':attribute bevat een dubbele waarde.',
 'doesnt_contain': ':attribute mag geen van de volgende waarden bevatten: :values.',
 'doesnt_end_with': ':attribute mag niet eindigen op een van de volgende waarden: :values.',
 'doesnt_start_with': ':attribute mag niet beginnen met een van de volgende waarden: :values.',
 'email': ':attribute moet een geldig e-mailadres zijn.',
 'encoding': ':attribute moet gecodeerd zijn in :encoding.',
 'ends_with': ':attribute moet eindigen op een van de volgende waarden: :values.',
 'enum': ':attribute is ongeldig.',
 'exists': ':attribute is ongeldig.',
 'extensions': ':attribute moet een van de volgende bestandsextensies hebben: :values.',
 'file': ':attribute moet een bestand zijn.',
 'filled': ':attribute mag niet leeg zijn.',
 'gt.array': ':attribute moet meer dan :value items bevatten.',
 'gt.file': ':attribute moet groter zijn dan :value kilobyte.',
 'gt.numeric': ':attribute moet groter zijn dan :value.',
 'gt.string': ':attribute moet langer zijn dan :value tekens.',
 'gte.array': ':attribute moet minimaal :value items bevatten.',
 'gte.file': ':attribute moet minimaal :value kilobyte groot zijn.',
 'gte.numeric': ':attribute moet minimaal :value zijn.',
 'gte.string': ':attribute moet minimaal :value tekens lang zijn.',
 'hex_color': ':attribute moet een geldige hexadecimale kleur zijn.',
 'image': ':attribute moet een afbeelding zijn.',
 'in': ':attribute is ongeldig.',
 'in_array': ':attribute komt niet voor in :other.',
 'in_array_keys': ':attribute moet minimaal een van de volgende sleutels bevatten: :values.',
 'integer': ':attribute moet een geheel getal zijn.',
 'ip': ':attribute moet een geldig IP-adres zijn.',
 'ipv4': ':attribute moet een geldig IPv4-adres zijn.',
 'ipv6': ':attribute moet een geldig IPv6-adres zijn.',
 'json': ':attribute moet geldige JSON zijn.',
 'list': ':attribute moet een lijst zijn.',
 'lowercase': ':attribute mag alleen kleine letters bevatten.',
 'lt.array': ':attribute moet minder dan :value items bevatten.',
 'lt.file': ':attribute moet kleiner zijn dan :value kilobyte.',
 'lt.numeric': ':attribute moet kleiner zijn dan :value.',
 'lt.string': ':attribute moet korter zijn dan :value tekens.',
 'lte.array': ':attribute mag maximaal :value items bevatten.',
 'lte.file': ':attribute mag maximaal :value kilobyte groot zijn.',
 'lte.numeric': ':attribute mag maximaal :value zijn.',
 'lte.string': ':attribute mag maximaal :value tekens lang zijn.',
 'mac_address': ':attribute moet een geldig MAC-adres zijn.',
 'max.array': ':attribute mag maximaal :max items bevatten.',
 'max.file': ':attribute mag maximaal :max kilobyte groot zijn.',
 'max.numeric': ':attribute mag maximaal :max zijn.',
 'max.string': ':attribute mag maximaal :max tekens lang zijn.',
 'max_digits': ':attribute mag maximaal :max cijfers bevatten.',
 'mimes': ':attribute moet een bestand van het type :values zijn.',
 'mimetypes': ':attribute moet een bestand van het type :values zijn.',
 'min.array': ':attribute moet minimaal :min items bevatten.',
 'min.file': ':attribute moet minimaal :min kilobyte groot zijn.',
 'min.numeric': ':attribute moet minimaal :min zijn.',
 'min.string': ':attribute moet minimaal :min tekens lang zijn.',
 'min_digits': ':attribute moet minimaal :min cijfers bevatten.',
 'missing': ':attribute mag niet aanwezig zijn.',
 'missing_if': ':attribute mag niet aanwezig zijn wanneer :other :value is.',
 'missing_unless': ':attribute mag alleen aanwezig zijn wanneer :other :value is.',
 'missing_with': ':attribute mag niet aanwezig zijn wanneer :values aanwezig is.',
 'missing_with_all': ':attribute mag niet aanwezig zijn wanneer :values aanwezig zijn.',
 'multiple_of': ':attribute moet een veelvoud van :value zijn.',
 'not_in': ':attribute is ongeldig.',
 'not_regex': ':attribute heeft een ongeldig formaat.',
 'numeric': ':attribute moet een getal zijn.',
 'password.letters': ':attribute moet minimaal een letter bevatten.',
 'password.mixed': ':attribute moet minimaal een hoofdletter en een kleine letter bevatten.',
 'password.numbers': ':attribute moet minimaal een cijfer bevatten.',
 'password.symbols': ':attribute moet minimaal een speciaal teken bevatten.',
 'password.uncompromised': 'Dit wachtwoord is in een datalek aangetroffen. Kies een ander wachtwoord.',
 'present': ':attribute moet aanwezig zijn.',
 'present_if': ':attribute moet aanwezig zijn wanneer :other :value is.',
 'present_unless': ':attribute moet aanwezig zijn, tenzij :other :value is.',
 'present_with': ':attribute moet aanwezig zijn wanneer :values aanwezig is.',
 'present_with_all': ':attribute moet aanwezig zijn wanneer :values aanwezig zijn.',
 'prohibited': ':attribute is niet toegestaan.',
 'prohibited_if': ':attribute is niet toegestaan wanneer :other :value is.',
 'prohibited_if_accepted': ':attribute is niet toegestaan wanneer :other is geaccepteerd.',
 'prohibited_if_declined': ':attribute is niet toegestaan wanneer :other is afgewezen.',
 'prohibited_unless': ':attribute is alleen toegestaan wanneer :other in :values voorkomt.',
 'prohibits': ':attribute sluit :other uit.',
 'regex': ':attribute heeft een ongeldig formaat.',
 'required': ':attribute is verplicht.',
 'required_array_keys': ':attribute moet items voor :values bevatten.',
 'required_if': ':attribute is verplicht wanneer :other :value is.',
 'required_if_accepted': ':attribute is verplicht wanneer :other is geaccepteerd.',
 'required_if_declined': ':attribute is verplicht wanneer :other is afgewezen.',
 'required_unless': ':attribute is verplicht, tenzij :other :values is.',
 'required_with': ':attribute is verplicht wanneer :values aanwezig is.',
 'required_with_all': ':attribute is verplicht wanneer :values aanwezig zijn.',
 'required_without': ':attribute is verplicht wanneer :values ontbreekt.',
 'required_without_all': ':attribute is verplicht wanneer geen van :values aanwezig is.',
 'same': ':attribute en :other moeten overeenkomen.',
 'size.array': ':attribute moet precies :size items bevatten.',
 'size.file': ':attribute moet :size kilobyte groot zijn.',
 'size.numeric': ':attribute moet :size zijn.',
 'size.string': ':attribute moet :size tekens lang zijn.',
 'starts_with': ':attribute moet beginnen met een van de volgende waarden: :values.',
 'string': ':attribute moet tekst zijn.',
 'timezone': ':attribute moet een geldige tijdzone zijn.',
 'unique': ':attribute is al in gebruik.',
 'uploaded': ':attribute kon niet worden geüpload.',
 'uppercase': ':attribute mag alleen hoofdletters bevatten.',
 'url': ':attribute moet een geldig adres zijn.',
 'ulid': ':attribute moet een geldige ULID zijn.',
 'uuid': ':attribute moet een geldige UUID zijn.',
}

# Eigene Meldungen der Suche (SearchRequest)
SEARCH = {
 'en': {'query': {'required': 'Enter a search term.', 'string': 'The search term must be text.',
                  'min': 'The search term must be at least :min characters.',
                  'max': 'The search term may not be longer than :max characters.'},
        'limit': {'integer': 'The limit must be a whole number.',
                  'min': 'The limit must be at least :min.',
                  'max': 'The limit may not be greater than :max.'}},
 'de': {'query': {'required': 'Geben Sie einen Suchbegriff ein.', 'string': 'Der Suchbegriff muss Text sein.',
                  'min': 'Der Suchbegriff muss mindestens :min Zeichen lang sein.',
                  'max': 'Der Suchbegriff darf höchstens :max Zeichen lang sein.'},
        'limit': {'integer': 'Die Anzahl muss eine ganze Zahl sein.',
                  'min': 'Die Anzahl muss mindestens :min betragen.',
                  'max': 'Die Anzahl darf höchstens :max betragen.'}},
 'nl': {'query': {'required': 'Voer een zoekterm in.', 'string': 'De zoekterm moet tekst zijn.',
                  'min': 'De zoekterm moet minimaal :min tekens lang zijn.',
                  'max': 'De zoekterm mag maximaal :max tekens lang zijn.'},
        'limit': {'integer': 'Het aantal moet een geheel getal zijn.',
                  'min': 'Het aantal moet minimaal :min zijn.',
                  'max': 'Het aantal mag maximaal :max zijn.'}},
}


def php(value, indent=1):
    pad = '    ' * indent
    if isinstance(value, dict):
        lines = ['[']
        for k, v in value.items():
            lines.append(f"{pad}    '{k}' => {php(v, indent + 1)},")
        lines.append(pad + ']')
        return '\n'.join(lines)
    return "'" + str(value).replace('\\', '\\\\').replace("'", "\\'") + "'"


def build(lang, table):
    out = collections.OrderedDict()
    fehlend = []
    for k, v in EN.items():
        if k in ('custom', 'attributes'):
            continue
        if isinstance(v, dict):
            sub = collections.OrderedDict()
            for k2 in v:
                t = table.get(f'{k}.{k2}')
                if t is None:
                    fehlend.append(f'{k}.{k2}')
                sub[k2] = t or v[k2]
            out[k] = sub
        else:
            t = table.get(k)
            if t is None:
                fehlend.append(k)
            out[k] = t or v
    if fehlend:
        raise SystemExit(f'{lang}: keine Uebersetzung fuer {fehlend}')
    # Oberste Ebene, nicht unter "custom": SearchRequest ruft
    # __('validation.search.query.required'), und das loest genau hier auf.
    out['search'] = SEARCH[lang]
    out['custom'] = collections.OrderedDict([('attribute-name', {'rule-name': 'custom-message'})])
    out['attributes'] = []
    return out


for lang, table in (('de', DE), ('nl', NL)):
    data = build(lang, table)
    body = php(data, 0)
    io.open(os.path.join(WURZEL, f'lang/{lang}/validation.php'), 'w', encoding='utf-8').write(
        "<?php\n\n// Erzeugt aus lang/en/validation.php. Siehe tools/i18n/.\n\nreturn " + body + ";\n")
    print(f'lang/{lang}/validation.php geschrieben ({len(data)} Eintraege)')

# Die Such-Meldungen muessen auch im Englischen stehen, sonst bleibt dort der
# Schluessel sichtbar.
en = englische_vorlage()
en['search'] = SEARCH['en']
io.open(os.path.join(WURZEL, 'lang/en/validation.php'), 'w', encoding='utf-8').write(
    "<?php\n\nreturn " + php(en, 0) + ";\n")
print('lang/en/validation.php um die Such-Meldungen ergaenzt')
