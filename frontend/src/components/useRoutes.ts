import { useCallback, useEffect, useState } from "react";
import type { LatLng } from "./types";
import {
    TRAVEL_MODES,
    getRoute,
    haversineMeters,
    snapToRoad,
    type RouteResult,
    type RoutePreference,
    type RoutingError,
    type TravelMode,
} from "./routingService";

const ORIGIN_DEBOUNCE_MS = 800;
const ORIGIN_MIN_MOVE_M = 20;
const SNAP_ACCURACY_M = 100;

export type ModeRouteState =
    | { status: "loading" }
    | { status: "ready"; route: RouteResult }
    | { status: "error"; error: RoutingError };

export type RoutesState = Record<TravelMode, ModeRouteState>;

const ALL_LOADING = Object.fromEntries(TRAVEL_MODES.map((m) => [m, { status: "loading" }])) as RoutesState;

function useStableOrigin(origin: LatLng | null): LatLng | null {
    const [stable, setStable] = useState<LatLng | null>(origin);
    const lat = origin?.[0];
    const lng = origin?.[1];

    useEffect(() => {
        const timer = setTimeout(() => {
            setStable((prev) => {
                if (lat === undefined || lng === undefined) return null;
                const next: LatLng = [lat, lng];
                if (prev && haversineMeters(prev, next) < ORIGIN_MIN_MOVE_M) return prev;
                return next;
            });
        }, ORIGIN_DEBOUNCE_MS);
        return () => clearTimeout(timer);
    }, [lat, lng]);

    return stable ?? origin;
}

export function useRoutes(
    origin: LatLng | null,
    originAccuracy: number | null,
    destination: LatLng | null,
    preference: RoutePreference,
) {
    const stableOrigin = useStableOrigin(origin);
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState<{ key: string; routes: RoutesState } | null>(null);

    const needsSnap = originAccuracy !== null && originAccuracy > SNAP_ACCURACY_M;
    const key = stableOrigin && destination
        ? [stableOrigin.join(","), destination.join(","), preference, needsSnap, attempt].join("|")
        : null;

    useEffect(() => {
        if (!key || !stableOrigin || !destination) return;
        const controller = new AbortController();
        const { signal } = controller;

        const update = (mode: TravelMode, value: ModeRouteState) =>
            setState((prev) => {
                const base = prev?.key === key ? prev.routes : ALL_LOADING;
                return { key, routes: { ...base, [mode]: value } };
            });

        (async () => {
            const from = needsSnap
                ? await snapToRoad(stableOrigin, "walk", { signal }).catch(() => stableOrigin)
                : stableOrigin;
            await Promise.all(
                TRAVEL_MODES.map((mode) =>
                    getRoute(from, destination, mode, preference, { signal }).then(
                        (route) => update(mode, { status: "ready", route }),
                        (error: RoutingError) => {
                            if (!signal.aborted) update(mode, { status: "error", error });
                        },
                    ),
                ),
            );
        })();

        return () => controller.abort();
    }, [key]);

    const retry = useCallback(() => setAttempt((n) => n + 1), []);

    const routes: RoutesState | null = !key ? null : state?.key === key ? state.routes : ALL_LOADING;
    return { routes, retry, routeKey: key };
}
