import { useEffect, useMemo, useState } from "react";
import type { ExpressionSpecification, LayerSpecification, SkySpecification, StyleSpecification } from "maplibre-gl";

export type MapTheme = "light" | "dark";

const STYLE_URLS: Record<MapTheme, string> = {
    light: "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json",
    dark: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
};

const BUILDINGS_3D_LAYER_ID = "ss-3d-buildings";

const styleCache = new Map<MapTheme, Promise<StyleSpecification>>();

function loadBaseStyle(theme: MapTheme): Promise<StyleSpecification> {
    let pending = styleCache.get(theme);
    if (!pending) {
        pending = fetch(STYLE_URLS[theme])
            .then((res) => {
                if (!res.ok) throw new Error(`Map style request failed: ${res.status}`);
                return res.json() as Promise<StyleSpecification>;
            })
            .catch((err) => {
                styleCache.delete(theme);
                throw err;
            });
        styleCache.set(theme, pending);
    }
    return pending;
}

try {
    void loadBaseStyle(localStorage.getItem("shopscout_map_theme") === "dark" ? "dark" : "light").catch(() => undefined);
} catch {
    void 0;
}

function liftToGray(value: string): string | null {
    let r: number, g: number, b: number, a = 1;
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
    const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(value);
    if (hex) {
        const h = hex[1].length === 3 ? hex[1].replace(/./g, "$&$&") : hex[1];
        r = parseInt(h.slice(0, 2), 16);
        g = parseInt(h.slice(2, 4), 16);
        b = parseInt(h.slice(4, 6), 16);
    } else if (rgb) {
        r = Number(rgb[1]);
        g = Number(rgb[2]);
        b = Number(rgb[3]);
        if (rgb[4] !== undefined) a = Number(rgb[4]);
    } else {
        return null;
    }
    const lift = (c: number) => Math.min(255, Math.round(34 + c * 0.85));
    return `rgba(${lift(r)}, ${lift(g)}, ${lift(b)}, ${a})`;
}

function liftColors(value: unknown): unknown {
    if (typeof value === "string") return liftToGray(value) ?? value;
    if (Array.isArray(value)) return value.map(liftColors);
    if (value && typeof value === "object") {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, liftColors(v)]));
    }
    return value;
}

function buildingsLayer(sourceId: string, theme: MapTheme): LayerSpecification {
    const height: ExpressionSpecification = ["coalesce", ["get", "height"], 8];
    const base: ExpressionSpecification = ["coalesce", ["get", "min_height"], 0];
    return {
        id: BUILDINGS_3D_LAYER_ID,
        type: "fill-extrusion",
        source: sourceId,
        "source-layer": "buildings",
        minzoom: 14,
        filter: [">=", ["coalesce", ["get", "layer"], 0], 0],
        paint: {
            "fill-extrusion-color": theme === "dark" ? "#5a5d63" : "#e6ddd0",
            "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 14, 0, 15.5, height],
            "fill-extrusion-base": ["interpolate", ["linear"], ["zoom"], 14, 0, 15.5, base],
            "fill-extrusion-opacity": 0.9,
        },
    };
}

const SKY: Record<MapTheme, SkySpecification> = {
    light: {
        "sky-color": "#dce8f2",
        "horizon-color": "#f1ede6",
        "fog-color": "#fbf8f3",
        "fog-ground-blend": 0.6,
        "horizon-fog-blend": 0.9,
        "sky-horizon-blend": 0.7,
    },
    dark: {
        "sky-color": "#232528",
        "horizon-color": "#34363a",
        "fog-color": "#2e2e2e",
        "fog-ground-blend": 0.6,
        "horizon-fog-blend": 0.9,
        "sky-horizon-blend": 0.7,
    },
};

function buildMapStyle(base: StyleSpecification, theme: MapTheme, threeD: boolean): StyleSpecification {
    let layers = base.layers.map((layer) => {
        if (theme !== "dark") return layer;
        if (layer.type !== "background" && layer.type !== "fill" && layer.type !== "line") return layer;
        return { ...layer, paint: liftColors(layer.paint) } as LayerSpecification;
    });

    if (threeD) {
        const vectorSourceId = Object.entries(base.sources).find(([, s]) => s.type === "vector")?.[0];
        if (vectorSourceId) {
            layers = layers.filter((l) => l.id !== "building" && l.id !== "building-top");
            const firstSymbol = layers.findIndex((l) => l.type === "symbol");
            const at = firstSymbol === -1 ? layers.length : firstSymbol;
            layers.splice(at, 0, buildingsLayer(vectorSourceId, theme));
        }
    }

    return { ...base, layers, sky: SKY[theme] };
}

export function useMapStyle(theme: MapTheme, threeD: boolean): StyleSpecification | string | null {
    const [loaded, setLoaded] = useState<{ theme: MapTheme; style: StyleSpecification | string } | null>(null);

    useEffect(() => {
        let cancelled = false;
        loadBaseStyle(theme).then(
            (style) => { if (!cancelled) setLoaded({ theme, style }); },
            (err) => {
                console.warn("Map style load failed:", err);
                if (!cancelled) setLoaded({ theme, style: STYLE_URLS[theme] });
            },
        );
        return () => { cancelled = true; };
    }, [theme]);

    return useMemo(() => {
        if (!loaded) return null;
        if (typeof loaded.style === "string") return loaded.style;
        return buildMapStyle(loaded.style, loaded.theme, threeD);
    }, [loaded, threeD]);
}
