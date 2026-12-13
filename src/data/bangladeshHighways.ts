import type {
  ActiveHighwayChokepoint,
  HighwayChokepointDef,
  HighwayTrafficStream,
  LngLat,
  LngLatZ,
  NationalHighwayDef,
} from '../types/simulation';

const HWY_OSRM_CACHE_PREFIX = 'deshpulse:hwy-osrm:v1:';
const HWY_LOOP_PERIOD = 240;
const DEG_TO_RAD = Math.PI / 180;

function normalizeDayMinutes(minutes: number): number {
  const mod = minutes % 1440;
  return mod < 0 ? mod + 1440 : mod;
}

function measureLocalPolyline(path: LngLat[]): {
  cumulativeKm: number[];
  totalKm: number;
} {
  const cumulativeKm: number[] = [0];
  let totalKm = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const meanLat = (a[1] + b[1]) * 0.5 * DEG_TO_RAD;
    const dx = (b[0] - a[0]) * Math.cos(meanLat) * 111.32;
    const dy = (b[1] - a[1]) * 110.574;
    totalKm += Math.hypot(dx, dy);
    cumulativeKm.push(totalKm);
  }
  return { cumulativeKm, totalKm: Math.max(totalKm, 0.0001) };
}

/**
 * Complete Wave 3 National Highway Backbone of Bangladesh (N1–N8 + N405 branch).
 * Every highway ships with dense real-town & bridge-accurate curved polylines so roads NEVER
 * cut straight across rivers or fields, and transparently upgrades via cached free OSRM road-snapping.
 */
