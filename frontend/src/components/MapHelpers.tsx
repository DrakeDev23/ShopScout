import { LngLatBounds, type PaddingOptions } from "maplibre-gl";
import { useMap } from "react-map-gl/maplibre";
import { useEffect } from "react";
import { LocateFixed, Moon, Sun } from "lucide-react";
import type { LatLng } from "./types";

export function FitBounds({ points, padding = 80 }: { points: LatLng[]; padding?: number | PaddingOptions }) {
    const { current: map } = useMap();
    useEffect(() => {
        if (!map || points.length < 2) return;
        const bounds = new LngLatBounds();
        for (const [lat, lng] of points) bounds.extend([lng, lat]);
        map.fitBounds(bounds, { padding, pitch: map.getPitch(), bearing: map.getBearing(), duration: 900 });
    }, [map, points]);
    return null;
}

export function FlyToLocation({ target }: { target: LatLng | null }) {
    const { current: map } = useMap();
    useEffect(() => {
        if (map && target) {
            map.flyTo({ center: [target[1], target[0]], zoom: 16, duration: 1200 });
        }
    }, [target, map]);
    return null;
}

function controlClass(dark: boolean, position: string) {
    return `absolute ${position} right-3 flex h-11 w-11 items-center justify-center rounded-full border transition-all duration-150 active:scale-90 focus-visible:ring-2 focus-visible:ring-[#E2542D] focus-visible:ring-offset-2 ${
        dark
            ? "bg-[#3A3D42] border-[#55595F] text-[#F3F4F6] hover:bg-[#45494F]"
            : "bg-white border-[#E4E7EC] text-[#111827] hover:bg-[#F7F8FA]"
    }`;
}

export function LocateControl({ onLocate }: { onLocate: () => void }) {
    return (
        <button
            type="button"
            onClick={onLocate}
            title="Point to my exact location"
            aria-label="Center map on my location"
            style={{ zIndex: 900, boxShadow: "var(--ss-shadow-lg)" }}
            className="absolute bottom-24 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white border border-[#E4E7EC] text-[#E2542D] transition-all duration-150 hover:bg-[#FDF0EC] hover:border-[#E2542D] active:scale-90 focus-visible:ring-2 focus-visible:ring-[#E2542D] focus-visible:ring-offset-2"
        >
            <LocateFixed size={20} strokeWidth={2} />
        </button>
    );
}

export function MapThemeControl({ dark, onToggle }: { dark: boolean; onToggle: () => void }) {
    const label = dark ? "Switch map to light mode" : "Switch map to dark mode";
    return (
        <button
            type="button"
            onClick={onToggle}
            title={label}
            aria-label={label}
            aria-pressed={dark}
            style={{ zIndex: 900, boxShadow: "var(--ss-shadow-lg)" }}
            className={controlClass(dark, "bottom-[9.5rem]")}
        >
            {dark ? <Sun size={20} strokeWidth={2} /> : <Moon size={20} strokeWidth={2} />}
        </button>
    );
}

export function MapViewControl({ is3D, dark, onToggle }: { is3D: boolean; dark: boolean; onToggle: () => void }) {
    const label = is3D ? "Switch to flat 2D map" : "Switch to 3D map";
    return (
        <button
            type="button"
            onClick={onToggle}
            title={label}
            aria-label={label}
            aria-pressed={is3D}
            style={{ zIndex: 900, boxShadow: "var(--ss-shadow-lg)", wordSpacing: "normal", letterSpacing: "normal" }}
            className={`${controlClass(dark, "bottom-[13rem]")} text-[13px] font-bold`}
        >
            {is3D ? "2D" : "3D"}
        </button>
    );
}
