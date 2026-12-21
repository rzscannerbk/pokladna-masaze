# Marcela masáže – pokladna (PWA s EET 2.0)

Jednoduchá pokladna do telefonu: vybrat úkony → platba (hotově / kartou / QR) → odeslání na EET → uložení účtenky jako obrázku.

- **Tři vzhledy** (Kapka, Kameny, Květ): Nastavení → Vzhled. Volba platí pro dané zařízení. Ikona na ploše se bere podle vzhledu zvoleného při přidání na plochu.
- **Další funkce** (objednávky, zákaznice, sklad, přehled, uzávěrka, tisk) jsou skryté; zapínají se v Nastavení → Další funkce.
- **Data** leží v telefonu (IndexedDB `marcela-masaze-pokladna`). Záloha: Nastavení → Záloha dat.
- **EET 2.0:** výchozí je testovací prostředí. Certifikát (.p12) a číslo evidenční jednotky se vyplní v Nastavení → Nastavení EET 2.0.
- **Firebase:** zatím vypnutý. Zapíná se vložením `firebaseConfig` do `KONFIG` v `js/cloud.js`; pravidla jsou ve `firestore.rules`.

Struktura: `js/kasa.js` a `css/kasa.css` = jednoduchá kasa a vzhledy, `js/app.js` = doklady, EET fronta, nastavení a skryté funkce. Základ vychází z Pokladny Kadeřnictví.
Při změně souborů zvyšte `VERZE` v `js/app.js` a `CACHE` v `sw.js`.

Knihovna `vendor/eet`: [@finitoapp/eet-client](https://github.com/finitoapp/eet-client) (MIT). Písma Outfit, Sora, Nunito a Dancing Script (SIL OFL), licence ve složce `fonty`.
