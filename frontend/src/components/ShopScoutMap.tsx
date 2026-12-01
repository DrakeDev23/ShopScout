import "maplibre-gl/dist/maplibre-gl.css";
import MapGL, { Marker, Popup, Source, Layer, type MapRef } from "react-map-gl/maplibre";
import { useState, useEffect, useRef, useMemo } from "react";
import { Search, X, Footprints, LogOut, ChevronRight, MapPin } from "lucide-react";

import type { LatLng } from "./types";
import { SHOPS, CEBU_CENTER } from "./data";
import { MapMarkers } from "./MapMarkers";
import { FitBounds, LocateControl, FlyToLocation, MapThemeControl, MapViewControl } from "./MapHelpers";
import { circlePolygon } from "./mapGeometry";
import { useMapStyle } from "./mapStyle";
import { useDeviceLocation } from "./useDeviceLocation";
import { LocationSearchModal } from "./LocationSearchModal";
import { AuthPanel } from "./login";
import { ShopCard } from "./ShopCard";
import { formatDistance, formatDuration, type RouteOption, type RoutePreference, type TravelMode } from "./routingService";
import { useRoutes } from "./useRoutes";
import { useAuth } from "../context/AuthContext";
import { reverseGeocode } from "../lib/geocoding";

const MAP_PITCH_3D = 50;
const MAP_BEARING_3D = -17;

interface ShopScoutMapProps {
    onSelectView?: (view: "customer" | "owner") => void;
}