export const BANGLADESH_NATIONAL_HIGHWAYS: NationalHighwayDef[] = [
  {
    id: 'hwy-n1',
    code: 'N1',
    name: 'Dhaka – Chattogram – Cox’s Bazar – Teknaf Highway',
    lengthKm: 455,
    corridorSummary:
      'Dhaka → Katchpur → Cumilla → Feni → Chattogram → Karnaphuli Tunnel → Cox’s Bazar → Teknaf',
    shieldCoord: [91.32, 23.09], // Near Feni / Chauddagram (cleanly clear of Cumilla/Chattogram)
    trafficWeight: 1.35,
    osrmAnchors: [
      [90.4408, 23.7098], // Jatrabari
      [90.5205, 23.7042], // Katchpur Bridge
      [90.6148, 23.6052], // Meghna Bridge
      [90.7135, 23.5322], // Daudkandi / Gumti Bridge
      [91.1585, 23.4385], // Cumilla Paduar Bazar
      [91.3976, 23.0155], // Feni Mohipal
      [91.6625, 22.6203], // Sitakunda
      [91.8125, 22.3568], // Chattogram City Gate / Karnaphuli approach
      [91.8325, 22.2385], // Karnaphuli Tunnel / Anwara
      [91.9774, 22.2974], // Patiya
      [92.0772, 21.7712], // Chakaria
      [92.0085, 21.4395], // Cox's Bazar Link Road
      [92.2975, 20.8642], // Teknaf
    ],
    path: [
      [90.4408, 23.7098], // Jatrabari
      [90.4785, 23.7045], // Signboard
      [90.5205, 23.7042], // Katchpur Bridge (Shitalakshya)
      [90.5565, 23.6712], // Madanpur
      [90.5985, 23.6285], // Sonargaon / Mograpara
      [90.6148, 23.6052], // Meghna Bridge
      [90.6585, 23.5752], // Gazaria
      [90.7135, 23.5322], // Gumti Bridge / Daudkandi
      [90.8025, 23.5042], // Eliotganj
      [90.8965, 23.4895], // Madhaya / Chandina
      [91.0052, 23.4812], // Nimsar
      [91.0985, 23.4652], // Mainamati Cantonment
      [91.1585, 23.4385], // Cumilla Paduar Bazar
      [91.2245, 23.3685], // Suagazi
      [91.2785, 23.2965], // Mia Bazar
      [91.3185, 23.2185], // Chauddagram
      [91.3585, 23.1125], // Lemua
      [91.3976, 23.0155], // Feni Mohipal
      [91.4525, 22.9425], // Fazilpur / Muhuriganj
      [91.5185, 22.8525], // Baroiyarhat
      [91.5765, 22.7715], // Mirsarai
      [91.6185, 22.6915], // Barabkunda
      [91.6625, 22.6203], // Sitakunda
      [91.7012, 22.5285], // Kumira
      [91.7385, 22.4485], // Bhatiari
      [91.7865, 22.3825], // City Gate / Fouzdarhat
      [91.8125, 22.3425], // Chattogram Agrabad / Shah Amanat Rd
      [91.8295, 22.2685], // Patenga / Karnaphuli Tunnel North
      [91.8425, 22.2315], // Karnaphuli Tunnel South (Anwara)
      [91.9185, 22.2685], // Shikalbaha / Karnaphuli connector
      [91.9774, 22.2974], // Patiya
      [92.0285, 22.2265], // Chandanaish
      [92.0631, 22.1592], // Dohazari
      [92.0745, 22.0785], // Keranihat / Satkania
      [92.0785, 21.9685], // Lohagara
      [92.0815, 21.8685], // Harbang
      [92.0772, 21.7712], // Chakaria
      [92.0835, 21.6691], // Dulahazara
      [92.0912, 21.5525], // Eidgaon
      [92.0725, 21.4685], // Ramu / Link Road
      [92.0085, 21.4395], // Cox's Bazar
      [92.0745, 21.3725], // Link Rd South
      [92.1265, 21.2585], // Ukhia
      [92.1785, 21.1485], // Palongkhali
      [92.2265, 21.0385], // Whykong
      [92.2665, 20.9385], // Hnila
      [92.2975, 20.8642], // Teknaf
    ],
  },
  {
    id: 'hwy-n2',
    code: 'N2',
    name: 'Dhaka – Sylhet – Tamabil / Jaflong Highway',
    lengthKm: 286,
    corridorSummary:
      'Katchpur → Bhulta → Sarail → Shaistaganj → Sherpur → Sylhet → Jaflong',
    shieldCoord: [91.48, 24.33], // Near Shaistaganj / Nabiganj
    trafficWeight: 1.15,
    osrmAnchors: [
      [90.5205, 23.7042], // Katchpur
      [90.5665, 23.7925], // Bhulta / Gausia
      [90.7176, 23.9229], // Narsingdi / Madhabdi
      [90.9806, 24.0485], // Bhairab Bridge
      [91.1165, 24.0885], // Sarail Bishwa Rd
      [91.3652, 24.1652], // Madhabpur
      [91.4562, 24.2746], // Shaistaganj
      [91.6825, 24.6265], // Sherpur (Kushiyara Bridge)
      [91.8687, 24.8949], // Sylhet
      [92.0185, 25.1635], // Jaflong / Tamabil
    ],
    path: [
      [90.5205, 23.7042], // Katchpur
      [90.5385, 23.7485], // Tarabo / Rupganj
      [90.5665, 23.7925], // Bhulta / Gausia
      [90.6285, 23.8425], // Panchdona
      [90.6785, 23.8885], // Madhabdi
      [90.7285, 23.9415], // Itakhola / Velanagar
      [90.8185, 23.9985], // Marjal / Belabo
      [90.9185, 24.0315], // Baroicha
      [90.9806, 24.0485], // Bhairab (Syed Nazrul Islam Bridge)
      [91.0225, 24.0415], // Ashuganj
      [91.1165, 24.0885], // Sarail Bishwa Road
      [91.1985, 24.0725], // Shahbazpur
      [91.2885, 24.0985], // Chandura
      [91.3652, 24.1652], // Madhabpur
      [91.4185, 24.2215], // Jagadishpur / Oliapur
      [91.4562, 24.2746], // Shaistaganj
      [91.5285, 24.3685], // Bahubal / Mirpur
      [91.5885, 24.4785], // Nabiganj / Auskandi
      [91.6825, 24.6265], // Sherpur (Kushiyara Bridge)
      [91.7585, 24.7285], // Goalabazar / Tajpur
      [91.8225, 24.8285], // Rashidpur / Dakshin Surma
      [91.8687, 24.8949], // Sylhet (Humayun Rashid Chattar)
      [91.9585, 24.9485], // Bateshwar / Haripur
      [92.0485, 25.0285], // Jaintiapur
      [92.0885, 25.1185], // Sarighat
      [92.0185, 25.1635], // Tamabil / Jaflong
    ],
  },
  {
    id: 'hwy-n3',
    code: 'N3',
    name: 'Dhaka – Mymensingh Highway',
    lengthKm: 112,
    corridorSummary: 'Dhaka → Tongi → Joydebpur → Bhaluka → Mymensingh',
    shieldCoord: [90.40, 24.48], // Near Trishal / Bhaluka
    trafficWeight: 1.05,
    osrmAnchors: [
      [90.4015, 23.8515], // Dhaka Airport Rd
      [90.4015, 23.8935], // Tongi
      [90.3835, 23.9912], // Gazipur Chowrasta / Joydebpur
      [90.4152, 24.1852], // Maona Chowrasta
      [90.3785, 24.3765], // Bhaluka
      [90.3915, 24.5765], // Trishal
      [90.4073, 24.7471], // Mymensingh
    ],
    path: [
      [90.4015, 23.8515], // Dhaka Airport
      [90.4015, 23.8935], // Tongi
      [90.3915, 23.9425], // Board Bazar
      [90.3835, 23.9912], // Gazipur Chowrasta / Joydebpur
      [90.4045, 24.0685], // Salna / Hotapara
      [90.4152, 24.1852], // Maona Chowrasta
      [90.4025, 24.2825], // Seedstore / Masterbari
      [90.3785, 24.3765], // Bhaluka
      [90.3885, 24.4785], // Boilor
      [90.3915, 24.5765], // Trishal
      [90.4085, 24.6685], // Churkha / Bypass
      [90.4073, 24.7471], // Mymensingh
    ],
  },
  {
    id: 'hwy-n4',
    code: 'N4',
    name: 'Joydebpur – Tangail – Elenga – Jamuna Bridge – Hatikamrul (N4 + N405)',
    lengthKm: 146,
    corridorSummary:
      'Joydebpur → Tangail → Elenga → Jamuna Bridge → Hatikamrul (+ Madhupur → Jamalpur)',
    shieldCoord: [90.02, 24.24], // Near Tangail / Mirzapur
    trafficWeight: 1.25,
    osrmAnchors: [
      [90.3835, 23.9912], // Joydebpur / Gazipur Chowrasta
      [90.2685, 24.0415], // Chandra
      [90.0985, 24.1085], // Mirzapur
      [89.9345, 24.2485], // Tangail Bypass
      [89.9185, 24.3385], // Elenga Interchange
      [89.7768, 24.3996], // Jamuna Bridge
      [89.5125, 24.4265], // Hatikamrul Interchange
    ],
    path: [
      [90.3835, 23.9912], // Joydebpur Chowrasta
      [90.3285, 24.0185], // Konabari
      [90.2685, 24.0415], // Chandra
      [90.1985, 24.0725], // Kaliakoir
      [90.0985, 24.1085], // Mirzapur
      [90.0185, 24.1785], // Pakulla / Karatia
      [89.9345, 24.2485], // Tangail Rabna Bypass
      [89.9185, 24.3385], // Elenga Interchange
      [89.8485, 24.3845], // Bangabandhu Bridge East Approach
      [89.7768, 24.3996], // Jamuna Bridge
      [89.7085, 24.3885], // Bangabandhu Bridge West
      [89.6225, 24.4045], // Koddar More / Sirajganj Rd
      [89.5125, 24.4265], // Hatikamrul Interchange
    ],
    // N405 / N4 northern branch: Elenga -> Kalihati -> Madhupur -> Dhanbari -> Jamalpur
    branchPath: [
      [89.9185, 24.3385], // Elenga
      [89.9785, 24.4285], // Ghatail South
      [90.0185, 24.5385], // Ghatail
      [90.0265, 24.6185], // Madhupur
      [89.9685, 24.6985], // Dhanbari
      [89.9485, 24.8185], // Kendua / Sarishabari East
      [89.9495, 24.9195], // Jamalpur
    ],
  },
  {
    id: 'hwy-n5',
    code: 'N5',
    name: 'Dhaka – Bogura – Rangpur – Dinajpur – Banglabandha Highway',
    lengthKm: 507,
    corridorSummary:
      'Dhaka → Manikganj → Jamuna/Hatikamrul → Bogura → Rangpur → Dinajpur → Banglabandha',
    shieldCoord: [89.31, 25.18], // Between Bogura & Rangpur (Gobindaganj)
    trafficWeight: 1.28,
    osrmAnchors: [
      [90.3352, 23.7825], // Gabtali Dhaka
      [90.2585, 23.8585], // Savar / Nabinagar
      [90.0085, 23.8615], // Manikganj
      [89.7765, 23.7885], // Paturia Ghat
      [89.5125, 24.4265], // Hatikamrul
      [89.3725, 24.8465], // Bogura
      [89.3725, 25.1385], // Gobindaganj
      [89.2515, 25.7439], // Rangpur
      [88.8885, 25.7785], // Saidpur
      [88.6365, 25.6279], // Dinajpur / Dashmail
      [88.4645, 26.0315], // Thakurgaon
      [88.5545, 26.3345], // Panchagarh
      [88.4045, 26.6245], // Banglabandha Zero Point
    ],
    path: [
      [90.3352, 23.7825], // Gabtali
      [90.2685, 23.8385], // Savar
      [90.2085, 23.8845], // Dhamrai
      [90.0985, 23.8785], // Golora
      [90.0085, 23.8615], // Manikganj
      [89.8985, 23.8285], // Baniajuri / Barangail
      [89.7765, 23.7885], // Paturia / Aricha
      [89.6625, 23.9245], // Nagarbari / Kashinathpur West
      [89.5985, 24.0885], // Shahjadpur
      [89.5585, 24.2885], // Ullapara
      [89.5125, 24.4265], // Hatikamrul Interchange
      [89.4585, 24.5385], // Chandaikona
      [89.4225, 24.6685], // Sherpur (Bogura)
      [89.3725, 24.8465], // Bogura
      [89.3485, 24.9885], // Mohasthangarh / Shibganj
      [89.3725, 25.1385], // Gobindaganj
      [89.3485, 25.2785], // Palashbari
      [89.3085, 25.4385], // Pirganj
      [89.2785, 25.5885], // Mithapukur
      [89.2515, 25.7439], // Rangpur Modern More
      [89.0885, 25.7785], // Taraganj
      [88.8885, 25.7785], // Saidpur
      [88.7485, 25.7685], // Beldanga / Dashmail approach
      [88.6425, 25.7285], // Dashmail (Dinajpur)
      [88.5685, 25.8885], // Birganj
      [88.4645, 26.0315], // Thakurgaon
      [88.5185, 26.1885], // Boda
      [88.5545, 26.3345], // Panchagarh
      [88.4785, 26.4785], // Bhajanpur
      [88.4045, 26.6245], // Banglabandha / Tetulia
    ],
  },
  {
    id: 'hwy-n6',
    code: 'N6',
    name: 'Hatikamrul – Kashinathpur – Pabna – Natore – Rajshahi Highway',
    lengthKm: 150,
    corridorSummary:
      'Hatikamrul / Kashinathpur → Pabna → Banpara → Natore → Rajshahi',
    shieldCoord: [89.02, 24.38], // Near Natore / Banpara
    trafficWeight: 0.95,
    osrmAnchors: [
      [89.5125, 24.4265], // Hatikamrul
      [89.2425, 24.0064], // Pabna
      [89.0785, 24.1325], // Dashuria
      [89.0925, 24.3085], // Banpara
      [88.9865, 24.4125], // Natore
      [88.8185, 24.3745], // Puthia
      [88.6042, 24.3745], // Rajshahi
    ],
    path: [
      [89.5125, 24.4265], // Hatikamrul
      [89.3885, 24.3585], // Tarash / Gurudaspur East
      [89.2585, 24.3245], // Kachikata / Bonpara East
      [89.2425, 24.0064], // Pabna connector (Kashinathpur-Pabna)
      [89.1485, 24.0685], // Tebunia
      [89.0785, 24.1325], // Dashuria
      [89.0925, 24.3085], // Banpara
      [89.0485, 24.3685], // Ahmedpur
      [88.9865, 24.4125], // Natore
      [88.9025, 24.3945], // Jhalmalia
      [88.8185, 24.3745], // Puthia
      [88.7285, 24.3725], // Baneshwar
      [88.6625, 24.3765], // Katakhali
      [88.6042, 24.3745], // Rajshahi
    ],
  },
  {
    id: 'hwy-n7',
    code: 'N7',
    name: 'Daulatdia – Faridpur – Magura – Jhenaidah – Jashore – Khulna – Mongla',
    lengthKm: 252,
    corridorSummary:
      'Daulatdia / Faridpur → Magura → Jhenaidah → Jashore → Khulna → Mongla',
    shieldCoord: [89.22, 23.38], // Near Jhenaidah / Magura
    trafficWeight: 1.05,
    osrmAnchors: [
      [89.7765, 23.7685], // Daulatdia Ghat
      [89.8333, 23.6070], // Faridpur
      [89.4208, 23.4873], // Magura
      [89.1726, 23.5448], // Jhenaidah
      [89.2167, 23.1667], // Jashore
      [89.4285, 23.0285], // Noapara
      [89.5403, 22.8456], // Khulna
      [89.5985, 22.4825], // Mongla Port
    ],
    path: [
      [89.7765, 23.7685], // Daulatdia Ghat
      [89.7885, 23.6885], // Goalanda / Rajbari More
      [89.8333, 23.6070], // Faridpur
      [89.7285, 23.5485], // Madhukhali
      [89.5885, 23.5125], // Kamarkhali (Gorai Bridge)
      [89.4208, 23.4873], // Magura
      [89.2985, 23.5245], // Sreepur / Hatgopalpur
      [89.1726, 23.5448], // Jhenaidah
      [89.1485, 23.4185], // Kaliganj
      [89.1785, 23.2885], // Barobazar
      [89.2167, 23.1667], // Jashore
      [89.3285, 23.0985], // Rupdia / Chengutia
      [89.4285, 23.0285], // Noapara
      [89.4885, 22.9385], // Phultala
      [89.5403, 22.8456], // Khulna
      [89.5785, 22.7985], // Rupsha Bridge
      [89.6485, 22.7085], // Katakhali / Fakirhat
      [89.6285, 22.5885], // Rampal / Digraj
      [89.5985, 22.4825], // Mongla Port
    ],
  },
  {
    id: 'hwy-n8',
    code: 'N8',
    name: 'Dhaka – Mawa – Padma Bridge – Bhanga – Barishal – Patuakhali Expressway',
    lengthKm: 191,
    corridorSummary:
      'Dhaka → Mawa → Padma Bridge → Bhanga → Barishal → Patuakhali',
    shieldCoord: [90.24, 22.95], // Near Madaripur / Barishal North
    trafficWeight: 1.22,
    osrmAnchors: [
      [90.4285, 23.7025], // Postogola / Jatrabari Expressway start
      [90.3485, 23.6285], // Dhaleshwari Toll
      [90.2642, 23.4718], // Mawa Expressway Plaza
      [90.2442, 23.4048], // Padma Bridge South (Janjira)
      [89.9825, 23.3852], // Bhanga Cloverleaf Interchange
      [90.1585, 23.1785], // Tekerhat / Madaripur
      [90.3535, 22.7010], // Barishal
      [90.3345, 22.3596], // Patuakhali
    ],
    path: [
      [90.4285, 23.7025], // Jatrabari / Postogola
      [90.3885, 23.6585], // Keraniganj / Hasnabad
      [90.3485, 23.6085], // Dhaleshwari Bridge
      [90.3125, 23.5485], // Nimtala
      [90.2852, 23.5045], // Sreenagar
      [90.2642, 23.4718], // Mawa Toll Plaza
      [90.2585, 23.4425], // Padma Bridge Midspan
      [90.2442, 23.4048], // Janjira / Zajira South
      [90.1582, 23.3568], // Shibchar / Pachchar
      [90.0685, 23.3725], // Maligram
      [89.9825, 23.3852], // Bhanga Cloverleaf Interchange
      [90.0285, 23.2785], // Tekerhat
      [90.0885, 23.1885], // Mostafapur (Madaripur)
      [90.1585, 23.0985], // Kalkini / Bhurghata
      [90.2285, 22.9785], // Gournadi
      [90.2985, 22.8485], // Wazirpur / Babuganj
      [90.3535, 22.7010], // Barishal
      [90.3485, 22.5885], // Bakerganj
      [90.3425, 22.4685], // Lebukhali (Payra Bridge)
      [90.3345, 22.3596], // Patuakhali
    ],
  },
];

