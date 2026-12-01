import type { Shop, LatLng } from "./types";

export const SHOPS: Shop[] = [
    {
        id: 1, name: "Shoe Salon – SM Cebu", brand: "Nike · Adidas",
        lat: 10.31179, lng: 123.91867, price: "$$", rating: 4.6,
        distance: "0.4 km", stock: "Air Max 90 in stock",
        address: "SM City Cebu, North Reclamation, Cebu City",
        tags: ["shoes","sneakers","running","basketball","apparel"]
    },
    {
        id: 2, name: "Toby's Sports – Ayala", brand: "New Balance · ASICS",
        lat: 10.31810, lng: 123.90516, price: "$$$", rating: 4.8,
        distance: "0.7 km", stock: "Fresh Foam 1080 in stock",
        address: "Ayala Center Cebu, Cebu Business Park",
        tags: ["shoes","sneakers","running","sports"]
    },
    {
        id: 3, name: "Olympic Village – Carbon", brand: "Puma · Reebok",
        lat: 10.29204, lng: 123.89781, price: "$", rating: 4.2,
        distance: "1.1 km", stock: "RS-X in stock",
        address: "Carbon Market Area, Cebu City",
        tags: ["shoes","sneakers","sports","apparel"]
    },
    {
        id: 4, name: "ROX – Fuente Osmeña", brand: "Hoka · Salomon",
        lat: 10.31029, lng: 123.89365, price: "$$$", rating: 4.7,
        distance: "1.4 km", stock: "Speedgoat 5 in stock",
        address: "Fuente Osmeña Circle, Cebu City",
        tags: ["shoes","running","trail","hiking","outdoor"]
    },
    {
        id: 5, name: "Landmark Shoes – IT Park", brand: "Vans · Converse",
        lat: 10.33080, lng: 123.90683, price: "$$", rating: 4.3,
        distance: "1.8 km", stock: "Old Skool in stock",
        address: "Cebu IT Park, Apas, Cebu City",
        tags: ["shoes","sneakers","skate","canvas"]
    },
    {
        id: 6, name: "Vincci – Robinsons Galleria", brand: "Steve Madden · Skechers",
        lat: 10.30405, lng: 123.91122, price: "$$", rating: 4.0,
        distance: "2.1 km", stock: "D'Lites in stock",
        address: "Robinsons Galleria, General Maxilom Ave. Extension, Cebu City",
        tags: ["shoes","sneakers","heels","sandals","boots"]
    },
];

export const CEBU_CENTER: LatLng = [10.3157, 123.8854];