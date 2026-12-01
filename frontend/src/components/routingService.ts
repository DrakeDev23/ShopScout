import type { LatLng } from "./types";

const BASE_URL = (import.meta.env.VITE_ROUTING_BASE_URL || "https://valhalla1.openstreetmap.de").replace(/\/+$/, "");
const API_KEY = import.meta.env.VITE_ROUTING_API_KEY || "";

export type TravelMode = "car" | "motorcycle" | "bike" | "walk";
export type RoutePreference = "fastest" | "shortest";

export const TRAVEL_MODES: TravelMode[] = ["car", "motorcycle", "bike", "walk"];

const COSTING: Record<TravelMode, string> = {
    car: "auto",
    motorcycle: "motorcycle",
    bike: "bicycle",
    walk: "pedestrian",
};

export interface RouteOption {
    distanceMeters: number;
    durationSeconds: number;
    geometry: LatLng[];
    hasFerry: boolean;
}

export interface RouteResult extends RouteOption {
    mode: TravelMode;
    preference: RoutePreference;
    alternatives: RouteOption[];
}

export type RoutingErrorKind = "no_route" | "unavailable" | "aborted";

export class RoutingError extends Error {
    readonly kind: RoutingErrorKind;
    constructor(kind: RoutingErrorKind, message: string) {
        super(message);
        this.name = "RoutingError";
        this.kind = kind;
    }
}

export interface RequestOptions {
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
}

export const REQUEST_TIMEOUT_MS = 8000;
const RETRY_BACKOFF_MS = 600;
const CACHE_LIMIT = 200;

const routeCache = new Map<string, RouteResult>();

export function clearRouteCache() {
    routeCache.clear();
}

const round5 = (n: number) => n.toFixed(5);
const pointKey = ([lat, lng]: LatLng) => `${round5(lat)},${round5(lng)}`;

export function decodePolyline6(encoded: string): LatLng[] {
    const points: LatLng[] = [];
    let index = 0, lat = 0, lng = 0;
    const next = () => {
        let result = 0, shift = 0, byte: number;
        do {
            byte = encoded.charCodeAt(index++) - 63;
            result |= (byte & 0x1f) << shift;
            shift += 5;
        } while (byte >= 0x20);
        return result & 1 ? ~(result >> 1) : result >> 1;
    };
    while (index < encoded.length) {
        lat += next();
        lng += next();
        points.push([lat / 1e6, lng / 1e6]);
    }
    return points;
}

export function haversineMeters(a: LatLng, b: LatLng): number {
    const R = 6371000;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(b[0] - a[0]);
    const dLng = toRad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}

interface ValhallaTrip {
    legs: { shape: string }[];
    summary: { length: number; time: number; has_ferry?: boolean };
}

interface ValhallaRouteResponse {
    trip?: ValhallaTrip;
    alternates?: { trip: ValhallaTrip }[];
    error?: string;
    error_code?: number;
}

function sleep(ms: number, signal?: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
        const t = setTimeout(resolve, ms);
        signal?.addEventListener("abort", () => {
            clearTimeout(t);
            reject(new RoutingError("aborted", "Request cancelled"));
        }, { once: true });
    });
}

async function valhallaGet<T>(endpoint: string, body: object, { signal, fetchImpl = fetch }: RequestOptions): Promise<T> {
    const params = new URLSearchParams({ json: JSON.stringify(body) });
    if (API_KEY) params.set("api_key", API_KEY);
    const url = `${BASE_URL}/${endpoint}?${params}`;

    let lastError: RoutingError = new RoutingError("unavailable", "Routing service unavailable");
    for (let attempt = 0; attempt < 2; attempt++) {
        if (attempt > 0) await sleep(RETRY_BACKOFF_MS * attempt, signal);
        if (signal?.aborted) throw new RoutingError("aborted", "Request cancelled");

        const controller = new AbortController();
        const onAbort = () => controller.abort();
        signal?.addEventListener("abort", onAbort, { once: true });
        let timedOut = false;
        const timer = setTimeout(() => { timedOut = true; controller.abort(); }, REQUEST_TIMEOUT_MS);

        try {
            const res = await fetchImpl(url, { signal: controller.signal });
            if (res.ok) return (await res.json()) as T;
            if (res.status === 429 || res.status >= 500) {
                lastError = new RoutingError("unavailable", `Routing service error (${res.status})`);
                continue;
            }
            const data = (await res.json().catch(() => ({}))) as ValhallaRouteResponse;
            throw new RoutingError("no_route", data.error || `No route found (${res.status})`);
        } catch (err) {
            if (err instanceof RoutingError) throw err;
            if (signal?.aborted) throw new RoutingError("aborted", "Request cancelled");
            lastError = new RoutingError("unavailable", timedOut ? "Routing request timed out" : "Couldn't reach the routing service");
        } finally {
            clearTimeout(timer);
            signal?.removeEventListener("abort", onAbort);
        }
    }
    throw lastError;
}

