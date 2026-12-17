# Never-Ending Leveling

Polskojęzyczne fabularne action RPG 2D z widokiem z góry. **Ostatni sygnał** to pierwszy grywalny odcinek, nie ukończona kampania. Leon Sowa zaczyna jako tragarz rangi E. Szuka śladu zaginionej ratowniczki, a nie sposobu, żeby już po pierwszej walce stać się najsilniejszym łowcą.

## Wersja 12 • Ostatni sygnał

Po ogarach idź po żółtym przewodzie do nadajnika. Po przebudzeniu pokonaj trzy ogary, rozdaj dwa punkty i wybierz broń. Tasak ma większy zasięg. Bliźniacze ostrza uderzają szybciej. Na mapie wybierasz odblokowany loch. Powrót do mapy z pauzy lub po przegranej zeruje bieżące starcie i zachowuje ukończone wyprawy.

| Akcja | Klawiatura | Pad | Ekran |
|---|---|---|---|
| Seria | przytrzymaj J lub LPM | przytrzymaj X | przytrzymaj Cięcie |
| Impuls od poz. 3 | K | Y | Impuls |
| Cienie po zmianie klasy | Q | RB | Cień |
| Wybór lochu | strzałki i Enter lub kliknięcie | krzyżak i A | dotknij nazwy |

Idealny unik w ostatnich 0,14 s przed ciosem otwiera kontrę i skraca odnowienie cienia o 1,5 s. Po ataku boss odsłania rdzeń. Wciśnij pauzę, aby sprawdzić poziom, PD i wyposażenie.

## Uruchomienie

Aby wznowić v10, użyj tej samej przeglądarki, protokołu, adresu i portu co wcześniej. Polecenie `python3 make-offline.py` tworzy też samodzielny HTML w katalogu nadrzędnym. Przeglądarka może ograniczyć lokalny zapis przy otwieraniu go bez serwera.

Wejdź w katalog repozytorium. Nie trzeba budować gry, instalować bibliotek ani uruchamiać backendu. Wymagane są współczesna przeglądarka i lokalny serwer HTTP. Przykład z Pythonem 3:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Na Windows zamiast `python3` można użyć `py -3`. Otwórz **http://127.0.0.1:8000/**. Unikaj otwierania gry jako `file://`; obsługa zapisu, dźwięku i pada pod tym adresem zależy od przeglądarki. Hosting statyczny powinien serwować **tylko `dist/`**. Nie trzeba udostępniać publicznie repozytorium ani włączać GitHub Pages.

| Akcja | Klawiatura / mysz | Kontroler Xbox | Dotyk |
|---|---|---|---|
| Ruch | WASD / strzałki | lewy drążek / krzyżak | wirtualny drążek |
| Interakcja | F / E / Enter | A | przycisk przy obiekcie |
| Cięcie | kierunek lub mysz, J / LPM | X, opcjonalnie celowanie prawym drążkiem | przycisk Cięcie |
| Unik | Spacja | A w walce | przycisk Unik |
| Pauza | Esc | Menu / Start | ikona pauzy |
| Pomiń samouczek | T | Y | przycisk Pomiń |

Wybierz **Nowa gra**. Mangę można pominąć w czytniku, a nie przez osobny tryb rozgrywki. Rozmowa, radio i przejście przez śluzę prowadzą do samouczka przed starciem. Odblokowanie dźwięku może wymagać kliknięcia lub dotknięcia strony. **Wczytaj grę** używa pojedynczego lokalnego punktu kontrolnego; zapis nie przechodzi do innej przeglądarki, komputera lub adresu strony.

## Kod i dokumentacja

- [Plan gry i stan prac](plan.md) to aktualny zakres oraz dalsze etapy. [Scenariusz](story.md) zawiera spoilery odcinka. [Dokumentacja techniczna](docs/architecture.md) opisuje granice modułów i zapis. [Historia zmian](CHANGELOG.md) oddziela wydania od celów.
- `dist/` zawiera **zarówno źródła do edycji, jak i gotową grę**: HTML/CSS/JavaScript, renderer Canvas 2D, oryginalną ilustrację i proceduralne audio. Nie ma osobnego brakującego katalogu `src/`.
- `tests/` zawiera automatyczne testy, lokalne narzędzia próby gry w przeglądarce oraz skrypt do generowania własnych ujęć kontrolnych. Nie należy kopiować tego katalogu na produkcyjny hosting.
- [Archiwum wcześniejszych decyzji](docs/archive/README.md) zachowuje oryginalne plany otwarcia, walki, oprawy i samouczka. W razie rozbieżności obowiązuje obecny plan i kod.
- [Pochodzenie zasobów i licencje](ASSETS.md). Repozytorium nie ma nadanej licencji open source dla całości gry.

## Testy

Do autotestów potrzebny jest Node.js 22 lub nowszy oraz npm. Jedyna zależność deweloperska, `@napi-rs/canvas`, dostarcza render Canvas do testów. Nie jest ładowana w grze.

```sh
npm ci
npm test
```

Aby użyć lokalnych testów przeglądarkowych, wystaw **katalog repozytorium tylko na loopbacku**:

```sh
python3 -m http.server 8001 --bind 127.0.0.1
```

- `http://127.0.0.1:8001/tests/playtest.html`: pełne przejścia, różne rozdzielczości i symulacja dotyku/pada.
- `http://127.0.0.1:8001/tests/audio-preview.html`: wykonuje test w Web Audio po prawdziwym kliknięciu tytułu w ramce. Zapis testowy jest oddzielony od zapisu gracza.
- `npm run captures`: własne zrzuty próbne w ignorowanym katalogu `notes/pixel-captures/`.

W v12 przeszło 113 testów Node. Sprawdzono w Chromium przez HTTP mapę, sterowanie wyborem lochu, trzy rozmiary ekranu i plik jednoplikowy. Testy automatyczne obejmują etapy kampanii i konfiguracje rozwoju. Nie sprawdzono fizycznego telefonu ani pada. [Research](RESEARCH.md).
