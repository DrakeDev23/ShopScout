export interface GazetteerPlace {
    name: string;
    type: "mall" | "landmark" | "school" | "hospital" | "barangay" | "municipality" | "street" | "terminal";
    lat: number;
    lng: number;
    city: string;
    aliases?: string[];
}

export const CEBU_GAZETTEER: GazetteerPlace[] = [
    { name: "SM City Cebu", type: "mall", lat: 10.31179, lng: 123.91867, city: "Cebu City", aliases: ["sm cebu", "sm city"] },
    { name: "SM Seaside City Cebu", type: "mall", lat: 10.28127, lng: 123.87958, city: "Cebu City", aliases: ["sm seaside", "seaside city"] },
    { name: "Ayala Center Cebu", type: "mall", lat: 10.31810, lng: 123.90516, city: "Cebu City", aliases: ["ayala cebu", "ayala center"] },
    { name: "Robinsons Galleria Cebu", type: "mall", lat: 10.30405, lng: 123.91122, city: "Cebu City", aliases: ["robinsons cebu", "galleria"] },
    { name: "Robinsons Cybergate Cebu", type: "mall", lat: 10.31003, lng: 123.89200, city: "Cebu City", aliases: ["cybergate", "robinsons fuente"] },
    { name: "IT Park", type: "landmark", lat: 10.33080, lng: 123.90683, city: "Cebu City", aliases: ["cebu it park", "it.park", "asiatown"] },
    { name: "Parkmall", type: "mall", lat: 10.32509, lng: 123.93424, city: "Mandaue City", aliases: ["park mall mandaue"] },
    { name: "J Centre Mall", type: "mall", lat: 10.33597, lng: 123.93441, city: "Mandaue City", aliases: ["jcentre", "j center"] },
    { name: "Gaisano Country Mall", type: "mall", lat: 10.33965, lng: 123.91054, city: "Cebu City", aliases: ["gaisano country"] },
    { name: "Colon Street", type: "street", lat: 10.29640, lng: 123.89845, city: "Cebu City", aliases: ["colon"] },
    { name: "Carbon Market", type: "landmark", lat: 10.29204, lng: 123.89781, city: "Cebu City", aliases: ["carbon"] },
    { name: "Fuente Osmeña", type: "landmark", lat: 10.30985, lng: 123.89315, city: "Cebu City", aliases: ["fuente", "osmena circle"] },
    { name: "Magellan's Cross", type: "landmark", lat: 10.29357, lng: 123.90196, city: "Cebu City", aliases: ["magellans cross"] },
    { name: "Basilica del Santo Niño", type: "landmark", lat: 10.29434, lng: 123.90210, city: "Cebu City", aliases: ["santo nino", "basilica"] },
    { name: "Fort San Pedro", type: "landmark", lat: 10.29273, lng: 123.90589, city: "Cebu City", aliases: ["fort san pedro"] },
    { name: "Mactan-Cebu International Airport", type: "terminal", lat: 10.31034, lng: 123.97931, city: "Lapu-Lapu City", aliases: ["mcia", "cebu airport", "mactan airport"] },
    { name: "Cebu South Bus Terminal", type: "terminal", lat: 10.29789, lng: 123.89347, city: "Cebu City", aliases: ["south bus terminal", "sbt"] },
    { name: "Cebu North Bus Terminal", type: "terminal", lat: 10.31096, lng: 123.92082, city: "Cebu City", aliases: ["north bus terminal", "nbt"] },
    { name: "Tops Lookout", type: "landmark", lat: 10.37061, lng: 123.87088, city: "Cebu City", aliases: ["tops", "busay"] },
    { name: "Temple of Leah", type: "landmark", lat: 10.36888, lng: 123.87332, city: "Cebu City", aliases: ["temple leah", "busay temple"] },
    { name: "University of San Carlos", type: "school", lat: 10.29942, lng: 123.89884, city: "Cebu City", aliases: ["usc", "san carlos"] },
    { name: "University of the Philippines Cebu", type: "school", lat: 10.32253, lng: 123.89889, city: "Cebu City", aliases: ["up cebu", "upc"] },
    { name: "University of San Jose-Recoletos", type: "school", lat: 10.29403, lng: 123.89749, city: "Cebu City", aliases: ["usjr", "san jose recoletos"] },
    { name: "University of Cebu", type: "school", lat: 10.29682, lng: 123.89691, city: "Cebu City", aliases: ["uc", "u cebu"] },
    { name: "Cebu Doctors' University", type: "school", lat: 10.31999, lng: 123.93315, city: "Mandaue City", aliases: ["cebu doctors", "cdu"] },
    { name: "Southwestern University", type: "school", lat: 10.30407, lng: 123.88889, city: "Cebu City", aliases: ["swu", "southwestern"] },
    { name: "Cebu Doctors' University Hospital", type: "hospital", lat: 10.31446, lng: 123.89193, city: "Cebu City", aliases: ["cebu doctors hospital", "cduh"] },
    { name: "Chong Hua Hospital", type: "hospital", lat: 10.31005, lng: 123.89111, city: "Cebu City", aliases: ["chong hua"] },
    { name: "Vicente Sotto Memorial Medical Center", type: "hospital", lat: 10.30782, lng: 123.89163, city: "Cebu City", aliases: ["vsmmc", "sotto hospital"] },
    { name: "Cebu Velez General Hospital", type: "hospital", lat: 10.30751, lng: 123.89689, city: "Cebu City", aliases: ["velez hospital", "velez"] },
    { name: "Talamban", type: "barangay", lat: 10.36936, lng: 123.91693, city: "Cebu City" },
    { name: "Banilad", type: "barangay", lat: 10.34654, lng: 123.91279, city: "Cebu City" },
    { name: "Lahug", type: "barangay", lat: 10.33093, lng: 123.89813, city: "Cebu City" },
    { name: "Mabolo", type: "barangay", lat: 10.31430, lng: 123.91470, city: "Cebu City" },
    { name: "Mambaling", type: "barangay", lat: 10.29112, lng: 123.87726, city: "Cebu City" },
    { name: "Labangon", type: "barangay", lat: 10.29954, lng: 123.87889, city: "Cebu City" },
    { name: "Guadalupe", type: "barangay", lat: 10.32288, lng: 123.88394, city: "Cebu City" },
    { name: "Punta Princesa", type: "barangay", lat: 10.29493, lng: 123.87017, city: "Cebu City" },
    { name: "Tisa", type: "barangay", lat: 10.30206, lng: 123.86896, city: "Cebu City" },
    { name: "Busay", type: "barangay", lat: 10.36206, lng: 123.88319, city: "Cebu City" },
    { name: "Apas", type: "barangay", lat: 10.33780, lng: 123.90473, city: "Cebu City" },
    { name: "Kasambagan", type: "barangay", lat: 10.32509, lng: 123.91133, city: "Cebu City" },
    { name: "Zapatera", type: "barangay", lat: 10.30471, lng: 123.90165, city: "Cebu City" },
    { name: "Pardo", type: "barangay", lat: 10.27938, lng: 123.85512, city: "Cebu City" },
    { name: "Basak San Nicolas", type: "barangay", lat: 10.28647, lng: 123.87077, city: "Cebu City" },
    { name: "Mandaue City", type: "municipality", lat: 10.32742, lng: 123.94332, city: "Mandaue City" },
    { name: "Lapu-Lapu City", type: "municipality", lat: 10.31646, lng: 123.96523, city: "Lapu-Lapu City", aliases: ["mactan"] },
    { name: "Talisay City", type: "municipality", lat: 10.24302, lng: 123.84882, city: "Talisay City" },
    { name: "Consolacion", type: "municipality", lat: 10.37578, lng: 123.95699, city: "Consolacion" },
    { name: "Liloan", type: "municipality", lat: 10.39985, lng: 123.99876, city: "Liloan" },
    { name: "Minglanilla", type: "municipality", lat: 10.24603, lng: 123.79606, city: "Minglanilla" },
    { name: "Naga City", type: "municipality", lat: 10.20847, lng: 123.75910, city: "Naga" },
    { name: "Carcar City", type: "municipality", lat: 10.10556, lng: 123.64067, city: "Carcar" },
    { name: "Danao City", type: "municipality", lat: 10.51956, lng: 124.02713, city: "Danao" },
    { name: "Toledo City", type: "municipality", lat: 10.37494, lng: 123.63441, city: "Toledo" },
    { name: "Moalboal", type: "municipality", lat: 9.93722, lng: 123.39219, city: "Moalboal" },
    { name: "Oslob", type: "municipality", lat: 9.52096, lng: 123.43393, city: "Oslob", aliases: ["whale sharks"] },
    { name: "Bantayan Island", type: "municipality", lat: 11.16669, lng: 123.71888, city: "Bantayan" },
    { name: "Malapascua Island", type: "landmark", lat: 11.33707, lng: 124.11583, city: "Daanbantayan" },
];

