import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    REQUEST_TIMEOUT_MS,
    RoutingError,
    clearRouteCache,
    decodePolyline6,
    getRoute,
    haversineMeters,
    rankRoutes,
    snapToRoad,
    type RouteOption,
} from "./routingService";
import type { LatLng } from "./types";
import { autoFastest, autoShortest, pedestrianFastest } from "./__fixtures__/valhallaLapuLapu";

const LAPU_LAPU: LatLng = [10.3103, 123.9497];
const ROBINSONS_GALLERIA: LatLng = [10.30405, 123.91122];
const MANDAUE_MACTAN_BRIDGE: LatLng = [10.31996, 123.95558];

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function mockFetch(...responses: (Response | Error)[]) {
    const fn = vi.fn<typeof fetch>();
    for (const r of responses) {
        if (r instanceof Error) fn.mockRejectedValueOnce(r);
        else fn.mockResolvedValueOnce(r);
    }
    return fn;
}

function requestBody(fn: ReturnType<typeof mockFetch>, call = 0) {
    const url = new URL(String(fn.mock.calls[call][0]));
    return JSON.parse(url.searchParams.get("json")!);
}

function pathLength(points: LatLng[]) {
    let total = 0;
    for (let i = 1; i < points.length; i++) total += haversineMeters(points[i - 1], points[i]);
    return total;
}

function distanceToPath(p: LatLng, path: LatLng[]) {
    const k = Math.cos((p[0] * Math.PI) / 180) * 111320;
    const toXY = ([lat, lng]: LatLng) => [lng * k, lat * 110540];
    const [px, py] = toXY(p);
    let best = Infinity;
    for (let i = 1; i < path.length; i++) {
        const [ax, ay] = toXY(path[i - 1]);
        const [bx, by] = toXY(path[i]);
        const dx = bx - ax, dy = by - ay;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
        best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
    }
    return best;
}

function option(distanceMeters: number, durationSeconds: number, hasFerry = false): RouteOption {
    return { distanceMeters, durationSeconds, hasFerry, geometry: [[0, 0], [0, 1]] };
}

beforeEach(() => clearRouteCache());
afterEach(() => vi.useRealTimers());

describe("decodePolyline6", () => {
    it("decodes Valhalla's precision-6 encoding", () => {
        expect(decodePolyline6("_izlhA~rlgdF_{geC~ywl@_kwzCn`{nI")).toEqual([
            [38.5, -120.2],
            [40.7, -120.95],
            [43.252, -126.453],
        ]);
    });
});

describe("rankRoutes", () => {
    it("orders by duration for fastest and by distance for shortest", () => {
        const a = option(9000, 1200);
        const b = option(8000, 1500);
        expect(rankRoutes([b, a], "fastest")[0]).toBe(a);
        expect(rankRoutes([a, b], "shortest")[0]).toBe(b);
    });

    it("prefers a land route over a shorter ferry route", () => {
        const ferry = option(5000, 900, true);
        const land = option(9000, 1400);
        expect(rankRoutes([ferry, land], "shortest")).toEqual([land]);
    });

    it("falls back to ferry routes only when no land route exists", () => {
        const ferry = option(5000, 900, true);
        expect(rankRoutes([ferry], "fastest")).toEqual([ferry]);
    });
});

