import type { LngLat } from '../types/simulation';

/**
 * Constrained map bounds around Bangladesh with comfortable visual breathing room.
 */
export const BANGLADESH_MAX_BOUNDS: [[number, number], [number, number]] = [
  [86.8, 19.6],
  [93.8, 27.3],
];

/**
 * High-resolution, cartographically accurate Bangladesh national boundary anchors
 * tracing clockwise from Tetulia (Panchagarh) across Rangpur, Kurigram, Mymensingh/Garo Hills,
 * Sylhet/Meghalaya/Barak, Tripura salient, Chattogram Hill Tracts, Teknaf/Cox's Bazar,
 * Meghna Estuary, Sundarbans coastal delta, Satkhira/Benapole, Rajshahi Padma, and Dinajpur.
 */
const BANGLADESH_BORDER_ANCHORS: LngLat[] = [
  // North Bengal — Tetulia & Panchagarh apex
  [88.40, 26.63], // Banglabandha / Tetulia tip
  [88.49, 26.58],
  [88.58, 26.47], // Panchagarh East
  [88.68, 26.35], // Debiganj
  [88.78, 26.31], // Chilahati
  [88.89, 26.27], // Dimla
  [88.97, 26.36], // Patgram West
  [89.03, 26.44], // Burimari salient
  [89.13, 26.36], // Hatibandha
  [89.26, 26.21], // Kaliganj / Lalmonirhat
  [89.42, 26.07], // Lalmonirhat East
  [89.52, 26.15], // Phulbari
  [89.64, 26.23], // Bhurungamari North
  [89.76, 26.18], // Sonahat
  [89.84, 26.02], // Nageshwari / Brahmaputra entry
  [89.86, 25.84], // Ulipur East
  [89.87, 25.63], // Chilmari / Roumari
  [89.84, 25.43], // Char Rajibpur
  [89.89, 25.25], // Bakshiganj / Jamalpur North
  // Garo Hills / Mymensingh / Netrokona / Sunamganj straight northern foothill belt
  [90.04, 25.24], // Sreebardi
  [90.19, 25.22], // Nalitabari (Sherpur)
  [90.35, 25.19], // Haluaghat
  [90.52, 25.18], // Dhobaura / Durgapur (Netrokona)
  [90.72, 25.17], // Kalmakanda
  [90.94, 25.18], // Dharmapasha / Tahirpur
  [91.16, 25.20], // Bishwamvarpur
  [91.38, 25.19], // Dowarabazar / Chhatak
  [91.58, 25.17], // Companiganj
  [91.78, 25.18], // Bholaganj
  [91.96, 25.19], // Gowainghat
  [92.04, 25.18], // Jaflong / Tamabil
  [92.18, 25.15], // Jaintiapur
  [92.33, 25.09], // Kanaighat North
  [92.46, 25.02], // Kanaighat East
  [92.51, 24.92], // Zakiganj (Easternmost Sylhet tip)
  [92.45, 24.82], // Beanibazar
  [92.34, 24.75], // Barlekha
  [92.25, 24.65], // Juri
  [92.16, 24.53], // Kulaura East
  [92.05, 24.42], // Kamalganj East
  [91.94, 24.33], // Kamalganj South
  [91.81, 24.25], // Srimangal South
  [91.68, 24.19], // Chunarughat
  [91.52, 24.16], // Madhabpur South
  // Tripura western indentation — Akhaura, Cumilla, Feni
  [91.36, 24.08], // Bijoynagar
  [91.29, 23.96], // Akhaura
  [91.25, 23.81], // Kasba
  [91.26, 23.63], // Brahmanpara / Burichang
  [91.28, 23.46], // Cumilla / Bibir Bazar
  [91.32, 23.28], // Chauddagram
  [91.42, 23.19], // Parshuram West
  [91.49, 23.22], // Parshuram Salient
  [91.54, 23.10], // Fulgazi
  [91.58, 22.99], // Chhagalnaiya
  [91.67, 22.93], // Feni / Muhuri River
  // Chattogram Hill Tracts (Khagrachhari, Rangamati, Bandarban)
  [91.78, 22.98], // Ramgarh
  [91.86, 23.14], // Matiranga
  [91.95, 23.27], // Panchhari
  [92.06, 23.43], // Dighinala / Baghaichhari West
  [92.17, 23.62], // Sajek Approach
  [92.26, 23.73], // Sajek Northern CHT Apex
  [92.35, 23.56], // Baghaichhari East
  [92.38, 23.36], // Barkal
  [92.42, 23.12], // Juraichhari
  [92.48, 22.88], // Belaichhari
  [92.54, 22.62], // Ruma East
  [92.59, 22.34], // Thanchi North
  [92.65, 22.05], // Thanchi / Keokradong border
  [92.67, 21.79], // Remakri / Modok (SE CHT apex)
  [92.58, 21.56], // Alikadam South
  [92.45, 21.38], // Naikhongchhari
  [92.31, 21.25], // Gundhum / Ukhia East
  [92.26, 21.08], // Whykong (Naf River)
  [92.30, 20.89], // Hnila
  [92.34, 20.73], // Shah Porir Dwip / Teknaf Tip
  // Bay of Bengal Coastline — Cox's Bazar, Chattogram, Meghna Estuary, Sundarbans
  [92.26, 20.82], // Teknaf West Coast
  [92.16, 21.02], // Shamlapur
  [92.05, 21.24], // Inani Beach
  [91.96, 21.44], // Cox's Bazar Laboni Coast
  [91.91, 21.62], // Maheshkhali Channel
  [91.85, 21.84], // Kutubdia / Pekua Coast
  [91.83, 22.03], // Banshkhali
  [91.80, 22.21], // Anwara / Patenga
  [91.74, 22.35], // Chattogram Port Coast
  [91.64, 22.54], // Sitakunda Coast
  [91.53, 22.71], // Mirsarai Coast
  [91.42, 22.80], // Feni River Estuary
  [91.29, 22.72], // Companiganj (Noakhali)
  [91.15, 22.58], // Subarnachar / Hatia North
  [91.02, 22.38], // Hatia Island East
  [90.88, 22.24], // Manpura / Bhola Southeast
  [90.74, 22.12], // Char Fasson South (Bhola)
  [90.58, 22.04], // Galachipa / Rangabali
  [90.38, 21.84], // Kuakata Coast (Patuakhali)
  [90.16, 21.86], // Amtali / Taltali
  [89.96, 21.85], // Patharghata (Barguna)
  [89.82, 21.80], // Sarankhola (Bagerhat)
  [89.64, 21.74], // Sundarbans East (Katka)
  [89.45, 21.68], // Sundarbans Central (Dublar Char)
  [89.24, 21.65], // Sundarbans West (Hiron Point)
  [89.06, 21.65], // Raimangal / Hariabhanga Mouth
  // Western Border — Satkhira, Benapole, Chuadanga, Meherpur, Padma/Rajshahi, Dinajpur
  [89.01, 21.86], // Kalindi River / Shyamnagar
  [88.97, 22.12], // Kaliganj (Satkhira)
  [88.94, 22.39], // Debhata
  [88.94, 22.66], // Bhomra (Satkhira)
  [88.92, 22.88], // Kalaroa
  [88.88, 23.04], // Benapole / Sharsha
  [88.84, 23.22], // Chaugachha
  [88.76, 23.35], // Maheshpur (Jhenaidah)
  [88.65, 23.48], // Jibannagar / Darshana
  [88.60, 23.64], // Damurhuda (Chuadanga)
  [88.58, 23.79], // Mujibnagar (Meherpur)
  [88.63, 23.94], // Gangni
  [88.74, 24.08], // Daulatpur (Kushtia)
  [88.75, 24.20], // Bagha (Padma River)
  [88.62, 24.33], // Charghat / Rajshahi South
  [88.45, 24.38], // Paba / Rajshahi West
  [88.28, 24.46], // Godagari
  [88.12, 24.58], // Shibganj South
  [88.02, 24.69], // Shibganj / Sonamasjid (Westernmost tip)
  [88.14, 24.80], // Bholahat
  [88.31, 24.90], // Gomastapur
  [88.46, 25.04], // Porsha / Sapahar
  [88.66, 25.17], // Patnitala / Dhamoirhat
  [88.86, 25.21], // Panchbibi (Joypurhat)
  [88.99, 25.28], // Hili (Hakimpur)
  [88.94, 25.44], // Birampur / Phulbari
  [88.78, 25.56], // Chirirbandar / Dinajpur South
  [88.62, 25.63], // Birol
  [88.42, 25.73], // Bochaganj / Pirganj
  [88.24, 25.81], // Ranisankail
  [88.14, 25.91], // Haripur (Thakurgaon)
  [88.17, 26.07], // Baliadangi
  [88.23, 26.25], // Atwari (Panchagarh)
  [88.32, 26.44], // Tetulia West
  [88.40, 26.63], // Close ring at Banglabandha / Tetulia
];

