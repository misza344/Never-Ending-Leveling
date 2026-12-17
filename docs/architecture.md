# Architektura i punkty wejścia

Jedna statyczna strona bez backendu, logowania i CDN. Symulacja działa
w stałym kroku 60 Hz; `requestAnimationFrame` steruje prezentacją,
a aktualizacje symulacji nie zależą od częstotliwości monitora.
Świat rysuje się w Canvas 2D z najbliższym sąsiadem; HTML/CSS pokazują
dialogi, czytnik, podpowiedzi oraz menu.

| Plik | Odpowiedzialność |
|---|---|
| `dist/index.html`, `dist/style.css` | Polskie teksty, właściwa kolejność skryptów, HTML interfejsu i pozycje klawiszy ekranowych. |
| `dist/game.js` | Stany ekranów, geometria świata, postęp prologu, kolizje, ruch, walka, samouczek, zapis, autorytatywny zegar. |
| `dist/input.js`, `dist/ui.js` | Wspólne akcje z klawiatury/myszy, dotyku i pada; focus i HUD. |
| `dist/art.js` | Korytarz, Iwa i znacznik, światła i ręczne wyjście. |
| `dist/combat-art.js` | Arena, autorskie ogary, ostrze, ich zapowiedzi, trafienia i poza uniku. |
| `dist/pixel-actors.js` | Blit atlasu i orientacja bohatera/Iwy. Klatka kontaktu jest wybierana na podstawie fazy z silnika, bez drugiego zegara. |
| `dist/menu-art.js` | Tło Wartowni 17, Leon, pogoda i Brama. Bez zależności od logiki menu. |
| `dist/audio.js` | Sygnał proceduralny, miks z osobnym radiem, włączany gestem i wyciszany przez UI/pauzę. Nie steruje mechaniką. |

## Przepływ

`tytuł → manga → wejście → rozmowa → rozwidlenie → nasłuch → odpowiedź → przejście śluzy → arena/samouczek → walka → retry lub wynik`.

Otwarcie śluzy zmienia kolizję i daje drogę, nie przenosi automatycznie.
Arena prowadzi od ruchu o 36 jednostek przez cięcie do pełnego uniku. Oba
ogary wchodzą do właściwego starcia po nauce albo jej świadomym pominięciu.
Dźwięki nie są bramką. Każdy istotny nawigacyjny/językowy sygnał używa
równolegle świata lub napisów.

Faza kroków używa wyłącznie pokonanego dystansu. Każde 19 jednostek przełącza
jedną z czterech pozycji. Fazy 0 i 2 to kontakt buta i emituje się przy nim
jeden sygnał. Zakleszczenie, pause, atak oraz unik nie są chodzeniem.

## Punkty kontrolne

Jeden slot lokalnego magazynu `lowca-ostatni-sygnal/save-v1`, wersja JSON
`v:1`, stan `stage` i flaga treningu `trained`. Punkty:
`comic1`, `comic2`, `entrance`, `fork`, `signal`, `arena`, `victory`, `relay`, `awakening`, `trial`, `stats`, `boss`, `end`.
Od stacji w zapisie występuje też trójka `build` (siła, życie, zręczność). Etap i liczba pokonanych ogarów w próbie wyznaczają PD. Nagrody są stałe, więc wczytanie nie dodaje kolejnych punktów. Etap `victory` ze starego zapisu otwiera drogę do stacji.
Nie przechowujemy dowolnej pozycji postaci ani stanu potworów w połowie
starcia. Zapis nieznanej wersji nie jest po cichu nadpisywany. Jeśli dostęp
do localStorage został zablokowany, można wznowić checkpoint w obrębie
otwartej karty; interfejs informuje, że nie jest to trwały zapis.

`Game.action` i `Game.snapshot` to punkty integracji interfejsu.
Lokalny parametr `?qa` przełącza ręczny zegar `Game.step`, osobny klucz
z sufiksem `-qa` i diagnostykę audio. Nie jest częścią normalnej ścieżki
użytkownika. Katalog `tests/` nie należy do statycznego wydania.

## Zmiany v12

Etapy kontynuacji i nagrody opisują GATES i PATH w game.js. Zapis dodaje pola mask (bity siedmiu ukończonych lochów), gear (broń i runa) oraz ally (drugi cień). PD wynikają z ukończonych Bram. Istniejący etap end z v11 zalicza Strażnika i otwiera wybór broni. Starsze zapisy odtwarzają się pod tym samym adresem. Wieża używa osobnego klucza z sufiksem -waves. Rewanż i fale nie nadpisują ukończenia kampanii.