export default function ShopScoutMap({ onSelectView }: ShopScoutMapProps = {}) {
    const { user, isGuest, logout, setView } = useAuth();
    const isAuthenticated = !!user || isGuest;
    const [query, setQuery] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const [panelOpen, setPanelOpen] = useState(false);
    const [selected, setSelected] = useState<number | null>(null);
    const [saved, setSaved] = useState<Set<number>>(new Set());
    const [toast, setToast] = useState("");
    const [userPos, setUserPos] = useState<LatLng | null>(() => {
        try {
            const saved = localStorage.getItem("shopscout_user_pos");
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length === 2) return parsed as LatLng;
            }
        } catch {
            return null;
        }
        return null;
    });
    const [locationName, setLocationName] = useState(() => {
        return localStorage.getItem("shopscout_location_name") || "";
    });
    const [accuracy, setAccuracy] = useState<number | null>(null);
    const [flyTarget, setFlyTarget] = useState<LatLng | null>(null);
    const [locationModalOpen, setLocationModalOpen] = useState(false);
    const [travelMode, setTravelMode] = useState<TravelMode>("car");
    const [pinnedShopId, setPinnedShopId] = useState<number | null>(() => {
        try {
            const saved = localStorage.getItem("shopscout_pinned_shop_id");
            return saved ? Number(saved) : null;
        } catch {
            return null;
        }
    });
    const [routePreference, setRoutePreference] = useState<RoutePreference>("fastest");
    const [routeChoice, setRouteChoice] = useState<{ key: string; index: number } | null>(null);
    const [straightLineKey, setStraightLineKey] = useState<string | null>(null);
    const [pendingShopId, setPendingShopId] = useState<number | null>(null);
    const [fitKey, setFitKey] = useState(0);
    const [mapDark, setMapDark] = useState(() => {
        try {
            return localStorage.getItem("shopscout_map_theme") === "dark";
        } catch {
            return false;
        }
    });
    const [map3D, setMap3D] = useState(() => {
        try {
            return localStorage.getItem("shopscout_map_3d") !== "off";
        } catch {
            return true;
        }
    });
    const [userPopupOpen, setUserPopupOpen] = useState(false);
    const [hoveringAltRoute, setHoveringAltRoute] = useState(false);
    const mapRef = useRef<MapRef>(null);
    const mapStyle = useMapStyle(mapDark ? "dark" : "light", map3D);
    const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    function toggleMap3D() {
        const next = !map3D;
        setMap3D(next);
        try {
            localStorage.setItem("shopscout_map_3d", next ? "on" : "off");
        } catch {
            void 0;
        }
        mapRef.current?.easeTo({
            pitch: next ? MAP_PITCH_3D : 0,
            bearing: next ? MAP_BEARING_3D : 0,
            duration: 800,
        });
    }

    function toggleMapTheme() {
        setMapDark((prev) => {
            const next = !prev;
            try {
                localStorage.setItem("shopscout_map_theme", next ? "dark" : "light");
            } catch {
                void 0;
            }
            return next;
        });
    }

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedQuery(query);
        }, 300);
        return () => clearTimeout(timer);
    }, [query]);

    const hasQuery = debouncedQuery.trim().length > 0;

    const terms = debouncedQuery.toLowerCase().split(/\s+/).filter(Boolean);
    const filtered = useMemo(() => {
        if (!hasQuery) return [];
        return SHOPS.filter((s) => {
            const haystack = [s.name, s.brand, s.stock, s.address, ...(s.tags ?? [])]
                .join(" ")
                .toLowerCase();
            return terms.every((t) => haystack.includes(t));
        });
    }, [hasQuery, terms]);

    const selectedShop = filtered.find((s) => s.id === selected) ?? null;
    const pinnedShop = pinnedShopId ? (SHOPS.find((s) => s.id === pinnedShopId) ?? null) : null;
    const targetShop = selectedShop ?? pinnedShop;

    const shopsToDisplay = useMemo(() => {
        if (!pinnedShop) return filtered;
        if (filtered.some((s) => s.id === pinnedShop.id)) return filtered;
        return [...filtered, pinnedShop];
    }, [filtered, pinnedShop]);

    const targetPos = useMemo<LatLng | null>(
        () => (targetShop ? [targetShop.lat, targetShop.lng] : null),
        [targetShop],
    );
    const { routes, retry: retryRoutes, routeKey } = useRoutes(
        targetPos ? userPos : null,
        accuracy,
        targetPos,
        routePreference,
    );
    const modeState = routes?.[travelMode] ?? null;
    const routeOptions: RouteOption[] = modeState?.status === "ready"
        ? [modeState.route, ...modeState.route.alternatives]
        : [];
    const choiceKey = `${routeKey}|${travelMode}`;
    const chosenIndex = routeChoice?.key === choiceKey && routeChoice.index < routeOptions.length ? routeChoice.index : 0;
    const activeRoute: RouteOption | null = routeOptions[chosenIndex] ?? null;
    const otherRoutes = routeOptions
        .map((route, index) => ({ route, index }))
        .filter(({ index }) => index !== chosenIndex);
    const showStraightLine = straightLineKey !== null && straightLineKey === routeKey;
    const isDesktop = typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;
    const routePadding = isDesktop
        ? { top: 110, bottom: 60, left: 60, right: 380 }
        : { top: 110, bottom: 380, left: 30, right: 30 };

    function chooseRoute(index: number) {
        setRouteChoice({ key: choiceKey, index });
    }

    function flashToast(msg: string, durationMs = 2800) {
        setToast(msg);
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(""), durationMs);
    }

    useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

    function saveUserPos(pos: LatLng, name: string) {
        setUserPos(pos);
        setLocationName(name);
        try {
            localStorage.setItem("shopscout_user_pos", JSON.stringify(pos));
            localStorage.setItem("shopscout_location_name", name);
        } catch {
            return;
        }
    }

    const { locate } = useDeviceLocation({
        onUpdate: (lat, lng, acc) => {
            const pos: LatLng = [lat, lng];
            saveUserPos(pos, "");
            setAccuracy(acc);
            setFlyTarget(pos);
            
            reverseGeocode(lat, lng).then(name => {
                if (name && name !== "Unknown") {
                    setLocationName(name);
                    try {
                        localStorage.setItem("shopscout_location_name", name);
                    } catch {
                        void 0;
                    }
                }
            }).catch(err => {
                console.warn("Reverse geocoding failed:", err);
            });
        },
        onDone: (best) => {
            if (best > 500) {
                flashToast(`Your browser only gave an approximate location (±${(best / 1000).toFixed(1)} km). Tap "Search your location" on your pin to set your exact spot.`, 7000);
            } else {
                flashToast(`Centered on your location (±${Math.round(best)} m)`);
            }
        },
        onError: (msg) => flashToast(msg, 7000),
    });

    function requestDeviceLocation() {
        flashToast("Getting your exact location...");
        locate();
    }

    useEffect(() => {
        locate();
    }, [locate]);

    function handleSelectExactLocation(lat: number, lng: number, name: string) {
        const pos: LatLng = [lat, lng];
        setUserPos(pos);
        setAccuracy(null);
        setFlyTarget(pos);
        const shortName = name.split(",")[0].trim();
        setLocationName(shortName);
        try {
            localStorage.setItem("shopscout_user_pos", JSON.stringify(pos));
            localStorage.setItem("shopscout_location_name", shortName);
        } catch {
            return;
        }
        flashToast(`Location set to ${shortName}`);
    }

    function handleToggleSave(id: number) {
        setSaved((prev) => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    }

    function handleFeedback() {
        if (isGuest) {
            flashToast("Sign in to save shops and leave feedback");
            setPanelOpen(true);
        }
    }

    function handleTogglePin(shopId: number) {
        if (pinnedShopId === shopId) {
            setPinnedShopId(null);
            try {
                localStorage.removeItem("shopscout_pinned_shop_id");
            } catch {
                return;
            }
            flashToast("Location unpinned from map");
        } else {
            setPinnedShopId(shopId);
            try {
                localStorage.setItem("shopscout_pinned_shop_id", String(shopId));
            } catch {
                return;
            }
            setFitKey((k) => k + 1);
            const shop = SHOPS.find((s) => s.id === shopId);
            flashToast(`Pinned path to ${shop?.name ?? "destination"}! Path will stay on map.`);
        }
    }

    useEffect(() => {
        if (!isAuthenticated) {
            const timer = setTimeout(() => setSelected(null), 0);
            return () => clearTimeout(timer);
        }
    }, [isAuthenticated]);

    function handleSelectShop(id: number) {
        if (!isAuthenticated) {
            setPendingShopId(id);
            flashToast("Please log in or click Guest to view this shop location");
            setPanelOpen(true);
            return;
        }
        setSelected(id);
    }

    return (
        <div className={`relative h-screen w-full overflow-hidden${mapDark ? " ss-map-dark" : ""}`} style={{ fontFamily: "var(--ss-font)" }}>
            <div
                style={{
                    zIndex: 2000,
                    position: "absolute",
                    left: "12px",
                    right: "12px",
                    top: "12px",
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "8px",
                    background: "rgba(255,255,255,0.88)",
                    backdropFilter: "blur(16px)",
                    WebkitBackdropFilter: "blur(16px)",
                    border: "1px solid rgba(228,231,236,0.9)",
                    borderRadius: "20px",
                    padding: "10px 14px",
                    boxShadow: "0 1px 2px rgba(0,0,0,.06), 0 8px 24px rgba(0,0,0,.10)",
                }}
            >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111827] shadow-sm" style={{ boxShadow: "var(--ss-shadow-sm)" }}>
                    <Footprints size={18} className="text-white" />
                </div>

                <button
                    type="button"
                    onClick={() => setLocationModalOpen(true)}
                    title="Search address, neighborhood or city"
                    aria-label="Set your location"
                    className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 transition-colors duration-150 hover:border-[#E2542D] hover:bg-[#FFF4F0] active:scale-95 focus-visible:ring-2 focus-visible:ring-[#E2542D]"
                    style={{ boxShadow: "var(--ss-shadow-sm)" }}
                >
                    <MapPin size={15} className="text-[#E2542D] shrink-0" strokeWidth={2.5} />
                    <span className="text-xs font-medium text-[#111827] max-w-[100px] sm:max-w-[150px] truncate" style={{ wordSpacing: "normal", letterSpacing: "normal" }}>
                        {locationName || "Set Location"}
                    </span>
                </button>

                <div className="relative min-w-0 flex-1 w-full md:w-auto" style={{ minWidth: "120px", order: 10 }}>
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" size={16} strokeWidth={2} />
                    <input
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setSelected(null);
                        }}
                        placeholder="Search shoes, brands, or stores nearby"
                        style={{ wordSpacing: "normal", letterSpacing: "normal", height: "40px" }}
                        className="w-full rounded-xl border border-[#E4E7EC] bg-white pl-10 pr-9 text-sm text-[#111827] placeholder:text-[#9CA3AF] transition-all duration-150 focus:border-[#E2542D] focus:outline-none focus:ring-2 focus:ring-[#E2542D]/20 focus:bg-white"
                    />
                    {query && (
                        <button
                            onClick={() => { setQuery(""); setSelected(null); }}
                            aria-label="Clear search"
                            className="absolute right-3 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-[#E4E7EC] text-[#5B6472] hover:bg-[#D7DCE3] transition-colors duration-150"
                        >
                            <X size={11} strokeWidth={2.5} />
                        </button>
                    )}
                </div>

                {user || isGuest ? (
                    <button
                        onClick={() => isGuest ? setPanelOpen(true) : logout()}
                        className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-3 transition-colors duration-150 hover:bg-[#F7F8FA] active:scale-95 focus-visible:ring-2 focus-visible:ring-[#E2542D]"
                        style={{ boxShadow: "var(--ss-shadow-sm)" }}
                    >
                        {isGuest ? (
                            <>
                                <span className="rounded-full border border-[#D7DCE3] px-2 py-0.5 text-[10px] font-semibold text-[#5B6472] tracking-wide" style={{ wordSpacing: "normal", letterSpacing: "0.04em" }}>GUEST</span>
                                <ChevronRight size={13} className="text-[#9CA3AF]" />
                            </>
                        ) : (
                            <>
                                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EAF6F3] text-[11px] font-semibold text-[#158F76]">
                                    {user?.fullName ? user.fullName.split(" ").map((n: string) => n[0]).join("") : "JD"}
                                </div>
                                <LogOut size={13} className="text-[#9CA3AF]" />
                            </>
                        )}
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={() => {
                            setPanelOpen(true);
                        }}
                        className="h-10 shrink-0 rounded-xl bg-[#111827] px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-black active:scale-95 focus-visible:ring-2 focus-visible:ring-[#E2542D] focus-visible:ring-offset-2"
                        style={{ wordSpacing: "normal", letterSpacing: "normal", boxShadow: "var(--ss-shadow-sm)" }}
                    >
                        Log in
                    </button>
                )}
            </div>

            {!userPos && (
                <div
                    style={{ zIndex: 1000, boxShadow: "var(--ss-shadow-lg)" }}
                    className="absolute top-24 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-2xl border border-[#E4E7EC] bg-white/95 px-4 py-2.5 backdrop-blur-sm"
                >
                    <span className="h-2 w-2 rounded-full bg-[#E2542D] animate-ping shrink-0" />
                    <span className="text-xs text-[#5B6472]" style={{ wordSpacing: "normal" }}>Allow location or search your place:</span>
                    <button
                        type="button"
                        onClick={requestDeviceLocation}
                        className="rounded-xl bg-[#E2542D] px-3 py-1.5 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#cc3e1b] active:scale-95"
                        style={{ boxShadow: "var(--ss-shadow-sm)" }}
                    >
                        Allow Location
                    </button>
                    <button
                        type="button"
                        onClick={() => setLocationModalOpen(true)}
                        className="rounded-xl border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] transition-all duration-150 hover:bg-[#F7F8FA] active:scale-95"
                        style={{ boxShadow: "var(--ss-shadow-sm)" }}
                    >
                        Search Address
                    </button>
                </div>
            )}

            {mapStyle ? (
                <MapGL
                    ref={mapRef}
                    initialViewState={{
                        longitude: (userPos ?? CEBU_CENTER)[1],
                        latitude: (userPos ?? CEBU_CENTER)[0],
                        zoom: 15,
                        pitch: map3D ? MAP_PITCH_3D : 0,
                        bearing: map3D ? MAP_BEARING_3D : 0,
                    }}
                    mapStyle={mapStyle}
                    minZoom={4}
                    maxZoom={20}
                    maxPitch={60}
                    dragRotate={map3D}
                    touchPitch={map3D}
                    style={{ width: "100%", height: "100%" }}
                    styleDiffing
                    interactiveLayerIds={otherRoutes.length ? ["ss-route-alts-hit"] : undefined}
                    cursor={hoveringAltRoute ? "pointer" : undefined}
                    onMouseEnter={() => setHoveringAltRoute(true)}
                    onMouseLeave={() => setHoveringAltRoute(false)}
                    onClick={(e) => {
                        const index = e.features?.[0]?.properties?.index;
                        if (typeof index === "number") chooseRoute(index);
                    }}
                >
                    <FlyToLocation target={flyTarget} />

                    {userPos && accuracy && (
                        <Source id="ss-accuracy" type="geojson" data={circlePolygon(userPos, accuracy)}>
                            <Layer id="ss-accuracy-fill" type="fill" paint={{ "fill-color": "#4285F4", "fill-opacity": 0.12 }} />
                            <Layer id="ss-accuracy-line" type="line" paint={{ "line-color": "#4285F4", "line-width": 1.5, "line-opacity": 0.35 }} />
                        </Source>
                    )}

                    {activeRoute && userPos && targetShop && (
                        <>
                            {otherRoutes.length > 0 && (
                                <Source
                                    id="ss-route-alts"
                                    type="geojson"
                                    data={{
                                        type: "FeatureCollection",
                                        features: otherRoutes.map(({ route, index }) => ({
                                            type: "Feature",
                                            properties: { index },
                                            geometry: { type: "LineString", coordinates: route.geometry.map(([lat, lng]) => [lng, lat]) },
                                        })),
                                    }}
                                >
                                    <Layer
                                        id="ss-route-alts-line"
                                        type="line"
                                        layout={{ "line-cap": "round", "line-join": "round" }}
                                        paint={{ "line-color": "#8A919C", "line-width": 3.5, "line-opacity": 0.85 }}
                                    />
                                    <Layer
                                        id="ss-route-alts-hit"
                                        type="line"
                                        paint={{ "line-color": "#000000", "line-width": 18, "line-opacity": 0 }}
                                    />
                                </Source>
                            )}
                            <Source
                                id="ss-route"
                                type="geojson"
                                data={{
                                    type: "Feature",
                                    properties: {},
                                    geometry: { type: "LineString", coordinates: activeRoute.geometry.map(([lat, lng]) => [lng, lat]) },
                                }}
                            >
                                <Layer
                                    id="ss-route-casing"
                                    type="line"
                                    layout={{ "line-cap": "round", "line-join": "round" }}
                                    paint={{ "line-color": "#FFFFFF", "line-width": 9 }}
                                />
                                <Layer
                                    id="ss-route-line"
                                    type="line"
                                    layout={{ "line-cap": "round", "line-join": "round" }}
                                    paint={{ "line-color": "#F97316", "line-width": 6 }}
                                />
                            </Source>
                            <Source
                                id="ss-route-connectors"
                                type="geojson"
                                data={{
                                    type: "Feature",
                                    properties: {},
                                    geometry: {
                                        type: "MultiLineString",
                                        coordinates: [
                                            [[userPos[1], userPos[0]], [activeRoute.geometry[0][1], activeRoute.geometry[0][0]]],
                                            [
                                                [activeRoute.geometry[activeRoute.geometry.length - 1][1], activeRoute.geometry[activeRoute.geometry.length - 1][0]],
                                                [targetShop.lng, targetShop.lat],
                                            ],
                                        ],
                                    },
                                }}
                            >
                                <Layer
                                    id="ss-route-connectors-line"
                                    type="line"
                                    paint={{ "line-color": "#5B6472", "line-width": 3, "line-opacity": 0.7, "line-dasharray": [0.7, 2] }}
                                />
                            </Source>
                            <FitBounds key={`${routeKey}|${travelMode}|${fitKey}`} points={activeRoute.geometry} padding={routePadding} />
                        </>
                    )}

                    <MapMarkers
                        shops={shopsToDisplay}
                        selected={selected}
                        pinnedId={pinnedShopId}
                        isAuthenticated={isAuthenticated}
                        onSelect={handleSelectShop}
                    />

                    {userPos && (
                        <Marker
                            longitude={userPos[1]}
                            latitude={userPos[0]}
                            anchor="center"
                            style={{ cursor: "pointer" }}
                            onClick={(e) => {
                                e.originalEvent.stopPropagation();
                                setUserPopupOpen(true);
                            }}
                        >
                            <div style={{ position: "relative", width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <div className="ss-location-pulse" style={{ position: "absolute", width: 36, height: 36, borderRadius: "50%", background: "rgba(66,133,244,0.25)" }} />
                                <div style={{ position: "absolute", width: 22, height: 22, borderRadius: "50%", background: "rgba(66,133,244,0.15)" }} />
                                <div style={{ position: "relative", width: 14, height: 14, borderRadius: "50%", background: "#4285F4", border: "2.5px solid white", boxShadow: "0 0 0 2px rgba(66,133,244,0.3),0 2px 6px rgba(0,0,0,0.3)" }} />
                            </div>
                        </Marker>
                    )}

                    {userPos && !locationName && !userPopupOpen && (
                        <Popup
                            longitude={userPos[1]}
                            latitude={userPos[0]}
                            anchor="bottom"
                            offset={18}
                            closeButton={false}
                            closeOnClick={false}
                            focusAfterOpen={false}
                            className="ss-map-tooltip"
                        >
                            <button
                                type="button"
                                onClick={() => setLocationModalOpen(true)}
                                className="flex items-center gap-1 text-[11px] font-medium text-[#161A23]"
                            >
                                <Search size={11} className="text-[#E2542D]" />
                                Not here? <span className="text-[#E2542D] underline">Search your location</span>
                            </button>
                        </Popup>
                    )}

                    {userPos && userPopupOpen && (
                        <Popup
                            longitude={userPos[1]}
                            latitude={userPos[0]}
                            anchor="bottom"
                            offset={20}
                            maxWidth="280px"
                    focusAfterOpen={false}
                            onClose={() => setUserPopupOpen(false)}
                        >
                            <div style={{ fontFamily: "var(--ss-font)", wordSpacing: "normal" }}>
                                <span className="font-semibold text-[#111827] text-sm block">
                                    {locationName ? `Your Location (${locationName})` : "Your Current Location"}
                                </span>
                                {accuracy && (
                                    <span className="inline-flex items-center gap-1 mt-1 rounded-full bg-[#EAF6F3] px-2 py-0.5 text-[11px] font-medium text-[#158F76]">
                                        ±{accuracy >= 1000 ? `${(accuracy / 1000).toFixed(1)} km` : `${Math.round(accuracy)} m`}
                                    </span>
                                )}
                                <p className="text-[11px] text-[#5B6472] mt-2 mb-1">Want a more exact spot?</p>
                                <button
                                    type="button"
                                    onClick={() => setLocationModalOpen(true)}
                                    className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#E2542D] px-3 py-2 text-[12px] font-semibold text-white transition-colors duration-150 hover:bg-[#cc3e1b]"
                                >
                                    <Search size={12} /> Search a specific location
                                </button>
                            </div>
                        </Popup>
                    )}
                </MapGL>
            ) : (
                <div className="h-full w-full" style={{ background: mapDark ? "#2e2e2e" : "#fbf8f3" }} />
            )}

            <LocateControl onLocate={requestDeviceLocation} />
            <MapThemeControl dark={mapDark} onToggle={toggleMapTheme} />
            <MapViewControl is3D={map3D} dark={mapDark} onToggle={toggleMap3D} />

            {!hasQuery && (
                <div
                    style={{ zIndex: 999 }}
                    className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-center pb-10"
                >
                    <div
                        className="flex items-center gap-2 rounded-full border border-[#E4E7EC] bg-white/92 px-5 py-2.5 backdrop-blur-sm"
                        style={{ boxShadow: "var(--ss-shadow-md)" }}
                    >
                        <Search size={14} className="text-[#E2542D] shrink-0" strokeWidth={2.5} />
                        <p className="text-sm font-medium text-[#5B6472]" style={{ wordSpacing: "normal" }}>
                            Search a shoe, brand, or store to see nearby shops
                        </p>
                    </div>
                </div>
            )}

            {toast && (
                <div
                    style={{ zIndex: 1050, boxShadow: "var(--ss-shadow-lg)", wordSpacing: "normal" }}
                    className="absolute left-1/2 top-20 w-max max-w-[90vw] -translate-x-1/2 rounded-2xl bg-[#111827] px-5 py-2.5 text-center text-xs font-medium text-white"
                >
                    {toast}
                </div>
            )}

            {selectedShop && isAuthenticated && (
                <ShopCard
                    shop={selectedShop}
                    isGuest={isGuest}
                    saved={saved.has(selectedShop.id)}
                    hasUserPos={userPos !== null}
                    userPos={userPos}
                    routes={routes}
                    activeRoute={activeRoute}
                    routeOptions={routeOptions}
                    chosenRouteIndex={chosenIndex}
                    onChooseRoute={chooseRoute}
                    preference={routePreference}
                    onPreferenceChange={setRoutePreference}
                    onRetryRoute={retryRoutes}
                    showStraightLine={showStraightLine}
                    onShowStraightLine={() => setStraightLineKey(routeKey)}
                    travelMode={travelMode}
                    isPinned={pinnedShopId === selectedShop.id}
                    onTravelModeChange={setTravelMode}
                    onTogglePin={() => handleTogglePin(selectedShop.id)}
                    onToggleSave={handleToggleSave}
                    onFeedback={handleFeedback}
                    onClose={() => setSelected(null)}
                />
            )}

            {pinnedShop && !selectedShop && (
                <div
                    style={{ zIndex: 950, boxShadow: "var(--ss-shadow-xl)" }}
                    className="absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-2xl border border-[#E4E7EC] bg-white p-3.5 md:bottom-6 md:left-auto md:right-6 md:w-80 animate-in fade-in slide-in-from-bottom-2 duration-150 ss-card-enter"
                >
                    <button
                        type="button"
                        onClick={() => handleSelectShop(pinnedShop.id)}
                        className="flex items-center gap-3 text-left flex-1 min-w-0"
                    >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E2542D] text-white" style={{ boxShadow: "var(--ss-shadow-sm)" }}>
                            <MapPin size={18} />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#E2542D]" style={{ letterSpacing: "0.08em", wordSpacing: "normal" }}>Pinned Destination</p>
                            <p className="truncate text-sm font-semibold text-[#111827]">{pinnedShop.name}</p>
                            {activeRoute && (
                                <p className="text-[11px] text-[#5B6472]">
                                    {formatDistance(activeRoute.distanceMeters)} away · {formatDuration(activeRoute.durationSeconds)}
                                </p>
                            )}
                        </div>
                    </button>
                    <button
                        type="button"
                        onClick={() => handleTogglePin(pinnedShop.id)}
                        title="Unpin destination and clear path"
                        aria-label="Unpin destination"
                        className="ml-2 rounded-xl p-2 text-[#9CA3AF] transition-colors duration-150 hover:bg-[#F7F8FA] hover:text-[#111827] active:scale-90"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            {panelOpen && (
                <AuthPanel
                    onClose={() => {
                        setPanelOpen(false);
                        setPendingShopId(null);
                    }}
                    onGuest={() => {
                        setPanelOpen(false);
                        if (pendingShopId !== null) {
                            setSelected(pendingShopId);
                            setPendingShopId(null);
                        }
                    }}
                    onAuth={(target) => {
                        setPanelOpen(false);
                        if (pendingShopId !== null) {
                            setSelected(pendingShopId);
                            setPendingShopId(null);
                        }
                        setView(target);
                        if (onSelectView) {
                            onSelectView(target);
                        }
                    }}
                />
            )}

            <LocationSearchModal
                isOpen={locationModalOpen}
                onClose={() => setLocationModalOpen(false)}
                onSelectLocation={handleSelectExactLocation}
                userLat={userPos?.[0]}
                userLng={userPos?.[1]}
                onUseCurrentLocation={requestDeviceLocation}
            />
        </div>
    );
}
