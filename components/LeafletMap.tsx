"use client";

import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { DemoResource } from "@/lib/types";

/** Coloured div-icon markers (no external image assets required). */
function icon(color: string) {
  return L.divIcon({
    className: "dr-marker",
    html: `<span style="display:block;width:18px;height:18px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4)"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -10],
  });
}

const COLORS: Record<DemoResource["type"], string> = {
  shelter: "#14B8A6",
  hospital: "#EF4444",
  fire: "#F59E0B",
  public: "#3B82F6",
};

export default function LeafletMap({ resources }: { resources: DemoResource[] }) {
  return (
    <MapContainer
      center={[28.61, 77.21]}
      zoom={11}
      style={{ height: 460, width: "100%" }}
      scrollWheelZoom
      aria-label="Demonstration emergency resource map"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {resources.map((r) => (
        <Marker key={r.id} position={[r.lat, r.lng]} icon={icon(COLORS[r.type])}>
          <Popup>
            <strong>{r.name}</strong>
            <br />
            {r.area}
            <br />
            <em>{r.note}</em>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
