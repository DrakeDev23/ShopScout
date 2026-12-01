import type { Feature, Polygon } from "geojson";
import type { LatLng } from "./types";

export function circlePolygon(center: LatLng, radiusM: number, steps = 64): Feature<Polygon> {
    const [lat, lng] = center;
    const dLat = radiusM / 111320;
    const dLng = radiusM / (111320 * Math.cos((lat * Math.PI) / 180));
    const ring: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * 2 * Math.PI;
        ring.push([lng + dLng * Math.cos(t), lat + dLat * Math.sin(t)]);
    }
    return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } };
}
