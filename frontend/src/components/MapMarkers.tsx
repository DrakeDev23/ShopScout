import { useState } from "react";
import { Marker, Popup } from "react-map-gl/maplibre";
import { shopPinUrl } from "./mapIcons";
import type { Shop } from "./types";

interface MapMarkersProps {
    shops: Shop[];
    selected: number | null;
    pinnedId?: number | null;
    isAuthenticated?: boolean;
    onSelect: (id: number) => void;
}

export function MapMarkers({
    shops,
    selected,
    pinnedId,
    isAuthenticated = true,
    onSelect,
}: MapMarkersProps) {
    const [popupId, setPopupId] = useState<number | null>(null);
    const popupShop = isAuthenticated ? shops.find((s) => s.id === popupId) : undefined;

    return (
        <>
            {shops.map((shop) => {
                const active = selected === shop.id || pinnedId === shop.id;
                return (
                    <Marker
                        key={shop.id}
                        longitude={shop.lng}
                        latitude={shop.lat}
                        anchor="bottom"
                        offset={[0, 2]}
                        style={{ cursor: "pointer" }}
                        onClick={(e) => {
                            e.originalEvent.stopPropagation();
                            onSelect(shop.id);
                            if (isAuthenticated) setPopupId(shop.id);
                        }}
                    >
                        <div className="ss-pin-bounce">
                            <img src={shopPinUrl(active)} width={38} height={52} alt={shop.name} style={{ display: "block" }} />
                        </div>
                    </Marker>
                );
            })}

            {popupShop && (
                <Popup
                    key={popupShop.id}
                    longitude={popupShop.lng}
                    latitude={popupShop.lat}
                    anchor="bottom"
                    offset={54}
                    maxWidth="280px"
                    focusAfterOpen={false}
                    onClose={() => setPopupId(null)}
                >
                    <div style={{ fontFamily: "var(--ss-font)", wordSpacing: "normal", minWidth: "120px" }}>
                        <strong className="block text-sm font-semibold text-[#111827]">{popupShop.name}</strong>
                        {pinnedId === popupShop.id && (
                            <span className="mt-1 inline-flex items-center rounded-full bg-[#E2542D] px-2 py-0.5 text-[10px] font-semibold text-white">
                                Pinned
                            </span>
                        )}
                        <span className="mt-0.5 block text-[11px] text-[#5B6472]">{popupShop.brand}</span>
                    </div>
                </Popup>
            )}
        </>
    );
}
