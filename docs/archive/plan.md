# Łowca bez rangi — Ostatni sygnał

## Kierunek gry
Pełna gra ma być fabularnym RPG akcji 2D: stała kampania, stały rozwój i starcia układane pod historię, nie powtarzalne losowe runy. Kreska, kontrast i czytelność sekwencji odwołują się do kolorowej manhwy, ale postacie, sceny, rysunki i dialogi są autorskie. Inspiracja ARISE dotyczy walki, a Hadesa kamery ¾ i budowy komnat. Istniejący prototyp z Pompownią pozostaje osobną wersją.

## Pierwszy odcinek
Leon Sowa, łowca E zatrudniany do noszenia sprzętu, szuka śladu zaginionej ratowniczki. Obiecał jej córce, że nie wróci z kolejnym „nic nie wiemy”. Iwa Rylska, zwiadowczyni, bierze go na rutynowe sprawdzenie sygnału. Nie obiecuje sukcesu. Jej warunek to oznaczyć rozwidlenie i nie schodzić głębiej. Dwie autorskie plansze pokazują odprawę oraz moment wejścia do Bramy, a ostatni kadr przechodzi w grywalny korytarz.

W grze Leon rozmawia z Iwą, idzie w głąb korytarza, na polecenie stawia znacznik i słyszy odpowiedź radia. To nie jest potwierdzenie, że ratowniczka żyje. Zakończenie zostawia pytanie na następny odcinek. Nie dodajemy jeszcze walki, śmierci, Systemu ani przyzwań.

## Podział i kryteria
- `dist/game.js`: stany historii, ruch, kamera, kolizje, interakcje i finał.
- `dist/art.js`: oryginalnie rysowana lokacja, animowani Leon i Iwa, sygnały, światło i warstwy scenerii.
- `dist/index.html`, `input.js`, `ui.js`, `style.css`: dostępna lektura komiksu, sterowanie klawiaturą/dotykiem/padem, dialog, mały HUD, ponowne rozpoczęcie.
- `dist/assets/`: dwie osobne plansze, bez cudzych kadrów i bez tekstu zaszytego w obrazie.
- Pierwsze przejście od odprawy do sygnału ma być pełne i można je wznowić od początku. Zbyt wczesne stawianie znacznika nie może pominąć rozmowy, a niezłożone zadania nie są udawane przez finał.
- Bliskie ujęcie dla trzech typowych proporcji kadru. Testować ruch, interakcję, czytelność i widoczność dotykowych kontrolek osobno. Tryb z ograniczonym ruchem oraz możliwość pominięcia komiksu.
- Przeprowadzić rzeczywisty test przeglądarkowy; o fizycznym sprzęcie nie wnioskować z symulacji. W produkcji nie publikować harnessu testowego.

## Dalej, po ocenie otwarcia
Pierwsza walka z jednym zwykłym zagrożeniem, potem wyprawa z konsekwencją i decyzją. Dopiero gdy gracze zrozumieją, co Leon chce ocalić, ma nadejść katastrofa i odrębna od Systemu Jinwoo anomalia. Umiejętności oraz przyzwanie to kolejne kamienie milowe, nie nagrody z prologu.
