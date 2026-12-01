import { X, Star, Heart, MessageSquare, Car, Motorbike, Bike, Footprints, MapPin, PinOff, RotateCw } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { GuestLockNotice } from "./GuestLockNotice";
import type { Shop, LatLng } from "./types";
import {
    TRAVEL_MODES,
    formatDistance,
    formatDuration,
    straightLineEstimate,
    type RouteOption,
    type RoutePreference,
    type TravelMode,
} from "./routingService";
import type { RoutesState } from "./useRoutes";

const MODE_META: Record<TravelMode, { label: string; verb: string; Icon: LucideIcon }> = {
    car: { label: "Car", verb: "by car", Icon: Car },
    motorcycle: { label: "Motor", verb: "by motorcycle", Icon: Motorbike },
    bike: { label: "Bike", verb: "by bike", Icon: Bike },
    walk: { label: "Walk", verb: "on foot", Icon: Footprints },
};

const PREFERENCES: { value: RoutePreference; label: string }[] = [
    { value: "fastest", label: "Fastest" },
    { value: "shortest", label: "Shortest" },
];

interface ShopCardProps {
    shop: Shop;
    isGuest: boolean;
    saved: boolean;
    hasUserPos: boolean;
    userPos: LatLng | null;
    routes: RoutesState | null;
    activeRoute: RouteOption | null;
    routeOptions: RouteOption[];
    chosenRouteIndex: number;
    onChooseRoute: (index: number) => void;
    preference: RoutePreference;
    onPreferenceChange: (preference: RoutePreference) => void;
    onRetryRoute: () => void;
    showStraightLine: boolean;
    onShowStraightLine: () => void;
    travelMode: TravelMode;
    isPinned?: boolean;
    onTravelModeChange: (mode: TravelMode) => void;
    onTogglePin: () => void;
    onToggleSave: (id: number) => void;
    onFeedback: () => void;
    onClose: () => void;
}

