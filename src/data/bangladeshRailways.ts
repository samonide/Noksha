import type {
  IntercityTrainSchedule,
  LngLat,
  RailCorridorColorKey,
  RailCorridorDef,
  RailwayStation,
  VisualMode,
} from '../types/simulation';

/**
 * Geographically accurate Bangladesh Railway station registry across East & West Zones.
 */
export const BANGLADESH_RAIL_STATIONS: RailwayStation[] = [
  // Dhaka Metro & Approach
  { id: 'dhaka', name: 'Dhaka Kamalapur', code: 'DA', zone: 'East Zone', corridorLabel: 'National Rail Hub', colorKey: 'eastern', coords: [90.4266, 23.7318], tier: 'hub' },
  { id: 'airport', name: 'Dhaka Airport', code: 'DAAP', zone: 'East Zone', corridorLabel: 'Dhaka North Approach', colorKey: 'eastern', coords: [90.4086, 23.8513], tier: 'major' },
  { id: 'tongi', name: 'Tongi Junction', code: 'TNG', zone: 'East Zone', corridorLabel: 'East / North Junction', colorKey: 'eastern', coords: [90.4098, 23.8935], tier: 'junction' },
  { id: 'joydebpur', name: 'Joydebpur Junction', code: 'JYP', zone: 'East Zone', corridorLabel: 'North / Mymensingh Junction', colorKey: 'northbengal', coords: [90.4222, 23.9988], tier: 'major' },

  // Dhaka – Chattogram Mainline
  { id: 'ghorashal', name: 'Ghorashal', code: 'GSL', zone: 'East Zone', corridorLabel: 'Eastern Mainline', colorKey: 'eastern', coords: [90.6315, 23.9478], tier: 'junction' },
  { id: 'narsingdi', name: 'Narsingdi', code: 'NRD', zone: 'East Zone', corridorLabel: 'Eastern Mainline', colorKey: 'eastern', coords: [90.7176, 23.9229], tier: 'major' },
  { id: 'bhairab', name: 'Bhairab Bazar Junction', code: 'BHB', zone: 'East Zone', corridorLabel: 'Meghna Rail Bridge', colorKey: 'eastern', coords: [90.9806, 24.0485], tier: 'major' },
  { id: 'ashuganj', name: 'Ashuganj', code: 'ASG', zone: 'East Zone', corridorLabel: 'Eastern Mainline', colorKey: 'eastern', coords: [91.0068, 24.0342], tier: 'junction' },
  { id: 'brahmanbaria', name: 'Brahmanbaria', code: 'BBR', zone: 'East Zone', corridorLabel: 'Eastern Mainline', colorKey: 'eastern', coords: [91.1095, 23.9636], tier: 'major' },
  { id: 'akhaura', name: 'Akhaura Junction', code: 'AKH', zone: 'East Zone', corridorLabel: 'Chattogram / Sylhet Hub', colorKey: 'eastern', coords: [91.2118, 23.8768], tier: 'hub' },
  { id: 'cumilla', name: 'Cumilla', code: 'CML', zone: 'East Zone', corridorLabel: 'Eastern Mainline', colorKey: 'eastern', coords: [91.1672, 23.4573], tier: 'major' },
  { id: 'laksam', name: 'Laksam Junction', code: 'LKS', zone: 'East Zone', corridorLabel: 'Chandpur / Noakhali Hub', colorKey: 'eastern', coords: [91.1214, 23.2408], tier: 'major' },
  { id: 'feni', name: 'Feni Junction', code: 'FNI', zone: 'East Zone', corridorLabel: 'Eastern Mainline', colorKey: 'eastern', coords: [91.3976, 23.0182], tier: 'major' },
  { id: 'sitakunda', name: 'Sitakunda', code: 'SKD', zone: 'East Zone', corridorLabel: 'Eastern Mainline', colorKey: 'eastern', coords: [91.6625, 22.6203], tier: 'junction' },
  { id: 'chattogram', name: 'Chattogram', code: 'CTG', zone: 'East Zone', corridorLabel: 'Port City Rail Hub', colorKey: 'eastern', coords: [91.8256, 22.3338], tier: 'hub' },

  // Chattogram – Cox's Bazar Line
  { id: 'patiya', name: 'Patiya', code: 'PTY', zone: 'East Zone', corridorLabel: "Cox's Bazar Corridor", colorKey: 'coxsbazar', coords: [91.9774, 22.2974], tier: 'junction' },
  { id: 'dohazari', name: 'Dohazari', code: 'DHZ', zone: 'East Zone', corridorLabel: "Cox's Bazar Corridor", colorKey: 'coxsbazar', coords: [92.0631, 22.1592], tier: 'major' },
  { id: 'satkania', name: 'Satkania', code: 'STK', zone: 'East Zone', corridorLabel: "Cox's Bazar Corridor", colorKey: 'coxsbazar', coords: [92.0672, 22.0785], tier: 'junction' },
  { id: 'chakaria', name: 'Chakaria', code: 'CKR', zone: 'East Zone', corridorLabel: "Cox's Bazar Corridor", colorKey: 'coxsbazar', coords: [92.0772, 21.7712], tier: 'major' },
  { id: 'dulahazara', name: 'Dulahazara', code: 'DLH', zone: 'East Zone', corridorLabel: "Cox's Bazar Corridor", colorKey: 'coxsbazar', coords: [92.0835, 21.6691], tier: 'junction' },
  { id: 'ramu', name: 'Ramu Junction', code: 'RMU', zone: 'East Zone', corridorLabel: "Cox's Bazar Corridor", colorKey: 'coxsbazar', coords: [92.1034, 21.4302], tier: 'major' },
  { id: 'coxsbazar', name: "Cox's Bazar Iconic", code: 'CXB', zone: 'East Zone', corridorLabel: "Cox's Bazar Terminus", colorKey: 'coxsbazar', coords: [92.0124, 21.4418], tier: 'hub' },

  // Sylhet Corridor
  { id: 'shaistaganj', name: 'Shaistaganj', code: 'SHG', zone: 'East Zone', corridorLabel: 'Sylhet Corridor', colorKey: 'sylhet', coords: [91.4562, 24.2746], tier: 'major' },
  { id: 'srimangal', name: 'Srimangal', code: 'SRM', zone: 'East Zone', corridorLabel: 'Sylhet Corridor', colorKey: 'sylhet', coords: [91.7296, 24.3086], tier: 'major' },
  { id: 'kulaura', name: 'Kulaura Junction', code: 'KLR', zone: 'East Zone', corridorLabel: 'Sylhet Corridor', colorKey: 'sylhet', coords: [92.0312, 24.5231], tier: 'major' },
  { id: 'maijgaon', name: 'Maijgaon', code: 'MJG', zone: 'East Zone', corridorLabel: 'Sylhet Corridor', colorKey: 'sylhet', coords: [91.9502, 24.7252], tier: 'junction' },
  { id: 'sylhet', name: 'Sylhet', code: 'SYL', zone: 'East Zone', corridorLabel: 'Sylhet Terminus', colorKey: 'sylhet', coords: [91.8682, 24.8825], tier: 'hub' },

  // Laksam Branches (Chandpur & Noakhali)
  { id: 'chandpur', name: 'Chandpur', code: 'CDP', zone: 'East Zone', corridorLabel: 'Chandpur Branch', colorKey: 'eastern', coords: [90.6462, 23.2268], tier: 'major' },
  { id: 'noakhali', name: 'Noakhali (Maijdee)', code: 'NKL', zone: 'East Zone', corridorLabel: 'Noakhali Branch', colorKey: 'eastern', coords: [91.0973, 22.8688], tier: 'major' },

  // Padma Bridge – Southwest Rail Link (Khulna & Benapole)
  { id: 'mawa', name: 'Mawa', code: 'MWA', zone: 'West Zone', corridorLabel: 'Padma Bridge Rail Link', colorKey: 'padma', coords: [90.2642, 23.4718], tier: 'major' },
  { id: 'padmabridge', name: 'Padma Bridge', code: 'PBR', zone: 'West Zone', corridorLabel: 'Padma Bridge Lower Deck', colorKey: 'padma', coords: [90.2618, 23.4455], tier: 'junction' },
  { id: 'shibchar', name: 'Shibchar', code: 'SBC', zone: 'West Zone', corridorLabel: 'Padma Bridge Rail Link', colorKey: 'padma', coords: [90.1582, 23.3568], tier: 'junction' },
  { id: 'bhanga', name: 'Bhanga Junction', code: 'BNG', zone: 'West Zone', corridorLabel: 'Padma Bridge Hub', colorKey: 'padma', coords: [89.9825, 23.3852], tier: 'major' },
  { id: 'kashiani', name: 'Kashiani Junction', code: 'KSH', zone: 'West Zone', corridorLabel: 'Padma Bridge Rail Link', colorKey: 'padma', coords: [89.7014, 23.2148], tier: 'junction' },
  { id: 'narail', name: 'Narail', code: 'NRL', zone: 'West Zone', corridorLabel: 'Padma Bridge Rail Link', colorKey: 'padma', coords: [89.5062, 23.1642], tier: 'major' },
  { id: 'singia', name: 'Singia', code: 'SNG', zone: 'West Zone', corridorLabel: 'Southwest Mainline', colorKey: 'padma', coords: [89.3185, 23.1338], tier: 'junction' },
  { id: 'jashore', name: 'Jashore Junction', code: 'JSR', zone: 'West Zone', corridorLabel: 'Southwest / Benapole Hub', colorKey: 'padma', coords: [89.2054, 23.1618], tier: 'hub' },
  { id: 'noapara', name: 'Noapara', code: 'NPR', zone: 'West Zone', corridorLabel: 'Southwest Mainline', colorKey: 'padma', coords: [89.3948, 23.0252], tier: 'junction' },
  { id: 'khulna', name: 'Khulna', code: 'KHL', zone: 'West Zone', corridorLabel: 'Southwest Terminus', colorKey: 'padma', coords: [89.5582, 22.8208], tier: 'hub' },
  { id: 'benapole', name: 'Benapole', code: 'BNP', zone: 'West Zone', corridorLabel: 'Benapole Border Rail', colorKey: 'padma', coords: [88.8982, 23.0442], tier: 'major' },

  // Jamuna Bridge – Rajshahi & North Bengal Corridors
  { id: 'tangail', name: 'Tangail', code: 'TGL', zone: 'West Zone', corridorLabel: 'Jamuna Corridor', colorKey: 'northbengal', coords: [89.9562, 24.2524], tier: 'major' },
  { id: 'jamunabridge', name: 'Jamuna Rail Bridge', code: 'JMB', zone: 'West Zone', corridorLabel: 'Jamuna Bridge Crossing', colorKey: 'northbengal', coords: [89.7768, 24.3996], tier: 'major' },
  { id: 'ullapara', name: 'Ullapara', code: 'ULP', zone: 'West Zone', corridorLabel: 'North Bengal Mainline', colorKey: 'northbengal', coords: [89.5665, 24.3168], tier: 'junction' },
  { id: 'ishwardi', name: 'Ishwardi Bypass', code: 'ISD', zone: 'West Zone', corridorLabel: 'West Zone Junction', colorKey: 'northbengal', coords: [89.0825, 24.1328], tier: 'major' },
  { id: 'natore', name: 'Natore', code: 'NTR', zone: 'West Zone', corridorLabel: 'Rajshahi / North Junction', colorKey: 'northbengal', coords: [88.9965, 24.4125], tier: 'major' },
  { id: 'rajshahi', name: 'Rajshahi', code: 'RAJ', zone: 'West Zone', corridorLabel: 'Rajshahi Terminus', colorKey: 'northbengal', coords: [88.6085, 24.3742], tier: 'hub' },
  { id: 'bogura', name: 'Bogura', code: 'BGR', zone: 'West Zone', corridorLabel: 'North Bengal Line', colorKey: 'northbengal', coords: [89.3738, 24.8502], tier: 'major' },
  { id: 'santahar', name: 'Santahar Junction', code: 'STU', zone: 'West Zone', corridorLabel: 'North Bengal Hub', colorKey: 'northbengal', coords: [88.9835, 24.8012], tier: 'major' },
  { id: 'parbatipur', name: 'Parbatipur Junction', code: 'PBT', zone: 'West Zone', corridorLabel: 'Northern Rail Hub', colorKey: 'northbengal', coords: [88.9182, 25.6618], tier: 'hub' },
  { id: 'rangpur', name: 'Rangpur', code: 'RGP', zone: 'West Zone', corridorLabel: 'Rangpur Terminus', colorKey: 'northbengal', coords: [89.2572, 25.7368], tier: 'hub' },
  { id: 'dinajpur', name: 'Dinajpur', code: 'DJP', zone: 'West Zone', corridorLabel: 'Panchagarh Mainline', colorKey: 'northbengal', coords: [88.6345, 25.6228], tier: 'major' },
  { id: 'panchagarh', name: 'Panchagarh (Bir Muktijoddha)', code: 'PNC', zone: 'West Zone', corridorLabel: 'Northernmost Terminus', colorKey: 'northbengal', coords: [88.5582, 26.3278], tier: 'hub' },

  // Dhaka – Mymensingh – Jamalpur – Dewanganj
  { id: 'sripur', name: 'Sripur', code: 'SRP', zone: 'East Zone', corridorLabel: 'Mymensingh Line', colorKey: 'northbengal', coords: [90.4785, 24.1982], tier: 'junction' },
  { id: 'gafargaon', name: 'Gafargaon', code: 'GFG', zone: 'East Zone', corridorLabel: 'Mymensingh Line', colorKey: 'northbengal', coords: [90.5562, 24.4328], tier: 'junction' },
  { id: 'mymensingh', name: 'Mymensingh Junction', code: 'MYN', zone: 'East Zone', corridorLabel: 'Mymensingh Hub', colorKey: 'northbengal', coords: [90.4095, 24.7568], tier: 'hub' },
  { id: 'jamalpur', name: 'Jamalpur Town', code: 'JML', zone: 'East Zone', corridorLabel: 'Dewanganj Line', colorKey: 'northbengal', coords: [89.9482, 24.9228], tier: 'major' },
  { id: 'dewanganj', name: 'Dewanganj Bazar', code: 'DWJ', zone: 'East Zone', corridorLabel: 'Dewanganj Terminus', colorKey: 'northbengal', coords: [89.7542, 25.1582], tier: 'major' },
];

