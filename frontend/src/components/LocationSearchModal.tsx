import { useState, useEffect, useMemo } from "react";
import { MapPin, Search, Loader2, X, Navigation, Clock } from "lucide-react";
import { searchGazetteer, formatDistance, type GazetteerPlace } from "../lib/cebuGazetteer";
import { geocodeSearch, type GeocodeResult } from "../lib/geocoding";

interface LocationSearchModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelectLocation: (lat: number, lng: number, name: string) => void;
    userLat?: number;
    userLng?: number;
    onUseCurrentLocation?: () => void;
}

type SuggestionItem = 
    | { type: "current"; }
    | { type: "gazetteer"; place: GazetteerPlace; }
    | { type: "geocode"; result: GeocodeResult; }
    | { type: "recent"; place: { name: string; lat: number; lng: number; }; };

const RECENT_SEARCHES_KEY = "shopscout_recent_locations";

function getRecentSearches(): Array<{ name: string; lat: number; lng: number; }> {
    try {
        const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
        if (!stored) return [];
        return JSON.parse(stored).slice(0, 5);
    } catch {
        return [];
    }
}

function saveRecentSearch(name: string, lat: number, lng: number) {
    try {
        const recent = getRecentSearches();
        const filtered = recent.filter(r => r.lat !== lat || r.lng !== lng);
        const updated = [{ name, lat, lng }, ...filtered].slice(0, 5);
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
    } catch {
        void 0;
    }
}