/**
 * Iconic National Highway bridge, toll plaza, and interchange chokepoints that experience
 * pulsing congestion waves during BST morning (07:30–10:30) and evening (16:30–20:30) rush hours.
 */
export const NATIONAL_HIGHWAY_CHOKEPOINTS: HighwayChokepointDef[] = [
  {
    id: 'hwy-cp-padma',
    name: 'Padma Bridge Toll Plaza',
    highwayCode: 'N8',
    coords: [90.2618, 23.4455],
    radiusKm: 6.5,
    peakSeverity: 0.92,
  },
  {
    id: 'hwy-cp-jamuna',
    name: 'Jamuna Bridge Toll & Approach',
    highwayCode: 'N4',
    coords: [89.7768, 24.3996],
    radiusKm: 7.0,
    peakSeverity: 0.96,
  },
  {
    id: 'hwy-cp-katchpur',
    name: 'Katchpur Bridge Junction',
    highwayCode: 'N1',
    coords: [90.5205, 23.7042],
    radiusKm: 4.5,
    peakSeverity: 0.98,
  },
  {
    id: 'hwy-cp-meghna-gumti',
    name: 'Meghna–Gumti Bridge Toll',
    highwayCode: 'N1',
    coords: [90.6625, 23.5705],
    radiusKm: 6.5,
    peakSeverity: 0.90,
  },
  {
    id: 'hwy-cp-elenga',
    name: 'Elenga Interchange Bottleneck',
    highwayCode: 'N4',
    coords: [89.9185, 24.3385],
    radiusKm: 5.5,
    peakSeverity: 0.94,
  },
];

