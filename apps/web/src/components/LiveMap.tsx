import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { GeoPoint } from "../types";

interface LiveMapProps {
  origin: GeoPoint | null;
  destination: GeoPoint | null;
  rider: GeoPoint | null;
  /** Height in px for the map element. Defaults to 320. */
  height?: number;
}

const markerIcon = (emoji: string, size: number) =>
  L.divIcon({
    className: "live-marker-wrap",
    html: `<div class="live-marker live-marker--${emoji === "🛵" ? "rider" : emoji === "🏪" ? "origin" : "dest"}">${emoji}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });

export function LiveMap({ origin, destination, rider, height = 320 }: LiveMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const riderMarkerRef = useRef<L.Marker | null>(null);
  const stopPointsRef = useRef<{ origin?: L.Marker; dest?: L.Marker }>({});
  const routeRef = useRef<L.Polyline | null>(null);

  // Create the map once.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const map = L.map(el, { zoomControl: true, attributionControl: true });
    map.setView([23.03, 72.58], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);
    mapRef.current = map;
    const t = window.setTimeout(() => map.invalidateSize(), 60);
    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
      riderMarkerRef.current = null;
      stopPointsRef.current = {};
      routeRef.current = null;
    };
  }, []);

  // Origin / destination markers + dashed route line.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const stops = stopPointsRef.current;
    stops.origin?.remove();
    stops.dest?.remove();
    routeRef.current?.remove();
    stops.origin = undefined;
    stops.dest = undefined;
    routeRef.current = null;

    const points: L.LatLngExpression[] = [];
    if (origin) {
      stops.origin = L.marker([origin.lat, origin.lng], { icon: markerIcon("🏪", 36) }).addTo(map);
      points.push([origin.lat, origin.lng]);
    }
    if (destination) {
      stops.dest = L.marker([destination.lat, destination.lng], {
        icon: markerIcon("🏠", 36)
      }).addTo(map);
      points.push([destination.lat, destination.lng]);
    }
    if (points.length >= 2) {
      routeRef.current = L.polyline(points, {
        color: "#f43f5e",
        weight: 3,
        dashArray: "6 8",
        opacity: 0.7
      }).addTo(map);
      map.fitBounds(L.latLngBounds(points), { padding: [44, 44], maxZoom: 15 });
    } else if (points.length === 1) {
      map.setView(points[0], 14);
    }
  }, [origin, destination]);

  // Live rider marker.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!rider || rider.lat == null || rider.lng == null) {
      riderMarkerRef.current?.remove();
      riderMarkerRef.current = null;
      return;
    }
    const point: L.LatLngExpression = [rider.lat, rider.lng];
    if (riderMarkerRef.current) {
      riderMarkerRef.current.setLatLng(point);
    } else {
      riderMarkerRef.current = L.marker(point, {
        icon: markerIcon("🛵", 42),
        zIndexOffset: 1000
      }).addTo(map);
    }
  }, [rider]);

  return <div ref={containerRef} className="live-map" style={{ height }} />;
}