export function isInCebu(lat: number, lng: number): boolean {
    return lat >= 9.40 && lat <= 11.45 && lng >= 123.20 && lng <= 124.10;
}

export function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371000;
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lng2 - lng1) * Math.PI) / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
}

export function formatDistance(meters: number): string {
    if (meters < 1000) return `${Math.round(meters)} m`;
    return `${(meters / 1000).toFixed(1)} km`;
}

export function fuzzyMatch(query: string, place: GazetteerPlace): number {
    const q = query.toLowerCase().trim();
    const name = place.name.toLowerCase();
    
    if (name === q) return 100;
    if (name.startsWith(q)) return 90;
    if (name.includes(q)) return 70;
    
    if (place.aliases) {
        for (const alias of place.aliases) {
            const a = alias.toLowerCase();
            if (a === q) return 95;
            if (a.startsWith(q)) return 85;
            if (a.includes(q)) return 65;
        }
    }
    
    const words = name.split(/\s+/);
    for (const word of words) {
        if (word.startsWith(q)) return 60;
    }
    
    return 0;
}

export function searchGazetteer(
    query: string,
    userLat?: number,
    userLng?: number
): GazetteerPlace[] {
    if (query.length < 2) return [];
    
    const matches = CEBU_GAZETTEER
        .map(place => ({
            place,
            score: fuzzyMatch(query, place),
            distance: userLat !== undefined && userLng !== undefined
                ? haversineDistance(userLat, userLng, place.lat, place.lng)
                : Infinity
        }))
        .filter(m => m.score > 0)
        .sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return a.distance - b.distance;
        });
    
    return matches.slice(0, 6).map(m => m.place);
}
