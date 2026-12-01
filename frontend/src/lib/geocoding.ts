import { isInCebu, haversineDistance } from "./cebuGazetteer";

export interface GeocodeResult {
    id: string;
    name: string;
    display_name: string;
    lat: number;
    lng: number;
    type: string;
    city?: string;
    province?: string;
    country?: string;
    isCebu: boolean;
    distance?: number;
}

interface PhotonProperties {
    osm_id: number;
    osm_type: string;
    osm_key: string;
    osm_value: string;
    name: string;
    street?: string;
    city?: string;
    district?: string;
    state?: string;
    country?: string;
    postcode?: string;
}

interface PhotonFeature {
    type: "Feature";
    geometry: {
        type: "Point";
        coordinates: [number, number];
    };
    properties: PhotonProperties;
}

interface PhotonResponse {
    type: "FeatureCollection";
    features: PhotonFeature[];
}

interface LocationIQItem {
    place_id: number | string;
    lat: string;
    lon: string;
    name?: string;
    display_name: string;
    type?: string;
    class?: string;
    address?: {
        city?: string;
        town?: string;
        municipality?: string;
        state?: string;
        province?: string;
        country?: string;
        neighbourhood?: string;
        suburb?: string;
    };
}

const PHOTON_BASE = "https://photon.komoot.io/api/";
const CEBU_CENTER_LAT = 10.3157;
const CEBU_CENTER_LNG = 123.8854;
const CEBU_BBOX = "123.20,9.40,124.10,11.45";

async function searchPhoton(
    query: string,
    options: {
        bbox?: string;
        lat?: number;
        lon?: number;
        limit?: number;
        signal?: AbortSignal;
    }
): Promise<GeocodeResult[]> {
    const params = new URLSearchParams({
        q: query,
        limit: String(options.limit || 6),
    });

    if (options.bbox) params.set("bbox", options.bbox);
    if (options.lat !== undefined && options.lon !== undefined) {
        params.set("lat", String(options.lat));
        params.set("lon", String(options.lon));
        params.set("location_bias_scale", "0.3");
    }

    const response = await fetch(`${PHOTON_BASE}?${params}`, {
        signal: options.signal,
    });

    if (!response.ok) {
        throw new Error(`Photon API error: ${response.status}`);
    }

    const data: PhotonResponse = await response.json();

    return data.features.map((f) => {
        const lng = f.geometry.coordinates[0];
        const lat = f.geometry.coordinates[1];
        const props = f.properties;

        const parts: string[] = [];
        if (props.name) parts.push(props.name);
        if (props.street) parts.push(props.street);
        if (props.district) parts.push(props.district);
        if (props.city) parts.push(props.city);
        if (props.state) parts.push(props.state);

        const result: GeocodeResult = {
            id: `photon-${props.osm_type}${props.osm_id}`,
            name: props.name || props.street || props.city || "Unknown",
            display_name: parts.join(", "),
            lat,
            lng,
            type: props.osm_value || props.osm_key,
            city: props.city || props.district,
            province: props.state,
            country: props.country,
            isCebu: isInCebu(lat, lng),
        };

        if (options.lat !== undefined && options.lon !== undefined) {
            result.distance = haversineDistance(options.lat, options.lon, lat, lng);
        }

        return result;
    });
}

async function searchLocationIQ(
    query: string,
    options: {
        bbox?: string;
        lat?: number;
        lon?: number;
        limit?: number;
        signal?: AbortSignal;
    }
): Promise<GeocodeResult[]> {
    const apiKey = import.meta.env.VITE_LOCATIONIQ_API_KEY;
    if (!apiKey) throw new Error("LocationIQ API key not configured");

    const params = new URLSearchParams({
        key: apiKey,
        q: query,
        format: "json",
        addressdetails: "1",
        limit: String(options.limit || 6),
        countrycodes: "ph",
    });

    if (options.bbox) {
        const [left, bottom, right, top] = options.bbox.split(",");
        params.set("viewbox", `${left},${top},${right},${bottom}`);
        params.set("bounded", "1");
    }

    const response = await fetch(`https://us1.locationiq.com/v1/search?${params}`, {
        signal: options.signal,
    });

    if (!response.ok) {
        throw new Error(`LocationIQ API error: ${response.status}`);
    }

    const data: LocationIQItem[] = await response.json();

    return data.map((item) => {
        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);

        const result: GeocodeResult = {
            id: `locationiq-${item.place_id}`,
            name: item.name || item.display_name.split(",")[0],
            display_name: item.display_name,
            lat,
            lng,
            type: item.type || item.class || "place",
            city: item.address?.city || item.address?.town || item.address?.municipality,
            province: item.address?.state || item.address?.province,
            country: item.address?.country,
            isCebu: isInCebu(lat, lng),
        };

        if (options.lat !== undefined && options.lon !== undefined) {
            result.distance = haversineDistance(options.lat, options.lon, lat, lng);
        }

        return result;
    });
}