export const RAILWAY_STATION_BY_ID = new Map<string, RailwayStation>(
  BANGLADESH_RAIL_STATIONS.map((s) => [s.id, s])
);

// Shared geographically accurate track segments composed cleanly into full corridors
// Exact Dhaka Kamalapur -> Malibagh -> Mogbazar -> Kawran Bazar -> Tejgaon -> Banani -> Cantonment -> Airport -> Tongi alignment
const SEG_DHAKA_TO_TONGI: LngLat[] = [
  [90.4266, 23.7318], // Dhaka Kamalapur
  [90.4222, 23.7448], // Khilgaon Railgate
  [90.4134, 23.7491], // Malibagh Railgate
  [90.4036, 23.7495], // Mogbazar Rail Crossing
  [90.3976, 23.7524], // Kawran Bazar / FDC curve
  [90.3994, 23.7606], // Tejgaon Railway Station
  [90.4018, 23.7702], // Nakhalpara
  [90.4044, 23.7788], // Mohakhali Rail Crossing
  [90.4058, 23.7938], // Banani Rail Station
  [90.4076, 23.8180], // Dhaka Cantonment Station
  [90.4126, 23.8358], // Nikunja / Kuril
  [90.4086, 23.8515], // Dhaka Airport Station
  [90.4058, 23.8732], // Uttara / Abdullahpur
  [90.4015, 23.8935], // Tongi Junction
];

