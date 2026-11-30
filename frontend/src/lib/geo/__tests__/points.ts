/** Points de référence partagés par les tests de géodésie. */
export const POINTS = [
  { name: 'Colmar (maquette)', latitude: 48.07734, longitude: 7.3582, zone: 32, band: 'U' },
  { name: 'Brest', latitude: 48.3904, longitude: -4.4861, zone: 30, band: 'U' },
  { name: 'Paris', latitude: 48.85837, longitude: 2.29448, zone: 31, band: 'U' },
  { name: 'Ajaccio', latitude: 41.9192, longitude: 8.7386, zone: 32, band: 'T' },
  { name: 'Bord de fuseau ouest (6° E − ε)', latitude: 45.5, longitude: 5.999999, zone: 31, band: 'T' },
  { name: 'Bord de fuseau est (6° E)', latitude: 45.5, longitude: 6, zone: 32, band: 'T' },
  { name: 'Greenwich ouest', latitude: 51.4769, longitude: -0.000001, zone: 30, band: 'U' },
  { name: 'Greenwich est', latitude: 51.4769, longitude: 0.000001, zone: 31, band: 'U' },
  { name: 'Équateur nord', latitude: 0.000001, longitude: 2.5, zone: 31, band: 'N' },
  { name: 'Sydney (hémisphère Sud)', latitude: -33.8568, longitude: 151.2153, zone: 56, band: 'H' },
  { name: 'Ushuaïa', latitude: -54.8019, longitude: -68.303, zone: 19, band: 'F' },
  { name: 'Latitude extrême nord', latitude: 79.99, longitude: 16.5, zone: 33, band: 'X' },
  { name: 'Latitude extrême sud', latitude: -79.99, longitude: -70.2, zone: 19, band: 'C' },
  { name: 'Norvège (exception 32V)', latitude: 60.39, longitude: 5.32, zone: 32, band: 'V' },
] as const;
