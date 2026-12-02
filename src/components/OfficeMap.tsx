"use client";

import React, { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

interface OfficeMapProps {
  officeLat: number;
  officeLng: number;
  radiusMeters: number;
  userLat?: number | null;
  userLng?: number | null;
  withinRadius?: boolean;
  heightClass?: string;
  onPickLocation?: (lat: number, lng: number) => void;
}

/**
 * Peta interaktif Leaflet untuk menampilkan titik kantor, lingkaran radius geofencing,
 * dan posisi GPS pegawai secara minimalis tanpa ikon marker eksternal.
 */
export function OfficeMap({
  officeLat,
  officeLng,
  radiusMeters,
  userLat,
  userLng,
  withinRadius = true,
  heightClass = "h-60",
  onPickLocation,
}: OfficeMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerGroupRef = useRef<import("leaflet").LayerGroup | null>(null);
  const pickHandlerRef = useRef(onPickLocation);

  useEffect(() => {
    pickHandlerRef.current = onPickLocation;
  }, [onPickLocation]);

  useEffect(() => {
    let active = true;

    async function setupOrUpdateMap() {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current) return;

      if (!mapRef.current) {
        const map = L.map(containerRef.current, {
          center: [officeLat, officeLng],
          zoom: 17,
          zoomControl: true,
          attributionControl: false,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
        }).addTo(map);

        map.on("click", (e: import("leaflet").LeafletMouseEvent) => {
          if (pickHandlerRef.current) {
            pickHandlerRef.current(
              Number(e.latlng.lat.toFixed(6)),
              Number(e.latlng.lng.toFixed(6))
            );
          }
        });

        mapRef.current = map;
        layerGroupRef.current = L.layerGroup().addTo(map);
      }

      const map = mapRef.current;
      const group = layerGroupRef.current;
      if (!map || !group) return;

      group.clearLayers();

      // Lingkaran batas radius kantor
      const circle = L.circle([officeLat, officeLng], {
        radius: Math.max(10, radiusMeters),
        color: "#059669",
        weight: 1.5,
        fillColor: "#10B981",
        fillOpacity: 0.12,
      });
      circle.addTo(group);

      // Titik pusat kantor
      L.circleMarker([officeLat, officeLng], {
        radius: 6,
        color: "#FFFFFF",
        weight: 2,
        fillColor: "#059669",
        fillOpacity: 1,
      })
        .bindTooltip("Titik Kantor", { direction: "top" })
        .addTo(group);

      if (
        typeof userLat === "number" &&
        typeof userLng === "number" &&
        Number.isFinite(userLat) &&
        Number.isFinite(userLng)
      ) {
        L.circleMarker([userLat, userLng], {
          radius: 7,
          color: "#FFFFFF",
          weight: 2,
          fillColor: withinRadius ? "#0284C7" : "#DC2626",
          fillOpacity: 1,
        })
          .bindTooltip("Posisi Anda", { direction: "top" })
          .addTo(group);

        const bounds = L.latLngBounds([
          [officeLat, officeLng],
          [userLat, userLng],
        ]).pad(0.35);
        map.fitBounds(bounds, { maxZoom: 17 });
      } else {
        map.setView([officeLat, officeLng], 17);
      }
    }

    setupOrUpdateMap();

    return () => {
      active = false;
    };
  }, [officeLat, officeLng, radiusMeters, userLat, userLng, withinRadius]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] overflow-hidden ${
        onPickLocation ? "cursor-crosshair" : ""
      }`}
    />
  );
}
