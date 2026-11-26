# Konfigurator 3D wiaty / pergoli: demo

Lekki konfigurator 3D w czystym Three.js, bez frameworka i bez silnika gier.

**Demo:** https://jerrson-jarek.github.io/konfigurator-3d/

- suwaki: szerokość, długość, wysokość, kąt dachu; model przebudowuje się na żywo
- kolor poszycia z palety RAL
- cena orientacyjna liczona na bieżąco (przykładowe stawki)
- „Generuj specyfikację”: PDF A4 z wizualizacją, parametrami i rzutami z wymiarami (jsPDF)
- formularz zapytania (w demie niczego nie wysyła)
- obsługa dotyku: obrót palcem, przybliżanie szczypnięciem

Podgląd lokalny: `node serve.mjs` i otwórz http://localhost:5180 (licznik FPS: `?fps`).