const SEG_TONGI_TO_AKHAURA: LngLat[] = [
  [90.4098, 23.8935], // Tongi
  [90.4785, 23.9224], // Pubail
  [90.5562, 23.9465], // Arikhola / Kaliganj
  [90.6315, 23.9478], // Ghorashal
  [90.6782, 23.9385], // Jinaradi
  [90.7176, 23.9229], // Narsingdi
  [90.7852, 23.9462], // Amirganj
  [90.8585, 23.9825], // Methikanda / Raipura
  [90.9225, 24.0218], // Daulatkandi
  [90.9806, 24.0485], // Bhairab Bazar Junction
  [90.9965, 24.0412], // Bhairab / Meghna Rail Bridge
  [91.0068, 24.0342], // Ashuganj
  [91.0642, 24.0012], // Talshahar
  [91.1095, 23.9636], // Brahmanbaria
  [91.1585, 23.9212], // Paghachong / Bhatshala
  [91.2118, 23.8768], // Akhaura Junction
];

const SEG_AKHAURA_TO_CHATTOGRAM: LngLat[] = [
  [91.2118, 23.8768], // Akhaura Junction
  [91.1982, 23.7985], // Gangasagar / Imambari
  [91.1785, 23.7245], // Kasba
  [91.1682, 23.6285], // Shashidal / Saldanadi
  [91.1652, 23.5325], // Rajapur / Sadar Rasulpur
  [91.1672, 23.4573], // Cumilla
  [91.1512, 23.3825], // Mynamati / Lalmai
  [91.1328, 23.3065], // Ali Shahar
  [91.1214, 23.2408], // Laksam Junction
  [91.1965, 23.1825], // Nangalkot
  [91.2785, 23.1245], // Hasanpur / Gunabati
  [91.3485, 23.0652], // Sharshadi
  [91.3976, 23.0182], // Feni Junction
  [91.4582, 22.9485], // Fazilpur
  [91.5185, 22.8685], // Muhuriganj / Chinki Astana
  [91.5785, 22.7785], // Mirsarai / Bartakia
  [91.6225, 22.6952], // Baraiyadhala
  [91.6625, 22.6203], // Sitakunda
  [91.7012, 22.5285], // Kumira
  [91.7385, 22.4485], // Bhatiari
  [91.7785, 22.3925], // Fouzdarhat
  [91.8052, 22.3562], // Pahartali
  [91.8256, 22.3338], // Chattogram
];

const SEG_CHATTOGRAM_TO_COXSBAZAR: LngLat[] = [
  [91.8256, 22.3338], // Chattogram
  [91.8562, 22.3628], // Sholoshahar
  [91.8865, 22.3915], // Janali Hat / Kalurghat approach
  [91.9185, 22.3712], // Gomdandi
  [91.9585, 22.3325], // Dhalghat
  [91.9774, 22.2974], // Patiya
  [92.0125, 22.2485], // Khanhat / Hashimpur
  [92.0631, 22.1592], // Dohazari
  [92.0672, 22.0785], // Satkania
  [92.0752, 21.9685], // Lohagara
  [92.0795, 21.8685], // Harbang
  [92.0772, 21.7712], // Chakaria
  [92.0835, 21.6691], // Dulahazara
  [92.0925, 21.5525], // Islamabad
  [92.1034, 21.4302], // Ramu Junction
  [92.0585, 21.4362], // Link Road approach
  [92.0124, 21.4418], // Cox's Bazar Iconic
];

const SEG_AKHAURA_TO_SYLHET: LngLat[] = [
  [91.2118, 23.8768], // Akhaura Junction
  [91.2615, 23.9512], // Azampur / Mukundapur
  [91.3265, 24.0612], // Harashpur / Montala
  [91.3852, 24.1652], // Shahjibazar / Itakhola
  [91.4562, 24.2746], // Shaistaganj
  [91.5485, 24.2895], // Rashidpur
  [91.6352, 24.2962], // Satgaon
  [91.7296, 24.3086], // Srimangal
  [91.8285, 24.3542], // Bhanugach
  [91.9285, 24.4265], // Shamshernagar / Tilagaon
  [92.0312, 24.5231], // Kulaura Junction
  [92.0085, 24.6185], // Baramchal
  [91.9502, 24.7252], // Maijgaon
  [91.9085, 24.8052], // Fenchuganj / Moglabazar
  [91.8940, 24.8878], // Sylhet East approach curve
  [91.8795, 24.8886], // Surma bridge approach
  [91.8682, 24.8825], // Sylhet
];

const SEG_DHAKA_TO_JASHORE_PADMA: LngLat[] = [
  [90.4266, 23.7318], // Dhaka Kamalapur
  [90.4252, 23.6945], // Gandaria
  [90.3885, 23.6352], // Keraniganj
  [90.3265, 23.5625], // Nimtala
  [90.2852, 23.5145], // Sreenagar
  [90.2642, 23.4718], // Mawa
  [90.2618, 23.4455], // Padma Bridge Lower Rail Deck
  [90.2442, 23.4048], // Padma / Zajira South
  [90.1582, 23.3568], // Shibchar
  [90.0685, 23.3725], // Panchor
  [89.9825, 23.3852], // Bhanga Junction
  [89.8965, 23.3325], // Nagarkanda
  [89.8052, 23.2752], // Muksudpur / Maheshpur
  [89.7014, 23.2148], // Kashiani Junction
  [89.6085, 23.1862], // Lohagara (Narail)
  [89.5062, 23.1642], // Narail
  [89.4065, 23.1485], // Jamdia
  [89.3185, 23.1338], // Singia
  [89.2585, 23.1485], // Rupdia
  [89.2054, 23.1618], // Jashore Junction
];

