import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CompostPartner, Donation, DonationStatus, NgoSpot, UserAccount } from '../shared/types';

export interface LeafletMapProps {
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  donations?: Donation[];
  riders?: UserAccount[];
  ngoSpots?: NgoSpot[];
  compostPartners?: CompostPartner[];
  showHeatmap?: boolean;
  highlightDonationId?: string | null;
  onSelectDonation?: (donationId: string) => void;
  ariaLabel?: string;
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  center = [12.961, 77.624],
  zoom = 12,
  heightClass = 'h-80',
  donations = [],
  riders = [],
  ngoSpots = [],
  compostPartners = [],
  showHeatmap = false,
  highlightDonationId = null,
  onSelectDonation,
  ariaLabel = 'AnnaDaan Rush Live City Map',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && containerRef.current
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();

    // Render NGO Hunger Spots
    for (const spot of ngoSpots) {
      const needColor = spot.needLevel >= 5 ? '#A21CAF' : spot.needLevel >= 4 ? '#9333EA' : '#5B21B6';

      if (showHeatmap) {
        L.circle([spot.lat, spot.lng], {
          radius: 500 + spot.needLevel * 180,
          color: needColor,
          fillColor: needColor,
          fillOpacity: 0.22,
          weight: 1,
        }).addTo(group);
      }

      const marker = L.circleMarker([spot.lat, spot.lng], {
        radius: 9,
        color: '#FFFFFF',
        weight: 2,
        fillColor: needColor,
        fillOpacity: 0.95,
      });

      marker.bindPopup(
        `<div style="font-family:sans-serif;min-width:170px;">
          <strong style="color:#1D1530;">${spot.name}</strong><br/>
          <span style="font-size:12px;color:#5C5272;">${spot.category} · Need ${spot.needLevel}/5</span><br/>
          <span style="font-size:12px;color:#6D28D9;">Space: ${spot.currentOccupancy}/${spot.capacityMeals} meals</span>
        </div>`
      );
      marker.addTo(group);
    }

    // Render Compost Partners
    for (const partner of compostPartners) {
      const marker = L.circleMarker([partner.lat, partner.lng], {
        radius: 7,
        color: '#FFFFFF',
        weight: 2,
        fillColor: '#7C3AED',
        fillOpacity: 0.9,
      });
      marker.bindPopup(`<strong>${partner.name}</strong><br/><span style="font-size:12px;">${partner.type}</span>`);
      marker.addTo(group);
    }

    // Render Online Riders
    for (const rider of riders) {
      if (!rider.isOnline) continue;
      const marker = L.circleMarker([rider.lat, rider.lng], {
        radius: 7,
        color: '#FFFFFF',
        weight: 2,
        fillColor: '#4F46E5',
        fillOpacity: 0.95,
      });
      marker.bindPopup(
        `<div style="font-family:sans-serif;">
          <strong>${rider.name}</strong><br/>
          <span style="font-size:12px;color:#5C5272;">${rider.vehicleType} · Bag ${rider.capacityKg} kg</span><br/>
          <span style="font-size:12px;color:#4F46E5;">${rider.badge} Badge · ${rider.points} pts</span>
        </div>`
      );
      marker.addTo(group);
    }

    // Render Donations + Radius Circles & Routes
    for (const don of donations) {
      const isActive =
        don.status === DonationStatus.DISPATCHING ||
        don.status === DonationStatus.ACCEPTED ||
        don.status === DonationStatus.PICKED_UP;

      if (showHeatmap || isActive) {
        L.circle([don.lat, don.lng], {
          radius: (don.currentRadiusKm || 1) * 1000,
          color: '#9333EA',
          fillColor: '#D8B4FE',
          fillOpacity: showHeatmap ? 0.16 : 0.1,
          dashArray: '4 4',
          weight: 1.2,
        }).addTo(group);
      }

      const isHighlighted = highlightDonationId === don.id;
      const marker = L.circleMarker([don.lat, don.lng], {
        radius: isHighlighted ? 11 : 8,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: isActive ? '#9333EA' : '#5B21B6',
        fillOpacity: 0.95,
      });

      marker.bindPopup(
        `<div style="font-family:sans-serif;min-width:180px;">
          <strong>${don.foodTitle}</strong><br/>
          <span style="font-size:12px;color:#5C5272;">${don.donorOrg} · ${don.quantityKg} kg (${don.platesEstimate} plates)</span><br/>
          <span style="font-size:12px;color:#7E22CE;">Range: ${don.currentRadiusKm} km · ${don.status}</span>
        </div>`
      );

      if (onSelectDonation) {
        marker.on('click', () => onSelectDonation(don.id));
      }
      marker.addTo(group);

      // Draw line from pickup to target NGO if active or highlighted
      if ((isActive || isHighlighted) && don.targetNgoId) {
        const ngo = ngoSpots.find((s) => s.id === don.targetNgoId);
        if (ngo) {
          L.polyline(
            [
              [don.lat, don.lng],
              [ngo.lat, ngo.lng],
            ],
            {
              color: '#6D28D9',
              weight: 2.5,
              dashArray: '6 4',
              opacity: 0.8,
            }
          ).addTo(group);
        }
      }
    }
  }, [donations, riders, ngoSpots, compostPartners, showHeatmap, highlightDonationId, onSelectDonation]);

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-violet-200/80 bg-violet-50/40">
      <div
        ref={containerRef}
        aria-label={ariaLabel}
        className={`w-full ${heightClass}`}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-violet-200/70 bg-white px-3.5 py-2 text-[11px] text-[#5C5272]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full bg-purple-600" aria-hidden="true" />
            Food Pickup
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" aria-hidden="true" />
            Rider Online
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full bg-fuchsia-700" aria-hidden="true" />
            Urgent Shelter
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-800" aria-hidden="true" />
            Shelter / Route
          </span>
        </div>
        <span className="font-mono text-[11px] text-[#5C5272] whitespace-nowrap">Leaflet · OSM</span>
      </div>
    </div>
  );
};
