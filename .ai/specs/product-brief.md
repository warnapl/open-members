# Brief produktowy Open Members

Open Members pomaga klubom i stowarzyszeniom prowadzić kartotekę członków i rozliczać składki. Członek sam sprawdza, do kiedy ma opłaconą składkę, a zarząd rejestruje przelewy i przypisuje je do odpowiednich osób i okresów.

**MVP** to działająca aplikacja open source dla jednej organizacji, którą można samodzielnie uruchomić. Korzysta z paczki core zawierającej wspólną logikę członkostwa i składek. Licencja core to **AGPLv3**.

**North Star** to utrzymywana usługa SaaS, w której wiele organizacji korzysta z tego samego core, a każda ma odrębne dane i uprawnienia. SaaS jest kolejnym etapem po MVP.

## Komu pomagamy i jaki problem rozwiązujemy

Pierwszymi odbiorcami są polskie kluby i stowarzyszenia, w których zarząd lub skarbnik obsługuje członków i składki przy ograniczonych zasobach administracyjnych. W organizacji opisanej w historycznym wywiadzie produktowym członek sprawdzał przelewy w swoim banku albo pytał zarząd, który następnie szukał odpowiedzi w Excelu. Przy około 200–300 członkach pytania zabierały czas, szczególnie w okresie odnowień. Hipotezą dla szerszego rynku są organizacje liczące 20–500 członków.

## Co obejmuje MVP

MVP obejmuje dwa panele dostępne w przeglądarce.

- **Panel członka.** Po zalogowaniu członek widzi własną wirtualną kartę i historię własnych wpłat. Karta pokazuje imię, nazwisko, numer członkowski i datę „Składka opłacona do”. Profil służy do odczytu. Przy wspólnym przelewie członek widzi wyłącznie kwotę przypisaną do swojej składki.
- **Panel zarządu.** Zarząd ma prostą listę członków z opłaconymi okresami. Może dodać przelew ręcznie lub zaimportować prosty CSV, przeglądać rejestr, poprawiać i usuwać wpisy oraz rozliczać wpłaty. CSV zawiera datę, kwotę i tytuł. Jeden wiersz odpowiada jednemu przelewowi. Po imporcie przelew czeka na rozliczenie. Historia członka aktualizuje się po zapisaniu rozliczenia.
- **Dwie role.** Członek ma dostęp do własnego profilu i wpłat. Osoba z zarządu zachowuje własny panel członka i otrzymuje uprawnienia administracyjne. Aplikacja sprawdza uprawnienia również przy bezpośrednim wywołaniu operacji.
- **Samodzielne uruchomienie.** Wydanie zawiera instrukcję uruchomienia aplikacji, kartotekę jednej fikcyjnej organizacji i konta demonstracyjne.

## Jak rozliczamy składki roczne

1. Okres składkowy to rok kalendarzowy. Stawka może się zmieniać między latami.
2. Zarząd może rozdzielić jeden przelew między kilku członków i kilka lat zgodnie z ustaleniami z wpłacającym. Tytuł przelewu jest wskazówką. Zapisane rozliczenie obejmuje całą kwotę przelewu, choć kwota przypisana do pojedynczej składki może pokryć tylko jej część.
3. W przypadku osoby, która nadal jest członkiem, wpłata najpierw pokrywa najstarszy nieopłacony rok. Wpłaty z góry obejmują kolejne lata od końca ostatniego opłaconego okresu.
4. Kilka przelewów może pokryć jeden rok. Data „Składka opłacona do” przesuwa się na koniec roku po rozliczeniu pełnej składki za ten rok.
5. Po podwyżce częściowo opłacony rok rozlicza się według nowej stawki, zaliczając wcześniejsze wpłaty. Rok opłacony w całości przed podwyżką zachowuje status opłaconego. Specyfikacja rozliczeń określi, jaką stawkę zastosować, gdy późniejsza korekta lub usunięcie przelewu obniży sumę wpłat poniżej kwoty, według której zamknięto rok.