const SEG_DHAKA_TO_ULLAPARA_JAMUNA: LngLat[] = [
  ...SEG_DHAKA_TO_TONGI,
  [90.4148, 23.9465], // Dhirashram
  [90.4222, 23.9988], // Joydebpur Junction
  [90.3352, 24.0645], // Mouchak
  [90.2485, 24.0925], // Kaliakoir Hi-Tech Park
  [90.1352, 24.1325], // Mirzapur
  [90.0365, 24.1945], // Mahendrapur / Karatia
  [89.9562, 24.2524], // Tangail
  [89.8985, 24.3352], // Kalihati / Elenga
  [89.8265, 24.3982], // Bangabandhu Setu East
  [89.7768, 24.3996], // Jamuna Rail Bridge (Dedicated Bridge)
  [89.7265, 24.3845], // Saydabad / Bangabandhu Setu West
  [89.6485, 24.3545], // Shahid M. Mansur Ali
  [89.5665, 24.3168], // Ullapara
];

function concatSegments(...segs: LngLat[][]): LngLat[] {
  const out: LngLat[] = [];
  for (const seg of segs) {
    for (let i = 0; i < seg.length; i++) {
      if (
        out.length > 0 &&
        out[out.length - 1][0] === seg[i][0] &&
        out[out.length - 1][1] === seg[i][1]
      ) {
        continue;
      }
      out.push(seg[i]);
    }
  }
  return out;
}

/**
 * Complete East & West Zone Bangladesh Railway corridor network.
 */
export const BANGLADESH_RAIL_CORRIDORS: RailCorridorDef[] = [
  {
    id: 'dhaka-chattogram',
    name: 'Dhaka – Chattogram Mainline',
    colorKey: 'eastern',
    path: concatSegments(
      SEG_DHAKA_TO_TONGI,
      SEG_TONGI_TO_AKHAURA,
      SEG_AKHAURA_TO_CHATTOGRAM
    ),
    stationIds: [
      'dhaka',
      'airport',
      'tongi',
      'ghorashal',
      'narsingdi',
      'bhairab',
      'ashuganj',
      'brahmanbaria',
      'akhaura',
      'cumilla',
      'laksam',
      'feni',
      'sitakunda',
      'chattogram',
    ],
  },
  {
    id: 'dhaka-coxsbazar',
    name: "Dhaka – Chattogram – Cox's Bazar Mainline",
    colorKey: 'coxsbazar',
    path: concatSegments(
      SEG_DHAKA_TO_TONGI,
      SEG_TONGI_TO_AKHAURA,
      SEG_AKHAURA_TO_CHATTOGRAM,
      SEG_CHATTOGRAM_TO_COXSBAZAR
    ),
    stationIds: [
      'dhaka',
      'airport',
      'bhairab',
      'akhaura',
      'cumilla',
      'laksam',
      'feni',
      'chattogram',
      'patiya',
      'dohazari',
      'satkania',
      'chakaria',
      'dulahazara',
      'ramu',
      'coxsbazar',
    ],
  },
  {
    id: 'dhaka-sylhet',
    name: 'Dhaka – Sylhet Corridor',
    colorKey: 'sylhet',
    path: concatSegments(
      SEG_DHAKA_TO_TONGI,
      SEG_TONGI_TO_AKHAURA,
      SEG_AKHAURA_TO_SYLHET
    ),
    stationIds: [
      'dhaka',
      'airport',
      'tongi',
      'narsingdi',
      'bhairab',
      'brahmanbaria',
      'akhaura',
      'shaistaganj',
      'srimangal',
      'kulaura',
      'maijgaon',
      'sylhet',
    ],
  },
  {
    id: 'chattogram-sylhet',
    name: 'Chattogram – Sylhet Interzone Line',
    colorKey: 'sylhet',
    path: concatSegments(
      [...SEG_AKHAURA_TO_CHATTOGRAM].reverse(),
      SEG_AKHAURA_TO_SYLHET
    ),
    stationIds: [
      'chattogram',
      'sitakunda',
      'feni',
      'laksam',
      'cumilla',
      'akhaura',
      'shaistaganj',
      'srimangal',
      'kulaura',
      'maijgaon',
      'sylhet',
    ],
  },
  {
    id: 'dhaka-padma-khulna',
    name: 'Dhaka – Padma Bridge – Khulna Rail Link',
    colorKey: 'padma',
    path: concatSegments(SEG_DHAKA_TO_JASHORE_PADMA, [
      [89.2054, 23.1618], // Jashore
      [89.2985, 23.0925], // Chengutia
      [89.3948, 23.0252], // Noapara
      [89.4585, 22.9425], // Phultala
      [89.5125, 22.8785], // Daulatpur
      [89.5582, 22.8208], // Khulna
    ]),
    stationIds: [
      'dhaka',
      'mawa',
      'padmabridge',
      'shibchar',
      'bhanga',
      'kashiani',
      'narail',
      'singia',
      'jashore',
      'noapara',
      'khulna',
    ],
  },
  {
    id: 'dhaka-padma-benapole',
    name: 'Dhaka – Padma Bridge – Benapole Express Link',
    colorKey: 'padma',
    path: concatSegments(SEG_DHAKA_TO_JASHORE_PADMA, [
      [89.2054, 23.1618], // Jashore
      [89.1045, 23.1085], // Jhikargachha
      [88.9985, 23.0712], // Navaron
      [88.8982, 23.0442], // Benapole
    ]),
    stationIds: [
      'dhaka',
      'mawa',
      'padmabridge',
      'bhanga',
      'kashiani',
      'narail',
      'jashore',
      'benapole',
    ],
  },
  {
    id: 'dhaka-jamuna-rajshahi',
    name: 'Dhaka – Jamuna Bridge – Rajshahi Corridor',
    colorKey: 'northbengal',
    path: concatSegments(SEG_DHAKA_TO_ULLAPARA_JAMUNA, [
      [89.5665, 24.3168], // Ullapara
      [89.4525, 24.2685], // Bhangura
      [89.3385, 24.2285], // Chatmohar
      [89.2085, 24.1845], // Muladuli
      [89.0825, 24.1328], // Ishwardi Bypass
      [89.0352, 24.2425], // Abdulpur Junction
      [88.9965, 24.4125], // Natore
      [88.8865, 24.3885], // Arani
      [88.7485, 24.3745], // Sardah Road
      [88.6085, 24.3742], // Rajshahi
    ]),
    stationIds: [
      'dhaka',
      'airport',
      'joydebpur',
      'tangail',
      'jamunabridge',
      'ullapara',
      'ishwardi',
      'natore',
      'rajshahi',
    ],
  },
  {
    id: 'dhaka-northbengal-rangpur',
    name: 'Dhaka – Jamuna – Bogura – Rangpur Corridor',
    colorKey: 'northbengal',
    path: concatSegments(SEG_DHAKA_TO_ULLAPARA_JAMUNA, [
      [89.5665, 24.3168], // Ullapara
      [89.4685, 24.4325], // Sherpur / Hatikamrul curve
      [89.4185, 24.6425], // Sonatola / Bogura South
      [89.3738, 24.8502], // Bogura
      [89.2085, 24.8325], // Talora / Adamdighi
      [88.9835, 24.8012], // Santahar Junction
      [88.9885, 24.9485], // Akkelpur
      [89.0185, 25.1012], // Joypurhat
      [89.0125, 25.2785], // Hili / Panchbibi
      [88.9652, 25.4785], // Birampur / Phulbari
      [88.9182, 25.6618], // Parbatipur Junction
      [89.0885, 25.6985], // Badarganj
      [89.2572, 25.7368], // Rangpur
    ]),
    stationIds: [
      'dhaka',
      'joydebpur',
      'tangail',
      'jamunabridge',
      'ullapara',
      'bogura',
      'santahar',
      'parbatipur',
      'rangpur',
    ],
  },
  {
    id: 'dhaka-northbengal-panchagarh',
    name: 'Dhaka – Santahar – Dinajpur – Panchagarh Mainline',
    colorKey: 'northbengal',
    path: concatSegments(SEG_DHAKA_TO_ULLAPARA_JAMUNA, [
      [89.5665, 24.3168], // Ullapara
      [89.3385, 24.2285], // Chatmohar
      [89.0825, 24.1328], // Ishwardi Bypass
      [88.9965, 24.4125], // Natore
      [88.9912, 24.6185], // Atrai / Raninagar
      [88.9835, 24.8012], // Santahar Junction
      [89.0185, 25.1012], // Joypurhat
      [88.9652, 25.4785], // Phulbari
      [88.9182, 25.6618], // Parbatipur Junction
      [88.7825, 25.6385], // Chirirbandar
      [88.6345, 25.6228], // Dinajpur
      [88.5085, 25.7885], // Setabganj
      [88.4385, 25.9585], // Pirganj
      [88.4485, 26.0385], // Thakurgaon Road
      [88.4985, 26.1852], // Ruhia / Kismat
      [88.5582, 26.3278], // Panchagarh
    ]),
    stationIds: [
      'dhaka',
      'joydebpur',
      'tangail',
      'jamunabridge',
      'ullapara',
      'natore',
      'santahar',
      'parbatipur',
      'dinajpur',
      'panchagarh',
    ],
  },
  {
    id: 'dhaka-mymensingh-dewanganj',
    name: 'Dhaka – Mymensingh – Jamalpur – Dewanganj Corridor',
    colorKey: 'northbengal',
    path: concatSegments(SEG_DHAKA_TO_TONGI, [
      [90.4222, 23.9988], // Joydebpur Junction
      [90.4512, 24.0985], // Rajendrapur
      [90.4785, 24.1982], // Sripur
      [90.5185, 24.3125], // Kaoraid / Mashakhali
      [90.5562, 24.4328], // Gafargaon
      [90.4985, 24.5885], // Trishal / Fatemanagar
      [90.4095, 24.7568], // Mymensingh Junction
      [90.2685, 24.8125], // Bidyaganj / Piyarpur
      [90.1085, 24.8685], // Nandina
      [89.9482, 24.9228], // Jamalpur Town
      [89.8585, 25.0025], // Melandaha
      [89.7985, 25.0852], // Islampur Bazar
      [89.7542, 25.1582], // Dewanganj Bazar
    ]),
    stationIds: [
      'dhaka',
      'airport',
      'joydebpur',
      'sripur',
      'gafargaon',
      'mymensingh',
      'jamalpur',
      'dewanganj',
    ],
  },
  {
    id: 'laksam-chandpur',
    name: 'Laksam – Chandpur Branch',
    colorKey: 'eastern',
    path: [
      [91.1214, 23.2408], // Laksam Junction
      [91.0085, 23.2385], // Chitoshi Road
      [90.9085, 23.2352], // Meher / Shahrasti
      [90.7985, 23.2325], // Hajiganj
      [90.7185, 23.2295], // Modhu Road
      [90.6462, 23.2268], // Chandpur
    ],
    stationIds: ['laksam', 'chandpur'],
  },
  {
    id: 'laksam-noakhali',
    name: 'Laksam – Noakhali Branch',
    colorKey: 'eastern',
    path: [
      [91.1214, 23.2408], // Laksam Junction
      [91.1162, 23.1525], // Nathérpetua / Bipulashar
      [91.1112, 23.0485], // Sonaimuri
      [91.1045, 22.9525], // Chaumuhani
      [91.0973, 22.8688], // Noakhali (Maijdee)
    ],
    stationIds: ['laksam', 'noakhali'],
  },
];