export async function geocodeSearch(
    query: string,
    userLat?: number,
    userLng?: number,
    signal?: AbortSignal
): Promise<GeocodeResult[]> {
    if (query.trim().length < 2) return [];

    const coordMatch = query.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
    if (coordMatch) {
        const lat = parseFloat(coordMatch[1]);
        const lng = parseFloat(coordMatch[2]);
        if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
            return [{
                id: `coords-${lat}-${lng}`,
                name: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                display_name: `Coordinates: ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                lat,
                lng,
                type: "coordinates",
                isCebu: isInCebu(lat, lng),
            }];
        }
    }

    const preferLocationIQ = !!import.meta.env.VITE_LOCATIONIQ_API_KEY;
    const searchFn = preferLocationIQ ? searchLocationIQ : searchPhoton;

    const searchLat = userLat ?? CEBU_CENTER_LAT;
    const searchLng = userLng ?? CEBU_CENTER_LNG;
    const userInCebu = userLat !== undefined && userLng !== undefined && isInCebu(userLat, userLng);

    try {
        let results: GeocodeResult[] = [];

        try {
            const cebuResults = await searchFn(query, {
                bbox: CEBU_BBOX,
                lat: searchLat,
                lon: searchLng,
                limit: 6,
                signal,
            });
            results = cebuResults;
        } catch (err: unknown) {
            if (err instanceof Error && err.name === "AbortError") throw err;
            console.warn("Cebu-bounded search failed:", err);
        }

        if (userInCebu && results.length < 3) {
            try {
                const phResults = await searchFn(query, {
                    lat: searchLat,
                    lon: searchLng,
                    limit: 6,
                    signal,
                });
                const existingIds = new Set(results.map(r => r.id));
                for (const r of phResults) {
                    if (!existingIds.has(r.id)) {
                        results.push(r);
                        existingIds.add(r.id);
                    }
                }
            } catch (err: unknown) {
                if (err instanceof Error && err.name === "AbortError") throw err;
                console.warn("Philippines search failed:", err);
            }
        }

        if (!userInCebu || results.length < 2) {
            try {
                const globalResults = await searchFn(query, {
                    lat: searchLat,
                    lon: searchLng,
                    limit: 6,
                    signal,
                });
                const existingIds = new Set(results.map(r => r.id));
                for (const r of globalResults) {
                    if (!existingIds.has(r.id)) {
                        results.push(r);
                        existingIds.add(r.id);
                    }
                }
            } catch (err: unknown) {
                if (err instanceof Error && err.name === "AbortError") throw err;
                console.warn("Global search failed:", err);
            }
        }

        results.sort((a, b) => {
            if (a.isCebu !== b.isCebu) return a.isCebu ? -1 : 1;
            if (a.distance !== undefined && b.distance !== undefined) {
                return a.distance - b.distance;
            }
            return 0;
        });

        return results.slice(0, 10);
    } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") throw err;
        console.error("Geocoding error:", err);
        return [];
    }
}

export async function reverseGeocode(
    lat: number,
    lng: number,
    signal?: AbortSignal
): Promise<string> {
    try {
        const preferLocationIQ = !!import.meta.env.VITE_LOCATIONIQ_API_KEY;

        if (preferLocationIQ) {
            const apiKey = import.meta.env.VITE_LOCATIONIQ_API_KEY;
            const params = new URLSearchParams({
                key: apiKey,
                lat: String(lat),
                lon: String(lng),
                format: "json",
            });
            const response = await fetch(`https://us1.locationiq.com/v1/reverse?${params}`, { signal });
            if (!response.ok) throw new Error(`LocationIQ reverse error: ${response.status}`);
            const data: { address?: Record<string, string | undefined> } = await response.json();
            const addr = data.address;
            return addr?.neighbourhood || addr?.suburb || addr?.city || addr?.town || addr?.municipality || "Unknown";
        } else {
            const params = new URLSearchParams({
                lat: String(lat),
                lon: String(lng),
                format: "json",
                zoom: "16",
                addressdetails: "1",
            });
            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
                signal,
                headers: { "User-Agent": "ShopScoutApp/1.0" },
            });
            if (!response.ok) throw new Error(`Nominatim reverse error: ${response.status}`);
            const data: { address?: Record<string, string | undefined> } = await response.json();
            const addr = data.address;
            return addr?.neighbourhood || addr?.suburb || addr?.city || addr?.town || "Unknown";
        }
    } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") throw err;
        console.error("Reverse geocoding error:", err);
        return "Unknown";
    }
}