export function LocationSearchModal({
    isOpen,
    onClose,
    onSelectLocation,
    userLat,
    userLng,
    onUseCurrentLocation,
}: LocationSearchModalProps) {
    const [query, setQuery] = useState("");
    const [geocodeResults, setGeocodeResults] = useState<GeocodeResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);

    const recentSearches = useMemo(() => getRecentSearches(), []);

    const gazetteerResults = useMemo(() => {
        const trimmed = query.trim();
        return trimmed.length >= 2 ? searchGazetteer(trimmed, userLat, userLng) : [];
    }, [query, userLat, userLng]);

    const suggestions = useMemo((): SuggestionItem[] => {
        const items: SuggestionItem[] = [];

        if (userLat !== undefined && userLng !== undefined && onUseCurrentLocation) {
            items.push({ type: "current" });
        }

        if (!query.trim() && recentSearches.length > 0) {
            recentSearches.forEach(place => items.push({ type: "recent", place }));
        }

        if (query.trim().length >= 2) {
            gazetteerResults.forEach(place => items.push({ type: "gazetteer", place }));
            geocodeResults.forEach(result => items.push({ type: "geocode", result }));
        }

        return items;
    }, [query, gazetteerResults, geocodeResults, recentSearches, userLat, userLng, onUseCurrentLocation]);

    useEffect(() => {
        const trimmed = query.trim();
        if (trimmed.length < 2) {
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setLoading(true);
            try {
                const results = await geocodeSearch(
                    trimmed,
                    userLat,
                    userLng,
                    controller.signal
                );
                setGeocodeResults(results);
            } catch (err: unknown) {
                if (!(err instanceof Error) || err.name !== "AbortError") {
                    console.error("Geocode search error:", err);
                }
            } finally {
                setLoading(false);
            }
        }, 280);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query, userLat, userLng]);

    function handleClose() {
        setQuery("");
        setGeocodeResults([]);
        setSelectedIndex(0);
        onClose();
    }

    function handleSelect(item: SuggestionItem) {
        let lat: number, lng: number, name: string;

        if (item.type === "current") {
            if (onUseCurrentLocation) onUseCurrentLocation();
            handleClose();
            return;
        } else if (item.type === "gazetteer") {
            lat = item.place.lat;
            lng = item.place.lng;
            name = `${item.place.name}, ${item.place.city}`;
        } else if (item.type === "geocode") {
            lat = item.result.lat;
            lng = item.result.lng;
            name = item.result.display_name;
        } else {
            lat = item.place.lat;
            lng = item.place.lng;
            name = item.place.name;
        }

        saveRecentSearch(name, lat, lng);
        onSelectLocation(lat, lng, name);
        handleClose();
    }

    function handleKeyDown(e: React.KeyboardEvent) {
        if (suggestions.length === 0) return;

        if (e.key === "ArrowDown") {
            e.preventDefault();
            setSelectedIndex((prev) => (prev + 1) % suggestions.length);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        } else if (e.key === "Enter" && suggestions[selectedIndex]) {
            e.preventDefault();
            handleSelect(suggestions[selectedIndex]);
        } else if (e.key === "Escape") {
            e.preventDefault();
            handleClose();
        }
    }

    if (!isOpen) return null;

    const currentLocationItem = suggestions.find(s => s.type === "current");
    const recentItems = suggestions.filter(s => s.type === "recent");
    const cebuGazetteer = suggestions.filter(s => s.type === "gazetteer");
    const cebuGeocode = suggestions.filter(s => s.type === "geocode" && s.result.isCebu);
    const philippinesGeocode = suggestions.filter(s => s.type === "geocode" && !s.result.isCebu && s.result.country === "Philippines");
    const worldGeocode = suggestions.filter(s => s.type === "geocode" && s.result.country !== "Philippines");

    return (
        <div
            style={{ zIndex: 3000, background: "var(--ss-modal-backdrop)" }}
            className="fixed inset-0 flex items-start justify-center pt-16 px-4 backdrop-blur-sm"
            onClick={handleClose}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg rounded-2xl bg-white p-5 border border-[#E4E7EC] animate-in fade-in zoom-in-95 duration-150"
                style={{ boxShadow: "var(--ss-shadow-xl)", fontFamily: "var(--ss-font)", wordSpacing: "normal" }}
            >
                <div className="flex items-center justify-between pb-3 border-b border-[#E4E7EC]">
                    <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF4F0] text-[#E2542D]">
                            <MapPin size={18} strokeWidth={2.5} />
                        </div>
                        <div>
                            <h3 className="text-sm font-semibold text-[#111827]">Search Location</h3>
                            <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                                Cebu places, or any location worldwide
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={handleClose}
                        aria-label="Close location search"
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-[#9CA3AF] transition-colors duration-150 hover:bg-[#F7F8FA] hover:text-[#5B6472] active:scale-90"
                    >
                        <X size={16} strokeWidth={2.5} />
                    </button>
                </div>

                <div className="relative mt-4">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" size={16} strokeWidth={2} />
                    <input
                        autoFocus
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setSelectedIndex(0);
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder="Search place, neighborhood, or coordinates…"
                        style={{ height: "44px", wordSpacing: "normal" }}
                        className="w-full rounded-xl border border-[#E4E7EC] bg-[#F7F8FA] pl-10 pr-10 text-sm text-[#111827] placeholder:text-[#9CA3AF] transition-all duration-150 focus:border-[#E2542D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E2542D]/20"
                    />
                    {loading ? (
                        <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-[#9CA3AF]" size={16} />
                    ) : query ? (
                        <button
                            type="button"
                            onClick={() => {
                                setQuery("");
                                setGeocodeResults([]);
                            }}
                            aria-label="Clear search"
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-[#E4E7EC] text-[#5B6472] hover:bg-[#D7DCE3] transition-colors duration-150"
                        >
                            <X size={11} strokeWidth={2.5} />
                        </button>
                    ) : null}
                </div>

                <div className="mt-3 max-h-[400px] overflow-y-auto">
                    {suggestions.length === 0 && !loading && query.trim().length >= 2 && (
                        <div className="py-8 text-center">
                            <p className="text-xs font-semibold text-[#5B6472]">No locations found</p>
                            <p className="text-[11px] text-[#9CA3AF] mt-1" style={{ wordSpacing: "normal" }}>
                                Try a different search or enter coordinates (lat, lng)
                            </p>
                        </div>
                    )}

                    {suggestions.length === 0 && !query.trim() && recentSearches.length === 0 && (
                        <div className="py-6 text-center text-xs text-[#9CA3AF]" style={{ wordSpacing: "normal" }}>
                            Search any place, landmark, or enter coordinates
                        </div>
                    )}

                    {currentLocationItem && (
                        <button
                            onClick={() => handleSelect(currentLocationItem)}
                            className={`flex w-full items-center gap-3 p-3 rounded-xl transition-colors duration-150 group ${
                                selectedIndex === 0 ? "bg-[#FFF4F0]" : "hover:bg-[#F7F8FA]"
                            }`}
                        >
                            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ${
                                selectedIndex === 0 ? "bg-[#E2542D] text-white" : "bg-[#F7F8FA] text-[#E2542D] group-hover:bg-[#FFF4F0]"
                            }`}>
                                <Navigation size={16} strokeWidth={2.5} />
                            </div>
                            <span className="text-sm font-semibold text-[#111827]">Use my current location</span>
                        </button>
                    )}

                    {recentItems.length > 0 && (
                        <>
                            <div className="mt-3 mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">Recent</div>
                            {recentItems.map((item, idx) => {
                                const globalIdx = suggestions.indexOf(item);
                                const { place } = item as { type: "recent"; place: { name: string; lat: number; lng: number; } };
                                const dist = userLat !== undefined && userLng !== undefined
                                    ? formatDistance(Math.hypot((place.lat - userLat) * 111000, (place.lng - userLng) * 111000 * Math.cos((place.lat * Math.PI) / 180)))
                                    : null;
                                
                                return (
                                    <button
                                        key={`recent-${idx}`}
                                        onClick={() => handleSelect(item)}
                                        className={`flex w-full items-center gap-3 p-3 text-left rounded-xl transition-colors duration-150 group ${
                                            selectedIndex === globalIdx ? "bg-[#FFF4F0]" : "hover:bg-[#F7F8FA]"
                                        }`}
                                    >
                                        <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 ${
                                            selectedIndex === globalIdx ? "bg-[#E2542D] text-white" : "bg-[#F7F8FA] text-[#9CA3AF] group-hover:bg-[#FFF4F0] group-hover:text-[#E2542D]"
                                        }`}>
                                            <Clock size={14} strokeWidth={2} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-semibold text-[#111827] truncate">{place.name.split(",")[0]}</p>
                                            <p className="text-[11px] text-[#9CA3AF] truncate">{place.name.split(",").slice(1).join(",").trim()}</p>
                                        </div>
                                        {dist && <span className="shrink-0 text-[11px] text-[#9CA3AF]">{dist}</span>}
                                    </button>
                                );
                            })}
                        </>
                    )}

                    {cebuGazetteer.length > 0 && (
                        <>
                            {query.trim() && <div className="mt-3 mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">In Cebu (Local)</div>}
                            {cebuGazetteer.map((item, idx) => {
                                const globalIdx = suggestions.indexOf(item);
                                const { place } = item as { type: "gazetteer"; place: GazetteerPlace };
                                const dist = userLat !== undefined && userLng !== undefined
                                    ? formatDistance(Math.hypot((place.lat - userLat) * 111000, (place.lng - userLng) * 111000 * Math.cos((place.lat * Math.PI) / 180)))
                                    : null;
                                
                                return (
                                    <button
                                        key={`gaz-${idx}`}
                                        onClick={() => handleSelect(item)}
                                        className={`flex w-full items-center gap-3 p-3 text-left rounded-xl transition-colors duration-150 group ${
                                            selectedIndex === globalIdx ? "bg-[#FFF4F0]" : "hover:bg-[#F7F8FA]"
                                        }`}
                                    >
                                        <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 ${
                                            selectedIndex === globalIdx ? "bg-[#E2542D] text-white" : "bg-[#F7F8FA] text-[#9CA3AF] group-hover:bg-[#FFF4F0] group-hover:text-[#E2542D]"
                                        }`}>
                                            <MapPin size={14} strokeWidth={2} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-semibold text-[#111827] truncate">{place.name}</p>
                                            <p className="text-[11px] text-[#9CA3AF] truncate">{place.city}</p>
                                        </div>
                                        {dist && <span className="shrink-0 text-[11px] font-medium text-[#158F76]">{dist}</span>}
                                    </button>
                                );
                            })}
                        </>
                    )}

                    {cebuGeocode.length > 0 && (
                        <>
                            {query.trim() && <div className="mt-3 mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">In Cebu (Network)</div>}
                            {cebuGeocode.map((item, idx) => {
                                const globalIdx = suggestions.indexOf(item);
                                const { result } = item as { type: "geocode"; result: GeocodeResult };
                                const dist = result.distance !== undefined ? formatDistance(result.distance) : null;
                                
                                return (
                                    <button
                                        key={`cebu-geo-${idx}`}
                                        onClick={() => handleSelect(item)}
                                        className={`flex w-full items-center gap-3 p-3 text-left rounded-xl transition-colors duration-150 group ${
                                            selectedIndex === globalIdx ? "bg-[#FFF4F0]" : "hover:bg-[#F7F8FA]"
                                        }`}
                                    >
                                        <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 ${
                                            selectedIndex === globalIdx ? "bg-[#E2542D] text-white" : "bg-[#F7F8FA] text-[#9CA3AF] group-hover:bg-[#FFF4F0] group-hover:text-[#E2542D]"
                                        }`}>
                                            <MapPin size={14} strokeWidth={2} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-semibold text-[#111827] truncate">{result.name}</p>
                                            <p className="text-[11px] text-[#9CA3AF] truncate">{result.display_name.split(",").slice(1).join(",").trim()}</p>
                                        </div>
                                        {dist && <span className="shrink-0 text-[11px] font-medium text-[#158F76]">{dist}</span>}
                                    </button>
                                );
                            })}
                        </>
                    )}

                    {philippinesGeocode.length > 0 && (
                        <>
                            <div className="mt-3 mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">Rest of Philippines</div>
                            {philippinesGeocode.map((item, idx) => {
                                const globalIdx = suggestions.indexOf(item);
                                const { result } = item as { type: "geocode"; result: GeocodeResult };
                                const dist = result.distance !== undefined ? formatDistance(result.distance) : null;
                                
                                return (
                                    <button
                                        key={`ph-geo-${idx}`}
                                        onClick={() => handleSelect(item)}
                                        className={`flex w-full items-center gap-3 p-3 text-left rounded-xl transition-colors duration-150 group ${
                                            selectedIndex === globalIdx ? "bg-[#FFF4F0]" : "hover:bg-[#F7F8FA]"
                                        }`}
                                    >
                                        <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 ${
                                            selectedIndex === globalIdx ? "bg-[#E2542D] text-white" : "bg-[#F7F8FA] text-[#9CA3AF] group-hover:bg-[#FFF4F0] group-hover:text-[#E2542D]"
                                        }`}>
                                            <MapPin size={14} strokeWidth={2} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-semibold text-[#111827] truncate">{result.name}</p>
                                            <p className="text-[11px] text-[#9CA3AF] truncate">{result.display_name.split(",").slice(1).join(",").trim()}</p>
                                        </div>
                                        {dist && <span className="shrink-0 text-[11px] text-[#9CA3AF]">{dist}</span>}
                                    </button>
                                );
                            })}
                        </>
                    )}

                    {worldGeocode.length > 0 && (
                        <>
                            <div className="mt-3 mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">Other Places</div>
                            {worldGeocode.map((item, idx) => {
                                const globalIdx = suggestions.indexOf(item);
                                const { result } = item as { type: "geocode"; result: GeocodeResult };
                                const dist = result.distance !== undefined ? formatDistance(result.distance) : null;
                                
                                return (
                                    <button
                                        key={`world-geo-${idx}`}
                                        onClick={() => handleSelect(item)}
                                        className={`flex w-full items-center gap-3 p-3 text-left rounded-xl transition-colors duration-150 group ${
                                            selectedIndex === globalIdx ? "bg-[#FFF4F0]" : "hover:bg-[#F7F8FA]"
                                        }`}
                                    >
                                        <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 ${
                                            selectedIndex === globalIdx ? "bg-[#E2542D] text-white" : "bg-[#F7F8FA] text-[#9CA3AF] group-hover:bg-[#FFF4F0] group-hover:text-[#E2542D]"
                                        }`}>
                                            <MapPin size={14} strokeWidth={2} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-semibold text-[#111827] truncate">{result.name}</p>
                                            <p className="text-[11px] text-[#9CA3AF] truncate">{result.display_name.split(",").slice(1).join(",").trim()}</p>
                                        </div>
                                        {dist && <span className="shrink-0 text-[11px] text-[#9CA3AF]">{dist}</span>}
                                    </button>
                                );
                            })}
                        </>
                    )}

                    {loading && query.trim().length >= 2 && suggestions.length === 0 && (
                        <div className="space-y-2 mt-2">
                            {[...Array(4)].map((_, i) => (
                                <div key={i} className="flex items-center gap-3 p-3 rounded-xl">
                                    <div className="h-7 w-7 rounded-lg bg-[#E4E7EC] ss-skeleton" />
                                    <div className="flex-1 space-y-2">
                                        <div className="h-3 w-24 rounded bg-[#E4E7EC] ss-skeleton" />
                                        <div className="h-2 w-40 rounded bg-[#E4E7EC] ss-skeleton" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