/**
 * Evaluate pulsing bridge/toll chokepoint glow intensities for the active BST minute.
 * Peaks cleanly during BST morning (07:30–10:30) and evening (16:30–20:30) rush hours.
 */
export function evaluateHighwayChokepoints(
  minutesOfDay: number
): ActiveHighwayChokepoint[] {
  const normHour = normalizeDayMinutes(minutesOfDay) / 60;

  // Smooth Gaussian-like rush envelopes centered on 09:00 BST and 18:30 BST
  const morningWindow =
    normHour >= 7.0 && normHour <= 11.0
      ? Math.max(0, 1 - Math.pow((normHour - 9.0) / 1.85, 2))
      : 0;
  const eveningWindow =
    normHour >= 16.0 && normHour <= 21.0
      ? Math.max(0, 1 - Math.pow((normHour - 18.5) / 2.25, 2))
      : 0;
  const peakFactor = Math.max(morningWindow, eveningWindow);

  if (peakFactor <= 0.08) return [];

  return NATIONAL_HIGHWAY_CHOKEPOINTS.map((cp) => ({
    ...cp,
    intensity: Number(Math.min(1, peakFactor * cp.peakSeverity).toFixed(3)),
  }));
}

/**
 * Estimate active intercity highway vehicle flow across N1–N8 for the Top-Right live telemetry pill.
 */