/**
 * Chaikin corner-refinement pass (1 iteration) to give the national silhouette
 * silky-smooth cartographic curves without distorting any salient or river apex.
 */
function smoothClosedRing(ring: LngLat[]): LngLat[] {
  const n = ring.length - 1; // last point equals first
  if (n < 4) return ring;
  const out: LngLat[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = ring[i];
    const p1 = ring[(i + 1) % n];
    out.push([
      Number((0.78 * p0[0] + 0.22 * p1[0]).toFixed(4)),
      Number((0.78 * p0[1] + 0.22 * p1[1]).toFixed(4)),
    ]);
    out.push([
      Number((0.22 * p0[0] + 0.78 * p1[0]).toFixed(4)),
      Number((0.22 * p0[1] + 0.78 * p1[1]).toFixed(4)),
    ]);
  }
  out.push(out[0]);
  return out;
}

export const BANGLADESH_BORDER_RING: LngLat[] = smoothClosedRing(
  BANGLADESH_BORDER_ANCHORS
);

/**
 * Inverted GeoJSON polygon covering the entire world EXCEPT Bangladesh.
 * Used as a MapLibre `fill` layer to cleanly frame Bangladesh inside a matte veil.
 */
export function buildBangladeshInvertedMaskGeoJson(): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  const worldRing: LngLat[] = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];

  // Winding order opposite to outer ring creates the clean Bangladesh cutout hole
  const bangladeshHole: LngLat[] = [...BANGLADESH_BORDER_RING].reverse();

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Outside Bangladesh Mask' },
        geometry: {
          type: 'Polygon',
          coordinates: [worldRing, bangladeshHole],
        },
      },
    ],
  };
}

/**
 * Clean GeoJSON LineString for Bangladesh's luminous 1px national border outline.
 */
export function buildBangladeshBorderLineGeoJson(): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Bangladesh National Border' },
        geometry: {
          type: 'LineString',
          coordinates: BANGLADESH_BORDER_RING,
        },
      },
    ],
  };
}