export function ShopCard({
    shop, isGuest, saved, hasUserPos, userPos, routes, activeRoute, routeOptions, chosenRouteIndex,
    onChooseRoute, preference, onPreferenceChange, onRetryRoute, showStraightLine, onShowStraightLine,
    travelMode, isPinned = false,
    onTravelModeChange, onTogglePin, onToggleSave, onFeedback, onClose,
}: ShopCardProps) {
    const modeState = routes?.[travelMode];
    const modeError = modeState?.status === "error" ? modeState.error : null;
    const estimate = userPos && showStraightLine
        ? straightLineEstimate(userPos, [shop.lat, shop.lng], travelMode)
        : null;

    let headerLabel: string;
    if (!userPos) headerLabel = "Set your location to see the route";
    else if (activeRoute) headerLabel = `${formatDistance(activeRoute.distanceMeters)} away · ${formatDuration(activeRoute.durationSeconds)} ${MODE_META[travelMode].verb}`;
    else if (modeError && estimate) headerLabel = `~${formatDistance(estimate.distanceMeters)} straight-line`;
    else if (modeError) headerLabel = "Route unavailable";
    else headerLabel = "Finding the best route…";

    return (
        <div
            style={{ zIndex: 950 }}
            className="absolute bottom-4 left-4 right-4 rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-xl md:bottom-6 md:left-auto md:right-6 md:w-80"
        >
            <button onClick={onClose} className="absolute right-3 top-3 text-[#9CA3AF] hover:text-[#5B6472]">
                <X size={16} />
            </button>

            <p className="pr-6 text-[11px] font-semibold uppercase tracking-wide text-[#E2542D]" aria-live="polite">{headerLabel}</p>
            <h3 className="mt-0.5 text-lg font-semibold text-[#161A23]" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                {shop.name}
            </h3>
            <p className="text-sm text-[#5B6472]">{shop.brand}</p>
            <p className="mt-0.5 text-[11px] text-[#9CA3AF]">{shop.address}</p>

            <div className="mt-2 flex items-center gap-3 text-xs text-[#5B6472]">
                <span className="flex items-center gap-1 text-[#161A23]">
                    <Star size={13} className="fill-[#E2542D] text-[#E2542D]" /> {shop.rating}
                </span>
                <span>{shop.price}</span>
                <span className="font-mono">{shop.stock}</span>
            </div>

            {hasUserPos && (
                <div className="mt-3">
                    <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#9CA3AF]">Route</span>
                        <div role="radiogroup" aria-label="Route preference" className="flex rounded-lg bg-[#F1F3F6] p-0.5">
                            {PREFERENCES.map(({ value, label }) => (
                                <button
                                    key={value}
                                    type="button"
                                    role="radio"
                                    aria-checked={preference === value}
                                    onClick={() => onPreferenceChange(value)}
                                    className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${preference === value
                                        ? "bg-white text-[#161A23] shadow-sm"
                                        : "text-[#5B6472] hover:text-[#161A23]"
                                        }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                        {TRAVEL_MODES.map((mode) => {
                            const { label, Icon } = MODE_META[mode];
                            const state = routes?.[mode];
                            const active = mode === travelMode;
                            const shown = active && activeRoute
                                ? activeRoute
                                : state?.status === "ready" ? state.route : null;
                            return (
                                <button
                                    key={mode}
                                    type="button"
                                    onClick={() => onTravelModeChange(mode)}
                                    aria-pressed={active}
                                    className={`flex min-h-[58px] flex-col items-center gap-0.5 rounded-lg border px-1 py-1.5 text-[10px] transition-colors ${active
                                        ? "border-[#E2542D] bg-[#FDF0EC] text-[#161A23]"
                                        : "border-[#E4E7EC] text-[#5B6472] hover:bg-[#F7F8FA]"
                                        }`}
                                >
                                    <Icon size={15} className={active ? "text-[#E2542D]" : ""} aria-hidden />
                                    <span className="sr-only">{label}</span>
                                    {shown ? (
                                        <>
                                            <span className="font-semibold leading-tight">{formatDuration(shown.durationSeconds)}</span>
                                            <span className="leading-tight text-[#9CA3AF]">{formatDistance(shown.distanceMeters)}</span>
                                        </>
                                    ) : state?.status === "error" ? (
                                        <span className="leading-tight text-[#9CA3AF]">No route</span>
                                    ) : (
                                        <>
                                            <span className="ss-skeleton mt-0.5 h-2.5 w-9" aria-hidden />
                                            <span className="ss-skeleton h-2 w-7" aria-hidden />
                                            <span className="sr-only">Loading</span>
                                        </>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {routeOptions.length > 1 && (
                        <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Route options">
                            {routeOptions.map((r, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    role="radio"
                                    aria-checked={i === chosenRouteIndex}
                                    onClick={() => onChooseRoute(i)}
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${i === chosenRouteIndex
                                        ? "border-[#F97316] bg-[#FFF4EC] text-[#161A23]"
                                        : "border-[#E4E7EC] text-[#5B6472] hover:bg-[#F7F8FA]"
                                        }`}
                                >
                                    {formatDistance(r.distanceMeters)} · {formatDuration(r.durationSeconds)}
                                </button>
                            ))}
                        </div>
                    )}

                    {activeRoute?.hasFerry && (
                        <p className="mt-1.5 text-[10px] text-[#9CA3AF]">This route includes a ferry; no land route was found.</p>
                    )}

                    {modeError && (
                        <div className="mt-2 rounded-lg border border-[#F3D3C8] bg-[#FFF7F4] p-2 text-[11px] text-[#5B6472]">
                            {modeError.kind === "no_route" ? (
                                <p>No {MODE_META[travelMode].label.toLowerCase()} route found to this shop.</p>
                            ) : (
                                <button
                                    type="button"
                                    onClick={onRetryRoute}
                                    className="flex w-full items-center gap-1.5 font-semibold text-[#E2542D] hover:underline"
                                >
                                    <RotateCw size={12} /> Couldn't load route, tap to retry
                                </button>
                            )}
                            {estimate ? (
                                <p className="mt-1">
                                    <span className="font-semibold text-[#161A23]">Straight-line estimate (not a real route):</span>{" "}
                                    {formatDistance(estimate.distanceMeters)} · ~{formatDuration(estimate.durationSeconds)}
                                </p>
                            ) : (
                                <button type="button" onClick={onShowStraightLine} className="mt-1 text-[10px] text-[#5B6472] underline">
                                    Show straight-line estimate instead
                                </button>
                            )}
                        </div>
                    )}
                </div>
            )}

            <div className="mt-3 flex gap-2">
                <button
                    type="button"
                    onClick={onTogglePin}
                    disabled={!hasUserPos}
                    title={!hasUserPos ? "Allow location to pin destination" : isPinned ? "Unpin this destination" : "Pin this destination to map"}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                        !hasUserPos
                            ? "cursor-not-allowed bg-[#E4E7EC] text-[#9CA3AF]"
                            : isPinned
                            ? "bg-[#E2542D] text-white hover:bg-[#d04622] shadow-sm"
                            : "bg-[#161A23] text-white hover:bg-black shadow-sm"
                    }`}
                >
                    {isPinned ? (
                        <>
                            <PinOff size={14} /> Pinned (Unpin)
                        </>
                    ) : (
                        <>
                            <MapPin size={14} /> Pin this Location
                        </>
                    )}
                </button>
                <button
                    onClick={() => isGuest && onFeedback()}
                    disabled={isGuest}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${isGuest ? "cursor-not-allowed border-[#E4E7EC] text-[#C2C6CC]" : "border-[#D7DCE3] text-[#161A23] hover:bg-[#F7F8FA]"}`}
                >
                    <MessageSquare size={13} />
                </button>
                <button
                    onClick={() => isGuest ? onFeedback() : onToggleSave(shop.id)}
                    disabled={isGuest}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${isGuest
                        ? "cursor-not-allowed border-[#E4E7EC] text-[#C2C6CC]"
                        : saved
                            ? "border-[#158F76] bg-[#EAF6F3] text-[#158F76]"
                            : "border-[#D7DCE3] text-[#161A23] hover:bg-[#F7F8FA]"
                        }`}
                >
                    <Heart size={13} className={saved ? "fill-[#158F76]" : ""} />
                </button>
            </div>

            {isGuest && (
                <div className="mt-3">
                    <GuestLockNotice label="save shops and leave feedback" onSignIn={onFeedback} />
                </div>
            )}
        </div>
    );
}