export const RAIL_CORRIDOR_BY_ID = new Map<string, RailCorridorDef>(
  BANGLADESH_RAIL_CORRIDORS.map((c) => [c.id, c])
);

const hm = (h: number, m: number) => h * 60 + m;

/**
 * Published Bangladesh Railway Intercity Timetables (BST departure/arrival & weekly off-days).
 * Day index: 0 = Sun, 1 = Mon, 2 = Tue, 3 = Wed, 4 = Thu, 5 = Fri, 6 = Sat.
 */
export const BANGLADESH_INTERCITY_SCHEDULES: IntercityTrainSchedule[] = [
  // ── Eastern Corridor (#34D399 Emerald) ──────────────────────────────────
  {
    id: 'br-701',
    number: '701',
    name: 'Suborno Express',
    corridorId: 'dhaka-chattogram',
    colorKey: 'eastern',
    corridorLabel: 'Eastern Corridor',
    direction: 'reverse',
    originName: 'Chattogram',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(7, 0),
    arrivalMin: hm(11, 55),
    offDays: [1], // Off Monday
    stopStationIds: ['chattogram', 'feni', 'laksam', 'cumilla', 'akhaura', 'bhairab', 'airport', 'dhaka'],
    cruiseKmh: 92,
  },
  {
    id: 'br-702',
    number: '702',
    name: 'Suborno Express',
    corridorId: 'dhaka-chattogram',
    colorKey: 'eastern',
    corridorLabel: 'Eastern Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Chattogram',
    departureMin: hm(16, 30),
    arrivalMin: hm(21, 25),
    offDays: [1], // Off Monday
    stopStationIds: ['dhaka', 'airport', 'bhairab', 'akhaura', 'cumilla', 'laksam', 'feni', 'chattogram'],
    cruiseKmh: 92,
  },
  {
    id: 'br-787',
    number: '787',
    name: 'Sonar Bangla Express',
    corridorId: 'dhaka-chattogram',
    colorKey: 'eastern',
    corridorLabel: 'Eastern Corridor',
    direction: 'reverse',
    originName: 'Chattogram',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(17, 0),
    arrivalMin: hm(21, 55),
    offDays: [2], // Off Tuesday
    stopStationIds: ['chattogram', 'feni', 'cumilla', 'akhaura', 'airport', 'dhaka'],
    cruiseKmh: 94,
  },
  {
    id: 'br-788',
    number: '788',
    name: 'Sonar Bangla Express',
    corridorId: 'dhaka-chattogram',
    colorKey: 'eastern',
    corridorLabel: 'Eastern Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Chattogram',
    departureMin: hm(7, 0),
    arrivalMin: hm(11, 55),
    offDays: [3], // Off Wednesday
    stopStationIds: ['dhaka', 'airport', 'akhaura', 'cumilla', 'feni', 'chattogram'],
    cruiseKmh: 94,
  },
  {
    id: 'br-703',
    number: '703',
    name: 'Mahanagar Godhuli',
    corridorId: 'dhaka-chattogram',
    colorKey: 'eastern',
    corridorLabel: 'Eastern Corridor',
    direction: 'reverse',
    originName: 'Chattogram',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(15, 0),
    arrivalMin: hm(20, 45),
    offDays: [],
    stopStationIds: ['chattogram', 'feni', 'laksam', 'cumilla', 'akhaura', 'brahmanbaria', 'bhairab', 'narsingdi', 'airport', 'dhaka'],
    cruiseKmh: 84,
  },
  {
    id: 'br-704',
    number: '704',
    name: 'Mahanagar Provati',
    corridorId: 'dhaka-chattogram',
    colorKey: 'eastern',
    corridorLabel: 'Eastern Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Chattogram',
    departureMin: hm(7, 45),
    arrivalMin: hm(13, 35),
    offDays: [],
    stopStationIds: ['dhaka', 'airport', 'narsingdi', 'bhairab', 'brahmanbaria', 'akhaura', 'cumilla', 'laksam', 'feni', 'chattogram'],
    cruiseKmh: 84,
  },
  {
    id: 'br-741',
    number: '741',
    name: 'Turna Express',
    corridorId: 'dhaka-chattogram',
    colorKey: 'eastern',
    corridorLabel: 'Eastern Corridor',
    direction: 'reverse',
    originName: 'Chattogram',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(23, 30),
    arrivalMin: hm(5, 10),
    offDays: [],
    stopStationIds: ['chattogram', 'feni', 'laksam', 'cumilla', 'akhaura', 'brahmanbaria', 'bhairab', 'airport', 'dhaka'],
    cruiseKmh: 86,
  },
  {
    id: 'br-742',
    number: '742',
    name: 'Turna Express',
    corridorId: 'dhaka-chattogram',
    colorKey: 'eastern',
    corridorLabel: 'Eastern Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Chattogram',
    departureMin: hm(23, 15),
    arrivalMin: hm(5, 15),
    offDays: [],
    stopStationIds: ['dhaka', 'airport', 'bhairab', 'brahmanbaria', 'akhaura', 'cumilla', 'laksam', 'feni', 'chattogram'],
    cruiseKmh: 86,
  },
  {
    id: 'br-729',
    number: '729',
    name: 'Meghna Express',
    corridorId: 'laksam-chandpur',
    colorKey: 'eastern',
    corridorLabel: 'Chandpur Branch',
    direction: 'forward',
    originName: 'Laksam Junction',
    destinationName: 'Chandpur',
    departureMin: hm(19, 30),
    arrivalMin: hm(21, 5),
    offDays: [],
    stopStationIds: ['laksam', 'chandpur'],
    cruiseKmh: 68,
  },
  {
    id: 'br-712',
    number: '712',
    name: 'Upakul Express',
    corridorId: 'laksam-noakhali',
    colorKey: 'eastern',
    corridorLabel: 'Noakhali Branch',
    direction: 'forward',
    originName: 'Laksam Junction',
    destinationName: 'Noakhali (Maijdee)',
    departureMin: hm(18, 45),
    arrivalMin: hm(20, 20),
    offDays: [2],
    stopStationIds: ['laksam', 'noakhali'],
    cruiseKmh: 68,
  },

  // ── Cox's Bazar Corridor (#F472B6 Coral-Magenta) ────────────────────────
  {
    id: 'br-813',
    number: '813',
    name: "Cox's Bazar Express",
    corridorId: 'dhaka-coxsbazar',
    colorKey: 'coxsbazar',
    corridorLabel: "Cox's Bazar Corridor",
    direction: 'reverse',
    originName: "Cox's Bazar",
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(12, 30),
    arrivalMin: hm(21, 0),
    offDays: [2], // Off Tuesday
    stopStationIds: ['coxsbazar', 'ramu', 'chakaria', 'dohazari', 'chattogram', 'feni', 'cumilla', 'akhaura', 'airport', 'dhaka'],
    cruiseKmh: 92,
  },
  {
    id: 'br-814',
    number: '814',
    name: "Cox's Bazar Express",
    corridorId: 'dhaka-coxsbazar',
    colorKey: 'coxsbazar',
    corridorLabel: "Cox's Bazar Corridor",
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: "Cox's Bazar",
    departureMin: hm(23, 0),
    arrivalMin: hm(7, 20),
    offDays: [1], // Off Monday
    stopStationIds: ['dhaka', 'airport', 'akhaura', 'cumilla', 'feni', 'chattogram', 'dohazari', 'chakaria', 'ramu', 'coxsbazar'],
    cruiseKmh: 92,
  },
  {
    id: 'br-815',
    number: '815',
    name: 'Parjotak Express',
    corridorId: 'dhaka-coxsbazar',
    colorKey: 'coxsbazar',
    corridorLabel: "Cox's Bazar Corridor",
    direction: 'reverse',
    originName: "Cox's Bazar",
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(19, 45),
    arrivalMin: hm(4, 20),
    offDays: [3], // Off Wednesday
    stopStationIds: ['coxsbazar', 'ramu', 'chakaria', 'dohazari', 'chattogram', 'feni', 'cumilla', 'akhaura', 'airport', 'dhaka'],
    cruiseKmh: 90,
  },
  {
    id: 'br-816',
    number: '816',
    name: 'Parjotak Express',
    corridorId: 'dhaka-coxsbazar',
    colorKey: 'coxsbazar',
    corridorLabel: "Cox's Bazar Corridor",
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: "Cox's Bazar",
    departureMin: hm(6, 15),
    arrivalMin: hm(14, 40),
    offDays: [3], // Off Wednesday
    stopStationIds: ['dhaka', 'airport', 'akhaura', 'cumilla', 'feni', 'chattogram', 'dohazari', 'chakaria', 'ramu', 'coxsbazar'],
    cruiseKmh: 90,
  },

  // ── Padma Bridge / Southwest Corridor (#A78BFA Violet) ──────────────────
  {
    id: 'br-825',
    number: '825',
    name: 'Jahanabad Express',
    corridorId: 'dhaka-padma-khulna',
    colorKey: 'padma',
    corridorLabel: 'Padma Bridge Corridor',
    direction: 'reverse',
    originName: 'Khulna',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(6, 0),
    arrivalMin: hm(9, 45),
    offDays: [1], // Off Monday
    stopStationIds: ['khulna', 'noapara', 'singia', 'narail', 'kashiani', 'bhanga', 'padmabridge', 'mawa', 'dhaka'],
    cruiseKmh: 96,
  },
  {
    id: 'br-826',
    number: '826',
    name: 'Jahanabad Express',
    corridorId: 'dhaka-padma-khulna',
    colorKey: 'padma',
    corridorLabel: 'Padma Bridge Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Khulna',
    departureMin: hm(20, 0),
    arrivalMin: hm(23, 45),
    offDays: [1], // Off Monday
    stopStationIds: ['dhaka', 'mawa', 'padmabridge', 'bhanga', 'kashiani', 'narail', 'singia', 'noapara', 'khulna'],
    cruiseKmh: 96,
  },
  {
    id: 'br-827',
    number: '827',
    name: 'Ruposhi Bangla Express',
    corridorId: 'dhaka-padma-benapole',
    colorKey: 'padma',
    corridorLabel: 'Padma Bridge Corridor',
    direction: 'reverse',
    originName: 'Benapole',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(15, 25),
    arrivalMin: hm(19, 0),
    offDays: [1], // Off Monday
    stopStationIds: ['benapole', 'jashore', 'narail', 'kashiani', 'bhanga', 'padmabridge', 'mawa', 'dhaka'],
    cruiseKmh: 94,
  },
  {
    id: 'br-828',
    number: '828',
    name: 'Ruposhi Bangla Express',
    corridorId: 'dhaka-padma-benapole',
    colorKey: 'padma',
    corridorLabel: 'Padma Bridge Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Benapole',
    departureMin: hm(10, 45),
    arrivalMin: hm(14, 25),
    offDays: [1], // Off Monday
    stopStationIds: ['dhaka', 'mawa', 'padmabridge', 'bhanga', 'kashiani', 'narail', 'jashore', 'benapole'],
    cruiseKmh: 94,
  },
  {
    id: 'br-725',
    number: '725',
    name: 'Sundarban Express',
    corridorId: 'dhaka-padma-khulna',
    colorKey: 'padma',
    corridorLabel: 'Padma Bridge Corridor',
    direction: 'reverse',
    originName: 'Khulna',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(21, 45),
    arrivalMin: hm(5, 10),
    offDays: [2], // Off Tuesday
    stopStationIds: ['khulna', 'noapara', 'jashore', 'narail', 'kashiani', 'bhanga', 'padmabridge', 'dhaka'],
    cruiseKmh: 82,
  },
  {
    id: 'br-726',
    number: '726',
    name: 'Sundarban Express',
    corridorId: 'dhaka-padma-khulna',
    colorKey: 'padma',
    corridorLabel: 'Padma Bridge Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Khulna',
    departureMin: hm(8, 0),
    arrivalMin: hm(15, 40),
    offDays: [3], // Off Wednesday
    stopStationIds: ['dhaka', 'padmabridge', 'bhanga', 'kashiani', 'narail', 'jashore', 'noapara', 'khulna'],
    cruiseKmh: 82,
  },

  // ── Sylhet Corridor (#2DD4BF Teal) ──────────────────────────────────────
  {
    id: 'br-709',
    number: '709',
    name: 'Parabat Express',
    corridorId: 'dhaka-sylhet',
    colorKey: 'sylhet',
    corridorLabel: 'Sylhet Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Sylhet',
    departureMin: hm(6, 30),
    arrivalMin: hm(13, 0),
    offDays: [2], // Off Tuesday
    stopStationIds: ['dhaka', 'airport', 'bhairab', 'brahmanbaria', 'akhaura', 'shaistaganj', 'srimangal', 'kulaura', 'maijgaon', 'sylhet'],
    cruiseKmh: 82,
  },
  {
    id: 'br-710',
    number: '710',
    name: 'Parabat Express',
    corridorId: 'dhaka-sylhet',
    colorKey: 'sylhet',
    corridorLabel: 'Sylhet Corridor',
    direction: 'reverse',
    originName: 'Sylhet',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(15, 45),
    arrivalMin: hm(22, 40),
    offDays: [2], // Off Tuesday
    stopStationIds: ['sylhet', 'maijgaon', 'kulaura', 'srimangal', 'shaistaganj', 'akhaura', 'brahmanbaria', 'bhairab', 'airport', 'dhaka'],
    cruiseKmh: 82,
  },
  {
    id: 'br-739',
    number: '739',
    name: 'Upaban Express',
    corridorId: 'dhaka-sylhet',
    colorKey: 'sylhet',
    corridorLabel: 'Sylhet Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Sylhet',
    departureMin: hm(22, 0),
    arrivalMin: hm(5, 0),
    offDays: [3], // Off Wednesday
    stopStationIds: ['dhaka', 'airport', 'narsingdi', 'bhairab', 'akhaura', 'shaistaganj', 'srimangal', 'kulaura', 'maijgaon', 'sylhet'],
    cruiseKmh: 80,
  },
  {
    id: 'br-740',
    number: '740',
    name: 'Upaban Express',
    corridorId: 'dhaka-sylhet',
    colorKey: 'sylhet',
    corridorLabel: 'Sylhet Corridor',
    direction: 'reverse',
    originName: 'Sylhet',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(23, 30),
    arrivalMin: hm(5, 40),
    offDays: [1], // Off Monday
    stopStationIds: ['sylhet', 'maijgaon', 'kulaura', 'srimangal', 'shaistaganj', 'akhaura', 'bhairab', 'airport', 'dhaka'],
    cruiseKmh: 80,
  },
  {
    id: 'br-717',
    number: '717',
    name: 'Jayantika Express',
    corridorId: 'dhaka-sylhet',
    colorKey: 'sylhet',
    corridorLabel: 'Sylhet Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Sylhet',
    departureMin: hm(11, 15),
    arrivalMin: hm(19, 0),
    offDays: [2], // Off Tuesday
    stopStationIds: ['dhaka', 'airport', 'bhairab', 'brahmanbaria', 'akhaura', 'shaistaganj', 'srimangal', 'kulaura', 'sylhet'],
    cruiseKmh: 78,
  },
  {
    id: 'br-718',
    number: '718',
    name: 'Jayantika Express',
    corridorId: 'dhaka-sylhet',
    colorKey: 'sylhet',
    corridorLabel: 'Sylhet Corridor',
    direction: 'reverse',
    originName: 'Sylhet',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(12, 0),
    arrivalMin: hm(19, 15),
    offDays: [4], // Off Thursday
    stopStationIds: ['sylhet', 'kulaura', 'srimangal', 'shaistaganj', 'akhaura', 'brahmanbaria', 'bhairab', 'airport', 'dhaka'],
    cruiseKmh: 78,
  },
  {
    id: 'br-719',
    number: '719',
    name: 'Paharika Express',
    corridorId: 'chattogram-sylhet',
    colorKey: 'sylhet',
    corridorLabel: 'Chattogram – Sylhet',
    direction: 'forward',
    originName: 'Chattogram',
    destinationName: 'Sylhet',
    departureMin: hm(7, 50),
    arrivalMin: hm(16, 30),
    offDays: [1], // Off Monday
    stopStationIds: ['chattogram', 'feni', 'laksam', 'cumilla', 'akhaura', 'shaistaganj', 'srimangal', 'kulaura', 'sylhet'],
    cruiseKmh: 76,
  },

  // ── North Bengal / Rajshahi / Jamuna Corridor (#FBBF24 Amber-Gold) ──────
  {
    id: 'br-753',
    number: '753',
    name: 'Silk City Express',
    corridorId: 'dhaka-jamuna-rajshahi',
    colorKey: 'northbengal',
    corridorLabel: 'Rajshahi / Jamuna Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Rajshahi',
    departureMin: hm(14, 30),
    arrivalMin: hm(20, 20),
    offDays: [0], // Off Sunday
    stopStationIds: ['dhaka', 'airport', 'joydebpur', 'tangail', 'jamunabridge', 'ullapara', 'ishwardi', 'natore', 'rajshahi'],
    cruiseKmh: 88,
  },
  {
    id: 'br-754',
    number: '754',
    name: 'Silk City Express',
    corridorId: 'dhaka-jamuna-rajshahi',
    colorKey: 'northbengal',
    corridorLabel: 'Rajshahi / Jamuna Corridor',
    direction: 'reverse',
    originName: 'Rajshahi',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(7, 40),
    arrivalMin: hm(13, 10),
    offDays: [0], // Off Sunday
    stopStationIds: ['rajshahi', 'natore', 'ishwardi', 'ullapara', 'jamunabridge', 'tangail', 'joydebpur', 'airport', 'dhaka'],
    cruiseKmh: 88,
  },
  {
    id: 'br-791',
    number: '791',
    name: 'Banalata Express',
    corridorId: 'dhaka-jamuna-rajshahi',
    colorKey: 'northbengal',
    corridorLabel: 'Rajshahi Non-Stop',
    direction: 'reverse',
    originName: 'Rajshahi',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(7, 0),
    arrivalMin: hm(11, 35),
    offDays: [5], // Off Friday
    stopStationIds: ['rajshahi', 'jamunabridge', 'airport', 'dhaka'],
    cruiseKmh: 96,
  },
  {
    id: 'br-792',
    number: '792',
    name: 'Banalata Express',
    corridorId: 'dhaka-jamuna-rajshahi',
    colorKey: 'northbengal',
    corridorLabel: 'Rajshahi Non-Stop',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Rajshahi',
    departureMin: hm(13, 30),
    arrivalMin: hm(18, 15),
    offDays: [5], // Off Friday
    stopStationIds: ['dhaka', 'airport', 'jamunabridge', 'rajshahi'],
    cruiseKmh: 96,
  },
  {
    id: 'br-771',
    number: '771',
    name: 'Rangpur Express',
    corridorId: 'dhaka-northbengal-rangpur',
    colorKey: 'northbengal',
    corridorLabel: 'North Bengal Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Rangpur',
    departureMin: hm(9, 10),
    arrivalMin: hm(19, 0),
    offDays: [1], // Off Monday
    stopStationIds: ['dhaka', 'joydebpur', 'tangail', 'jamunabridge', 'ullapara', 'bogura', 'santahar', 'parbatipur', 'rangpur'],
    cruiseKmh: 84,
  },
  {
    id: 'br-772',
    number: '772',
    name: 'Rangpur Express',
    corridorId: 'dhaka-northbengal-rangpur',
    colorKey: 'northbengal',
    corridorLabel: 'North Bengal Corridor',
    direction: 'reverse',
    originName: 'Rangpur',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(20, 10),
    arrivalMin: hm(6, 0),
    offDays: [0], // Off Sunday
    stopStationIds: ['rangpur', 'parbatipur', 'santahar', 'bogura', 'ullapara', 'jamunabridge', 'tangail', 'joydebpur', 'dhaka'],
    cruiseKmh: 84,
  },
  {
    id: 'br-705',
    number: '705',
    name: 'Ekota Express',
    corridorId: 'dhaka-northbengal-panchagarh',
    colorKey: 'northbengal',
    corridorLabel: 'Panchagarh Corridor',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Panchagarh',
    departureMin: hm(10, 15),
    arrivalMin: hm(21, 0),
    offDays: [],
    stopStationIds: ['dhaka', 'joydebpur', 'tangail', 'jamunabridge', 'ullapara', 'natore', 'santahar', 'parbatipur', 'dinajpur', 'panchagarh'],
    cruiseKmh: 86,
  },
  {
    id: 'br-706',
    number: '706',
    name: 'Ekota Express',
    corridorId: 'dhaka-northbengal-panchagarh',
    colorKey: 'northbengal',
    corridorLabel: 'Panchagarh Corridor',
    direction: 'reverse',
    originName: 'Panchagarh',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(21, 10),
    arrivalMin: hm(7, 20),
    offDays: [],
    stopStationIds: ['panchagarh', 'dinajpur', 'parbatipur', 'santahar', 'natore', 'ullapara', 'jamunabridge', 'tangail', 'joydebpur', 'dhaka'],
    cruiseKmh: 86,
  },
  {
    id: 'br-743',
    number: '743',
    name: 'Brahmaputra Express',
    corridorId: 'dhaka-mymensingh-dewanganj',
    colorKey: 'northbengal',
    corridorLabel: 'Mymensingh / Dewanganj',
    direction: 'forward',
    originName: 'Dhaka Kamalapur',
    destinationName: 'Dewanganj Bazar',
    departureMin: hm(18, 15),
    arrivalMin: hm(23, 50),
    offDays: [],
    stopStationIds: ['dhaka', 'airport', 'joydebpur', 'sripur', 'gafargaon', 'mymensingh', 'jamalpur', 'dewanganj'],
    cruiseKmh: 76,
  },
  {
    id: 'br-744',
    number: '744',
    name: 'Brahmaputra Express',
    corridorId: 'dhaka-mymensingh-dewanganj',
    colorKey: 'northbengal',
    corridorLabel: 'Mymensingh / Dewanganj',
    direction: 'reverse',
    originName: 'Dewanganj Bazar',
    destinationName: 'Dhaka Kamalapur',
    departureMin: hm(6, 40),
    arrivalMin: hm(12, 15),
    offDays: [],
    stopStationIds: ['dewanganj', 'jamalpur', 'mymensingh', 'gafargaon', 'sripur', 'joydebpur', 'airport', 'dhaka'],
    cruiseKmh: 76,
  },
];