## Jak core ma wspierać przyszły SaaS

- **Logika domenowa w paczce core.** Reguły składek i rozliczeń są wspólne dla samodzielnego wydania i SaaS. Interfejsy użytkownika, logowanie, baza danych i sposób wdrożenia korzystają z tej logiki przez jawne granice modułów.
- **Kontekst organizacji od początku.** Każdy odczyt i zapis danych członkowskich, stawek, przelewów i rozliczeń odbywa się w kontekście organizacji. Aplikacja ustala ten kontekst i sprawdza uprawnienia. W MVP używa jednej skonfigurowanej organizacji, a SaaS będzie mógł rozpoznawać wiele organizacji za tą samą granicą.
- **Oddzielenie konta od członkostwa.** Konto służy do logowania, profil członka reprezentuje udział w konkretnej organizacji, a role obowiązują w jej kontekście. W przyszłości jedno konto będzie mogło mieć różne uprawnienia w kilku organizacjach.
- **Jawny okres i rozliczenie.** Model przechowuje okres składkowy i stawkę oraz osobno rejestruje przelew i jego przypisania do członków i okresów. Pozwala to zachować historię i dodać później inne okresy oraz źródła wpłat. Zapis przypisań jest niepodzielny, dzięki czemu błąd nie pozostawia przelewu rozliczonego tylko w części.

Gotowość core do ponownego użycia sprawdzamy na regułach rozliczeń uruchamianych bez panelu, dostawcy logowania i wdrożenia SaaS. Gdy model zawiera dane więcej niż jednej organizacji, zapis rozliczenia musi odrzucić przypisanie przelewu do członka innej organizacji.

Stos technologiczny, dobór bazy danych i mechanizmu izolacji, sposób logowania oraz forma dystrybucji do samodzielnego uruchomienia zostaną ustalone w specyfikacji technicznej.

## Co zostaje na kolejne wydania

- Hosting i obsługa wielu organizacji w SaaS, centralne logowanie, zarządzane kopie zapasowe, warunki świadczenia usługi i dokumenty dla organizacji.
- Wprowadzenie rzeczywistej kartoteki i kont, edycja danych kontaktowych, wyszukiwanie, filtry i eksport kartoteki. Dane do przelewu i widok bilansu zaległości są kandydatami do późniejszych wersji panelu członka.
- Składki za okresy inne niż rok kalendarzowy, naliczanie proporcjonalnej pierwszej składki oraz obsługa rezygnacji i skreśleń.
- Bramki płatnicze, automatyczne przetwarzanie wyciągów bankowych, głosowania i walne zebrania, wydarzenia i bilety, fizyczne karty oraz aplikacja natywna.

## Co ustalimy w specyfikacji MVP

- Jak ustawiamy stawki na kolejne lata i jak obsługujemy wpłatę na rok, dla którego stawka nie została jeszcze ustalona?
- Jak obsługujemy ponowny import pliku CSV i jak odróżniamy powtórzenie od dwóch rzeczywistych przelewów z tą samą datą, kwotą i tytułem?
- Którą stawkę stosujemy po korekcie lub usunięciu wpłaty, gdy wcześniej opłacony rok ponownie wymaga dopłaty?

## Jakie decyzje produktowe pozostają otwarte

- Czy i na jakich zasadach wprowadzimy umowę z kontrybutorami (CLA) oraz podwójne licencjonowanie?
- Które dodatkowe pola będą potrzebne w rzeczywistej kartotece i czy organizacje będą mogły nadawać numery członkowskie według własnego formatu?
- Kiedy i z iloma organizacjami przeprowadzimy pilotaż? Czy najpierw sprawdzimy samodzielnie uruchamiane wydanie, czy od razu wersję SaaS?
- Jakie usługi i funkcje będą wyróżniały SaaS poza zarządzanym hostingiem?
