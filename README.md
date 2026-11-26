# Konfigurator 3D wiaty / pergoli: demo

Lekki konfigurator 3D w czystym Three.js, bez frameworka i bez silnika gier.

**Demo:** https://jerrson-jarek.github.io/konfigurator-3d/

- suwaki: szerokość, długość, wysokość, kąt dachu; model przebudowuje się na żywo
- wymiary widoczne w 3D (do wyłączenia) i gotowe widoki: 3D, przód, bok, góra
- kolor poszycia z palety RAL
- cena orientacyjna liczona na bieżąco, z rozbiciem na składniki (przykładowe stawki)
- link do konfiguracji (`?w=5.2&l=4&h=2.5&a=8&ral=6005`), do skopiowania lub udostępnienia z telefonu
- „Generuj specyfikację”: PDF A4 z wizualizacją, parametrami, ceną, rzutami z wymiarami i linkiem do konfiguracji (jsPDF)
- formularz zapytania z podsumowaniem konfiguracji (w demie niczego nie wysyła)
- obsługa dotyku: obrót palcem, przybliżanie szczypnięciem; scena renderuje się tylko przy zmianie, więc telefon się nie grzeje
- automatyczna jakość: gdy telefon podczas obracania nie wyrabia ~50 FPS, rozdzielczość schodzi stopniami (2× → 1,5× → 1,25× → 1×), na końcu lżejsze cienie
- ok. 160 kB przy pierwszym wczytaniu (razem z Three.js); generator PDF (jsPDF) dociąga się dopiero przy przycisku
- czytelny komunikat zamiast „Ładowanie…” na zbyt starej przeglądarce (iOS < 16.4) albo przy braku połączenia z CDN

Podgląd lokalny: `node serve.mjs` i otwórz http://localhost:5180.
Parametry testowe: `?fps` (licznik FPS i bieżąca jakość), `?debug&slow=25` (udaje słaby telefon: +25 ms na klatkę).