function toOption(trip: ValhallaTrip): RouteOption {
    return {
        distanceMeters: trip.summary.length * 1000,
        durationSeconds: trip.summary.time,
        geometry: trip.legs.flatMap((leg) => decodePolyline6(leg.shape)),
        hasFerry: !!trip.summary.has_ferry,
    };
}

export function rankRoutes(options: RouteOption[], preference: RoutePreference): RouteOption[] {
    const land = options.filter((o) => !o.hasFerry);
    const pool = land.length ? land : options;
    const metric = preference === "fastest" ? "durationSeconds" : "distanceMeters";
    return [...pool].sort((a, b) => a[metric] - b[metric]);
}

export async function getRoute(
    origin: LatLng,
    destination: LatLng,
    mode: TravelMode,
    preference: RoutePreference = "fastest",
    options: RequestOptions = {},
): Promise<RouteResult> {
    const key = `${mode}|${preference}|${pointKey(origin)}|${pointKey(destination)}`;
    const cached = routeCache.get(key);
    if (cached) return cached;

    const costing = COSTING[mode];
    const data = await valhallaGet<ValhallaRouteResponse>("route", {
        locations: [
            { lat: origin[0], lon: origin[1] },
            { lat: destination[0], lon: destination[1] },
        ],
        costing,
        costing_options: {
            [costing]: { use_ferry: 0, ...(preference === "shortest" ? { shortest: true } : {}) },
        },
        alternates: 2,
        directions_type: "none",
        units: "kilometers",
    }, options);

    if (!data.trip) throw new RoutingError("no_route", data.error || "No route found");

    const ranked = rankRoutes(
        [data.trip, ...(data.alternates ?? []).map((a) => a.trip)].map(toOption),
        preference,
    );
    const [best, ...alternatives] = ranked;
    const result: RouteResult = { ...best, mode, preference, alternatives };

    if (routeCache.size >= CACHE_LIMIT) routeCache.delete(routeCache.keys().next().value!);
    routeCache.set(key, result);
    return result;
}

interface ValhallaLocateResponse {
    edges?: { correlated_lat: number; correlated_lon: number }[] | null;
}

export async function snapToRoad(point: LatLng, mode: TravelMode, options: RequestOptions = {}): Promise<LatLng> {
    const data = await valhallaGet<ValhallaLocateResponse[]>("locate", {
        locations: [{ lat: point[0], lon: point[1] }],
        costing: COSTING[mode],
    }, options);
    const edge = data?.[0]?.edges?.[0];
    return edge ? [edge.correlated_lat, edge.correlated_lon] : point;
}

const STRAIGHT_LINE_SPEED_KMH: Record<TravelMode, number> = { car: 25, motorcycle: 30, bike: 14, walk: 4.8 };

export function straightLineEstimate(origin: LatLng, destination: LatLng, mode: TravelMode) {
    const distanceMeters = haversineMeters(origin, destination);
    return { distanceMeters, durationSeconds: distanceMeters / ((STRAIGHT_LINE_SPEED_KMH[mode] * 1000) / 3600) };
}

export function formatDistance(meters: number): string {
    if (meters < 1000) return `${Math.round(meters)} m`;
    return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} km`;
}

export function formatDuration(seconds: number): string {
    const totalMin = Math.max(1, Math.round(seconds / 60));
    if (totalMin < 60) return `${totalMin} min`;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return m ? `${h} hr ${m} min` : `${h} hr`;
}