export function estimateActiveHighwayFlowCount(minutesOfDay: number): number {
  const normHour = normalizeDayMinutes(minutesOfDay) / 60;
  // Intercity Bangladesh highways stay lively even overnight (overnight AC coaches & freight trucks!)
  let factor = 0.48;
  if (normHour >= 7 && normHour <= 11) {
    factor = 0.85 + 0.15 * Math.sin(((normHour - 7) / 4) * Math.PI);
  } else if (normHour > 11 && normHour < 16) {
    factor = 0.72;
  } else if (normHour >= 16 && normHour <= 21.5) {
    factor = 0.90 + 0.15 * Math.sin(((normHour - 16) / 5.5) * Math.PI);
  } else if (normHour > 21.5 || normHour < 5) {
    // Overnight intercity coach & freight convoy wave (N1, N2, N5, N7, N8)
    factor = 0.56;
  }
  return Math.round(420 * factor);
}

/**
 * Generate flowing directional intercity highway light-streak streams (bus, freight, car)
 * along all 8 national highways (N1–N8 + N405) for deck.gl TripsLayer rendering (strictly NO circles/balls).
 */
export function buildNationalHighwayStreams(
  highways: NationalHighwayDef[]
): HighwayTrafficStream[] {
  const streams: HighwayTrafficStream[] = [];
  const classes: ('bus' | 'freight' | 'car')[] = ['bus', 'car', 'freight', 'car'];

  for (let hIdx = 0; hIdx < highways.length; hIdx++) {
    const hwy = highways[hIdx];
    const polylines: { suffix: string; coords: LngLat[]; weight: number }[] = [
      { suffix: 'main', coords: hwy.path, weight: hwy.trafficWeight },
    ];
    if (hwy.branchPath && hwy.branchPath.length >= 2) {
      polylines.push({
        suffix: 'branch',
        coords: hwy.branchPath,
        weight: 0.45,
      });
    }

    for (const line of polylines) {
      if (line.coords.length < 2) continue;
      const measured = measureLocalPolyline(line.coords);
      const countPerDir = Math.max(
        3,
        Math.min(11, Math.round((measured.totalKm / 48) * line.weight + 2))
      );

      for (const direction of [1, -1] as const) {
        const ordered =
          direction === 1 ? line.coords : [...line.coords].reverse();
        const orderedMeasure = measureLocalPolyline(ordered);
        const path3d: LngLatZ[] = ordered.map(([lng, lat]) => [lng, lat, 2.8]);

        // Travel duration proportional to highway length (fast enough to feel visibly alive at country zoom)
        const baseTripSec = Math.max(
          28,
          Math.min(76, orderedMeasure.totalKm * 0.16)
        );

        for (let k = 0; k < countPerDir; k++) {
          const seed = (hIdx * 31 + k * 17 + (direction === 1 ? 3 : 11)) % 100;
          const vClass = classes[(hIdx + k) % classes.length];
          const classSpeedScale =
            vClass === 'car' ? 0.88 : vClass === 'bus' ? 1.0 : 1.18;
          const dur = baseTripSec * classSpeedScale;
          const phaseOffset =
            ((k + seed * 0.004) / countPerDir) * HWY_LOOP_PERIOD;

          const baseTimestamps = orderedMeasure.cumulativeKm.map(
            (km) => (km / orderedMeasure.totalKm) * dur
          );

          // Emit 3 periodic copies across [-period, +2*period] for seamless wraparound without visual pops
          for (const cycle of [-1, 0, 1]) {
            const shift = phaseOffset + cycle * HWY_LOOP_PERIOD;
            const endT = shift + dur;
            if (endT < 0 || shift > HWY_LOOP_PERIOD) continue;

            streams.push({
              id: `${hwy.id}-${line.suffix}-${direction}-${k}-c${cycle}`,
              highwayCode: hwy.code,
              vehicleClass: vClass,
              path: path3d,
              timestamps: baseTimestamps.map((t) => Number((t + shift).toFixed(2))),
              direction,
            });
          }
        }
      }
    }
  }

  return streams;
}

