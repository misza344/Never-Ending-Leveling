# Ostatni sygnał v4: trochę więcej miejsca i nauka przez grę

Źródło: wydane prywatnie v3, commit e390365. Zmiany tylko w nowej kopii kandydata, oryginał zachowany. Prolog i zasoby obu stron mangi zostają identyczne.

- Arena zachowuje rzut z góry i piksele bez wygładzania. Docelowy udział bohatera w wysokości ekranu: 12,5% → 11,25% w zwykłym układzie (około 10% oddalenia), 11,7% w wąskim pionie, żeby po zmianie postać nie utonęła. Kamera i grafika korytarza bez zmian.
- Bezpieczny rozruch w tej samej komnacie: ruch o 36 jednostek rzeczywistej drogi, próba zwykłego cięcia, pełny unik. Ogary zaczynają walczyć po ukończeniu albo pominięciu nauki, z zachowaniem normalnego czasu wejścia. Ćwiczenia nie zmieniają zdrowia, ostatecznej liczby wrogów ani ich kolejności. Prolog kończy się tym wejściem, ale można też wejść od razu z okładki.
- Mała wskazówka na krawędzi nad polem gry, oddzielny przycisk Pomiń, skrót T na klawiaturze/Y na padzie. Tekst sterowania zależy od aktywnego urządzenia, dotyk nie dostaje liter z klawiatury. Samouczek zostaje raz zaliczony/pominięty dla tej przeglądarki; w razie blokady zapisu pamiętamy to w obrębie sesji.
- Test czerwony, potem zielony: oba wejścia, trzy kroki uznawane dopiero po wykonanej akcji, brak szkody podczas nauki, skip i ponowne wejście, pauza, śmierć/retry, wąski portret, zwykła kamera i stara historia. Kandydat to wyłącznie statyczne pliki z dist.