export const RAIL_CORRIDOR_HEX: Record<
  RailCorridorColorKey,
  { dark: string; daylight: string; rgbDark: [number, number, number]; rgbDay: [number, number, number] }
> = {
  eastern: {
    dark: '#34D399',
    daylight: '#059669',
    rgbDark: [52, 211, 153],
    rgbDay: [5, 150, 105],
  },
  coxsbazar: {
    dark: '#F472B6',
    daylight: '#DB2777',
    rgbDark: [244, 114, 182],
    rgbDay: [219, 39, 119],
  },
  padma: {
    dark: '#A78BFA',
    daylight: '#7C3AED',
    rgbDark: [167, 139, 250],
    rgbDay: [124, 58, 237],
  },
  sylhet: {
    dark: '#2DD4BF',
    daylight: '#0D9488',
    rgbDark: [45, 212, 191],
    rgbDay: [13, 148, 136],
  },
  northbengal: {
    dark: '#FBBF24',
    daylight: '#D97706',
    rgbDark: [251, 191, 36],
    rgbDay: [217, 119, 6],
  },
};

export function getRailCorridorRgb(
  colorKey: RailCorridorColorKey,
  mode: VisualMode
): [number, number, number] {
  const entry = RAIL_CORRIDOR_HEX[colorKey];
  return mode === 'daylight' ? entry.rgbDay : entry.rgbDark;
}

export function getRailCorridorHex(
  colorKey: RailCorridorColorKey,
  mode: VisualMode
): string {
  const entry = RAIL_CORRIDOR_HEX[colorKey];
  return mode === 'daylight' ? entry.daylight : entry.dark;
}
