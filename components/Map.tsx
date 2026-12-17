"use client";
import { useEffect, useRef } from "react";
export default function Map({
  places,
}: {
  places: { id: string; lat: number; lng: number; name: string }[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let stale = false,
      map: import("leaflet").Map | undefined;
    import("leaflet").then((L) => {
      if (stale || !ref.current) return;
      map = L.map(ref.current).setView([-39, -64], 4);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      for (const p of places) {
        const a = document.createElement("a");
        a.href = "/archivo/" + p.id;
        a.textContent = p.name;
        L.circleMarker([p.lat, p.lng], {
          color: "#9a1525",
          fillOpacity: 0.65,
          radius: 9,
        })
          .addTo(map)
          .bindPopup(a);
      }
      if (places.length)
        map.fitBounds(
          places.map((p) => [p.lat, p.lng] as [number, number]),
          { maxZoom: 12, padding: [25, 25] },
        );
    });
    return () => {
      stale = true;
      map?.remove();
    };
  }, [places]);
  return (
    <div aria-label="Mapa de ubicaciones públicas" className="map" ref={ref} />
  );
}