describe("getRoute (mocked API)", () => {
    it("requests the mode's own profile, no ferries, alternatives, and parses the response", async () => {
        const fetchImpl = mockFetch(jsonResponse(autoFastest));
        const route = await getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, "car", "fastest", { fetchImpl });

        const body = requestBody(fetchImpl);
        expect(body.costing).toBe("auto");
        expect(body.costing_options.auto).toEqual({ use_ferry: 0 });
        expect(body.alternates).toBeGreaterThan(0);
        expect(body.locations).toEqual([
            { lat: LAPU_LAPU[0], lon: LAPU_LAPU[1] },
            { lat: ROBINSONS_GALLERIA[0], lon: ROBINSONS_GALLERIA[1] },
        ]);

        expect(route.distanceMeters).toBeCloseTo(8890, 0);
        expect(route.durationSeconds).toBeCloseTo(1384.924, 1);
        expect(route.hasFerry).toBe(false);
        expect(route.geometry.length).toBeGreaterThan(100);
    });

    it.each([
        ["walk", "pedestrian"],
        ["bike", "bicycle"],
        ["motorcycle", "motorcycle"],
    ] as const)("uses the %s profile (%s) instead of scaling the car route", async (mode, costing) => {
        const fetchImpl = mockFetch(jsonResponse(pedestrianFastest));
        await getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, mode, "fastest", { fetchImpl });
        expect(requestBody(fetchImpl).costing).toBe(costing);
    });

    it("asks for the shortest route and returns the lowest-distance option first", async () => {
        const fetchImpl = mockFetch(jsonResponse(autoShortest));
        const route = await getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, "car", "shortest", { fetchImpl });

        expect(requestBody(fetchImpl).costing_options.auto.shortest).toBe(true);
        expect(route.distanceMeters).toBeCloseTo(8582, 0);
        expect(route.alternatives.map((a) => Math.round(a.distanceMeters))).toEqual([9493]);
        expect([route, ...route.alternatives].every((r) => !r.hasFerry)).toBe(true);
    });

    it("caches by origin, destination and mode, rounding coordinates to 5 decimals", async () => {
        const fetchImpl = mockFetch(jsonResponse(autoFastest), jsonResponse(pedestrianFastest));
        await getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, "car", "fastest", { fetchImpl });
        await getRoute([10.310300004, 123.949699996], ROBINSONS_GALLERIA, "car", "fastest", { fetchImpl });
        expect(fetchImpl).toHaveBeenCalledTimes(1);

        await getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, "walk", "fastest", { fetchImpl });
        expect(fetchImpl).toHaveBeenCalledTimes(2);
    });

    it("retries once after a network error", async () => {
        const fetchImpl = mockFetch(new TypeError("Failed to fetch"), jsonResponse(autoFastest));
        const route = await getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, "car", "fastest", { fetchImpl });
        expect(fetchImpl).toHaveBeenCalledTimes(2);
        expect(route.distanceMeters).toBeGreaterThan(0);
    });

    it("reports 'unavailable' after the retry also fails", async () => {
        const fetchImpl = mockFetch(jsonResponse({}, 503), jsonResponse({}, 503));
        await expect(getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, "car", "fastest", { fetchImpl }))
            .rejects.toMatchObject({ kind: "unavailable" });
        expect(fetchImpl).toHaveBeenCalledTimes(2);
    });

    it("does not retry when the server says there is no route", async () => {
        const fetchImpl = mockFetch(jsonResponse({ error: "No path could be found for input", error_code: 442 }, 400));
        await expect(getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, "walk", "fastest", { fetchImpl }))
            .rejects.toMatchObject({ kind: "no_route" });
        expect(fetchImpl).toHaveBeenCalledTimes(1);
    });

    it("times out each attempt after 8 seconds", async () => {
        vi.useFakeTimers();
        const fetchImpl = vi.fn<typeof fetch>((_url, init) => new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        }));
        const result = getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, "car", "fastest", { fetchImpl })
            .catch((e: RoutingError) => e);

        await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS * 2 + 1000);
        const error = await result;
        expect(error).toBeInstanceOf(RoutingError);
        expect(error).toMatchObject({ kind: "unavailable", message: "Routing request timed out" });
        expect(fetchImpl).toHaveBeenCalledTimes(2);
    });

    it("stops when the caller aborts", async () => {
        const controller = new AbortController();
        controller.abort();
        const fetchImpl = mockFetch(jsonResponse(autoFastest));
        await expect(getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, "car", "fastest", { fetchImpl, signal: controller.signal }))
            .rejects.toMatchObject({ kind: "aborted" });
        expect(fetchImpl).not.toHaveBeenCalled();
    });
});

describe("Lapu-Lapu to Cebu City", () => {
    it.each([
        ["car", autoFastest],
        ["walk", pedestrianFastest],
    ] as const)("%s route is longer than the straight line and follows roads over the bridge", async (mode, fixture) => {
        const fetchImpl = mockFetch(jsonResponse(fixture));
        const route = await getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, mode, "fastest", { fetchImpl });
        const straightLine = haversineMeters(LAPU_LAPU, ROBINSONS_GALLERIA);

        expect(route.distanceMeters).toBeGreaterThan(straightLine * 1.5);

        expect(route.geometry.length).toBeGreaterThan(100);
        expect(Math.abs(pathLength(route.geometry) - route.distanceMeters) / route.distanceMeters).toBeLessThan(0.02);
        const longestSegment = Math.max(...route.geometry.slice(1).map((p, i) => haversineMeters(route.geometry[i], p)));
        expect(longestSegment).toBeLessThan(1000);

        expect(distanceToPath(MANDAUE_MACTAN_BRIDGE, route.geometry)).toBeLessThan(50);
        expect(route.hasFerry).toBe(false);
    });
});

describe("snapToRoad", () => {
    it("returns the nearest road point", async () => {
        const fetchImpl = mockFetch(jsonResponse([{ edges: [{ correlated_lat: 10.310955, correlated_lon: 123.951896 }] }]));
        expect(await snapToRoad([10.311, 123.952], "walk", { fetchImpl })).toEqual([10.310955, 123.951896]);
        expect(String(fetchImpl.mock.calls[0][0])).toContain("/locate?");
    });

    it("keeps the original point when no road is nearby", async () => {
        const fetchImpl = mockFetch(jsonResponse([{ edges: null }]));
        expect(await snapToRoad([10.311, 123.952], "walk", { fetchImpl })).toEqual([10.311, 123.952]);
    });
});

describe.runIf(import.meta.env.LIVE_ROUTING)("live routing server", () => {
    it("returns different, realistic routes per mode from Lapu-Lapu to Cebu City", async () => {
        const straightLine = haversineMeters(LAPU_LAPU, ROBINSONS_GALLERIA);
        const [car, bike, walk] = await Promise.all(
            (["car", "bike", "walk"] as const).map((m) => getRoute(LAPU_LAPU, ROBINSONS_GALLERIA, m)),
        );
        for (const r of [car, bike, walk]) {
            expect(r.distanceMeters).toBeGreaterThan(straightLine);
            expect(r.hasFerry).toBe(false);
            expect(distanceToPath(MANDAUE_MACTAN_BRIDGE, r.geometry)).toBeLessThan(2000);
        }
        expect(car.durationSeconds).toBeLessThan(bike.durationSeconds);
        expect(bike.durationSeconds).toBeLessThan(walk.durationSeconds);
    }, 30000);
});
