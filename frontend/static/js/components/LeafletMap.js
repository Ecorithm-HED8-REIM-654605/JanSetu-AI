// Interactive GIS Map & Location Picker using Leaflet + OpenStreetMap

import { html } from "../api.js";

const { useEffect, useRef } = window.React;

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function makePinIcon(color, label) {
  return window.L.divIcon({
    className: "custom-div-pin",
    html: `<div style="width:26px;height:26px;border-radius:50%;background:${color};border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:700;">${escapeHtml(label)}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14],
  });
}

function makeProposalIcon() {
  return window.L.divIcon({
    className: "custom-div-pin",
    html: `<div style="width:28px;height:28px;border-radius:6px;background:#133A2A;border:2px solid #A7F3D0;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#A7F3D0;font-size:13px;font-weight:800;">✦</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

export function InteractiveGISMap({
  reports = [],
  clusters = [],
  proposals = [],
  layers = { reports: true, clusters: true, proposals: true },
  heightClass = "h-[500px]",
  onInspectReport,
  onNavigateProjects,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    window.__jansetuInspectReport = (id) => {
      if (onInspectReport) onInspectReport(id);
    };
    window.__jansetuGoProjects = () => {
      if (onNavigateProjects) onNavigateProjects();
    };
    return () => {
      delete window.__jansetuInspectReport;
      delete window.__jansetuGoProjects;
    };
  }, [onInspectReport, onNavigateProjects]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const L = window.L;
    const map = L.map(containerRef.current, {
      center: [28.6139, 77.209],
      zoom: 11,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const L = window.L;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds = [];

    if (layers.clusters) {
      clusters.forEach((cl) => {
        const lat = Number(cl.centroid_lat);
        const lng = Number(cl.centroid_lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const score = cl.climate_equity?.overall_score || 50;
        const color = score >= 75 ? "#991B1B" : score >= 60 ? "#B45309" : "#156570";
        const circle = L.circle([lat, lng], {
          radius: 420 + Number(cl.report_count || 1) * 180,
          color,
          weight: 2,
          fillColor: color,
          fillOpacity: 0.14,
        });
        circle.bindPopup(`
          <div style="min-width:220px;">
            <div style="font-size:11px;font-weight:700;color:${color};text-transform:uppercase;margin-bottom:4px;">
              AI Complaint Cluster · ${escapeHtml(cl.cluster_code)}
            </div>
            <div style="font-size:13px;font-weight:700;color:#133A2A;margin-bottom:4px;">${escapeHtml(cl.cluster_name)}</div>
            <div style="font-size:12px;color:#4A5550;margin-bottom:6px;">${escapeHtml(cl.explainability_summary)}</div>
            <div style="font-size:12px;display:flex;justify-content:space-between;border-top:1px solid #E3DFD5;padding-top:6px;">
              <span>Supporting reports: <strong>${cl.report_count}</strong></span>
              <span>Equity Score: <strong>${score}</strong></span>
            </div>
          </div>
        `);
        circle.addTo(group);
        bounds.push([lat, lng]);
      });
    }

    if (layers.reports) {
      reports.forEach((rep) => {
        const lat = Number(rep.location?.latitude);
        const lng = Number(rep.location?.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const score = rep.climate_equity?.overall_score ?? "—";
        const tier = rep.climate_equity?.priority_tier ?? "Moderate";
        const clusterCount = rep.cluster?.report_count || 1;
        const demoNote = rep.is_demonstration
          ? `<span style="display:inline-block;background:#EDE9DF;color:#444;padding:1px 6px;border-radius:3px;font-size:10px;margin-bottom:4px;">Seeded Demonstration Data</span>`
          : `<span style="display:inline-block;background:#E5EFEA;color:#133A2A;padding:1px 6px;border-radius:3px;font-size:10px;margin-bottom:4px;">Citizen Report</span>`;
        const propLine = rep.linked_proposal
          ? `<div style="font-size:11px;color:#1E6B4B;margin-top:4px;">Proposed Action: <strong>${escapeHtml(rep.linked_proposal.title)}</strong></div>`
          : "";

        const marker = L.marker([lat, lng], {
          icon: makePinIcon(rep.category_color || "#1E6B4B", String(Math.round(Number(score) || 0))),
        });
        marker.bindPopup(`
          <div style="min-width:235px;max-width:270px;">
            ${demoNote}
            <div style="font-size:13px;font-weight:700;color:#133A2A;line-height:1.3;margin-bottom:4px;">${escapeHtml(rep.title)}</div>
            <div style="font-size:11.5px;color:#4A5550;margin-bottom:6px;">${escapeHtml(rep.description.slice(0, 120))}${rep.description.length > 120 ? "..." : ""}</div>
            <div style="font-size:11px;color:#333;display:grid;grid-template-columns:1fr 1fr;gap:4px;border-top:1px solid #E3DFD5;padding-top:6px;">
              <div><strong>Equity:</strong> ${score}/100 (${escapeHtml(tier)})</div>
              <div><strong>Status:</strong> ${escapeHtml(rep.status)}</div>
              <div><strong>Cluster:</strong> ${clusterCount} report(s)</div>
              <div><strong>Endorsed:</strong> ${rep.support_count}</div>
            </div>
            ${propLine}
            <div style="margin-top:8px;">
              <button onclick="window.__jansetuInspectReport(${rep.id})" style="background:#133A2A;color:#fff;border:none;padding:5px 10px;border-radius:4px;font-size:11.5px;font-weight:600;cursor:pointer;width:100%;">
                Inspect Breakdown &amp; History
              </button>
            </div>
          </div>
        `);
        marker.addTo(group);
        bounds.push([lat, lng]);
      });
    }

    if (layers.proposals) {
      proposals.forEach((prop) => {
        const lat = Number(prop.latitude);
        const lng = Number(prop.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const marker = L.marker([lat, lng], { icon: makeProposalIcon() });
        marker.bindPopup(`
          <div style="min-width:230px;">
            <div style="font-size:10.5px;font-weight:700;color:#1E6B4B;text-transform:uppercase;margin-bottom:3px;">
              Restoration Proposal · ${escapeHtml(prop.intervention_type)}
            </div>
            <div style="font-size:13px;font-weight:700;color:#133A2A;margin-bottom:4px;">${escapeHtml(prop.title)}</div>
            <div style="font-size:11.5px;color:#4A5550;margin-bottom:6px;">${escapeHtml(prop.problem_addressed)}</div>
            <div style="font-size:11.5px;display:flex;justify-content:space-between;border-top:1px solid #E3DFD5;padding-top:6px;margin-bottom:8px;">
              <span>Stage: <strong>${escapeHtml(prop.status)}</strong></span>
              <span>Votes: <strong>${prop.vote_count}</strong></span>
            </div>
            <button onclick="window.__jansetuGoProjects()" style="background:#1E6B4B;color:#fff;border:none;padding:5px 10px;border-radius:4px;font-size:11.5px;font-weight:600;cursor:pointer;width:100%;">
              Explore &amp; Vote on Proposal
            </button>
          </div>
        `);
        marker.addTo(group);
        bounds.push([lat, lng]);
      });
    }

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    }
  }, [reports, clusters, proposals, layers]);

  return html`<div ref=${containerRef} className=${`jansetu-leaflet-map w-full ${heightClass} rounded-md border border-ivory-300`} />`;
}

export function LocationPickerMap({ latitude, longitude, onPick }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const L = window.L;
    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 12,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    const marker = L.marker([latitude, longitude], {
      icon: makePinIcon("#133A2A", "PIN"),
      draggable: true,
    }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      onPick(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)), "manual_map");
    });

    map.on("click", (e) => {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)), "manual_map");
    });

    mapRef.current = map;
    markerRef.current = marker;
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.panTo([latitude, longitude], { animate: false });
    }
  }, [latitude, longitude]);

  return html`<div ref=${containerRef} className="jansetu-leaflet-map w-full h-64 rounded-md border border-ivory-300" />`;
}