function readCachedHighwayPath(id: string): LngLat[] | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(HWY_OSRM_CACHE_PREFIX + id);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length < 4) return null;
    return parsed as LngLat[];
  } catch {
    return null;
  }
}

function writeCachedHighwayPath(id: string, coords: LngLat[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(HWY_OSRM_CACHE_PREFIX + id, JSON.stringify(coords));
  } catch {
    // Ignore storage quota errors
  }
}

function simplifyHighwayPolyline(raw: LngLat[], maxPoints = 180): LngLat[] {
  if (raw.length <= maxPoints) return raw;
  const out: LngLat[] = [raw[0]];
  const step = Math.ceil(raw.length / (maxPoints - 2));
  for (let i = step; i < raw.length - 1; i += step) {
    out.push(raw[i]);
  }
  out.push(raw[raw.length - 1]);
  return out;
}

/**
 * Load any already-cached OSRM-snapped highway geometries synchronously from localStorage
 * so repeat visits render 100% OSRM-snapped highways on frame 1 with zero network traffic.
 */
export function getInitialNationalHighways(): NationalHighwayDef[] {
  return BANGLADESH_NATIONAL_HIGHWAYS.map((hwy) => {
    const cached = readCachedHighwayPath(hwy.id);
    return cached ? { ...hwy, path: cached } : hwy;
  });
}

/**
 * Gently hydrate uncached N1–N8 highway paths via free keyless OSRM road-snapping
 * (strictly sequential + 650ms spaced + cached in localStorage so zero rate-limit bursts ever occur).
 */
export async function hydrateNationalHighwaysWithOsrm(
  current: NationalHighwayDef[],
  onHydrated: (updated: NationalHighwayDef[]) => void,
  signal?: AbortSignal
): Promise<void> {
  const working = [...current];
  let changed = false;

  for (let i = 0; i < working.length; i++) {
    if (signal?.aborted) return;
    const hwy = working[i];
    if (readCachedHighwayPath(hwy.id)) continue;

    try {
      const coordStr = hwy.osrmAnchors
        .map(([lng, lat]) => `${lng.toFixed(4)},${lat.toFixed(4)}`)
        .join(';');
      const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=simplified&geometries=geojson`;

      const controller = new AbortController();
      const onAbort = () => controller.abort();
      signal?.addEventListener('abort', onAbort, { once: true });
      const timer = setTimeout(() => controller.abort(), 5500);

      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);

      if (res.ok) {
        const json = (await res.json()) as {
          routes?: { geometry?: { coordinates?: unknown[] } }[];
        };
        const raw = json?.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(raw) && raw.length >= 12) {
          const valid: LngLat[] = [];
          for (const pt of raw) {
            if (
              Array.isArray(pt) &&
              pt.length >= 2 &&
              typeof pt[0] === 'number' &&
              typeof pt[1] === 'number' &&
              Number.isFinite(pt[0]) &&
              Number.isFinite(pt[1])
            ) {
              valid.push([
                Number(pt[0].toFixed(4)),
                Number(pt[1].toFixed(4)),
              ]);
            }
          }
          if (valid.length >= 12) {
            const simplified = simplifyHighwayPolyline(valid, 190);
            writeCachedHighwayPath(hwy.id, simplified);
            working[i] = { ...hwy, path: simplified };
            changed = true;
            onHydrated([...working]);
          }
        }
      }
    } catch {
      // Keep dense real-town curved fallback silently if OSRM is unreachable
    }

    // Polite spacing between OSRM calls to guarantee zero rate-limit bursts
    if (!signal?.aborted && i < working.length - 1) {
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, 650);
        signal?.addEventListener(
          'abort',
          () => {
            clearTimeout(t);
            resolve();
          },
          { once: true }
        );
      });
    }
  }

  if (changed && !signal?.aborted) {
    onHydrated([...working]);
  }
}
