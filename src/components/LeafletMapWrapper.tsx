'use client';

import { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, Circle, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix Leaflet's default icons in Next.js
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface RacingLinePoint {
    x: number; // Longitude
    y: number; // Latitude
    timestamp: number;
    speed: number;
    throttle: number;
    brake: number;
    steeringWheelAngle: number;
    lapDistPct: number;
    lapNumber: number;
}

interface LeafletMapWrapperProps {
    racingLine: RacingLinePoint[];
    hoveredTimestamp?: number | null;
}

function MapBounds({ racingLine }: { racingLine: RacingLinePoint[] }) {
    const map = useMap();

    useEffect(() => {
        if (racingLine.length > 0) {
            const lats = racingLine.map(point => point.y);
            const lngs = racingLine.map(point => point.x);

            const bounds = L.latLngBounds([
                [Math.min(...lats), Math.min(...lngs)],
                [Math.max(...lats), Math.max(...lngs)]
            ]);

            map.fitBounds(bounds, { padding: [20, 20] });
        }
    }, [map, racingLine]);

    return null;
}

export default function LeafletMapWrapper({ racingLine, hoveredTimestamp }: LeafletMapWrapperProps) {
    if (racingLine.length === 0) {
        return (
            <div className="h-96 flex items-center justify-center text-slate-400 bg-slate-800/50 rounded-lg">
                <p>No racing line data available</p>
            </div>
        );
    }

    const coordinates: [number, number][] = racingLine.map(point => [point.y, point.x]);
    const centerLat = racingLine.reduce((sum, point) => sum + point.y, 0) / racingLine.length;
    const centerLng = racingLine.reduce((sum, point) => sum + point.x, 0) / racingLine.length;

    // Find start and end points
    const startPoint = racingLine[0];
    const endPoint = racingLine[racingLine.length - 1];

    // Find hovered point
    const hoveredPoint = hoveredTimestamp !== null && hoveredTimestamp !== undefined
        ? racingLine.find(p => Math.abs(p.timestamp - hoveredTimestamp) < 0.1)
        : null;

    // Calculate speed-based colors for segments
    const speedValues = racingLine.map(point => point.speed);
    const minSpeed = Math.min(...speedValues);
    const maxSpeed = Math.max(...speedValues);

    const getSpeedColor = (speed: number) => {
        const normalizedSpeed = (speed - minSpeed) / (maxSpeed - minSpeed);
        if (normalizedSpeed < 0.3) {
            const ratio = normalizedSpeed / 0.3;
            return `rgb(${255}, ${Math.round(255 * ratio)}, 0)`;
        } else if (normalizedSpeed < 0.7) {
            const ratio = (normalizedSpeed - 0.3) / 0.4;
            return `rgb(${Math.round(255 * (1 - ratio))}, 255, 0)`;
        } else {
            const ratio = (normalizedSpeed - 0.7) / 0.3;
            return `rgb(0, ${Math.round(255 * (1 - ratio))}, ${Math.round(255 * ratio)})`;
        }
    };

    // Create colored segments
    const coloredSegments = [];
    for (let i = 0; i < racingLine.length - 1; i++) {
        const currentPoint = racingLine[i];
        const nextPoint = racingLine[i + 1];
        coloredSegments.push({
            positions: [[currentPoint.y, currentPoint.x], [nextPoint.y, nextPoint.x]] as [number, number][],
            color: getSpeedColor(currentPoint.speed),
            weight: 4
        });
    }

    return (
        <div className="relative">
            <div className="h-96 rounded-lg overflow-hidden border border-slate-600">
                <MapContainer
                    center={[centerLat, centerLng]}
                    zoom={16}
                    style={{ height: '100%', width: '100%' }}
                    zoomControl={true}
                >
                    <TileLayer
                        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                        attribution='&copy; <a href="https://www.esri.com/">Esri</a> &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
                    />

                    {/* Racing line segments */}
                    {coloredSegments.map((segment, index) => (
                        <Polyline
                            key={index}
                            positions={segment.positions}
                            color={segment.color}
                            weight={segment.weight}
                            opacity={0.8}
                        />
                    ))}

                    {/* Start marker (green) */}
                    <Circle
                        center={[startPoint.y, startPoint.x]}
                        radius={3}
                        fillColor="#10b981"
                        color="#10b981"
                        weight={2}
                        fillOpacity={1}
                    />

                    {/* End marker (red) */}
                    <Circle
                        center={[endPoint.y, endPoint.x]}
                        radius={3}
                        fillColor="#ef4444"
                        color="#ef4444"
                        weight={2}
                        fillOpacity={1}
                    />

                    {/* Hover marker (blue) */}
                    {hoveredPoint && (
                        <Circle
                            center={[hoveredPoint.y, hoveredPoint.x]}
                            radius={5}
                            fillColor="#3b82f6"
                            color="#ffffff"
                            weight={3}
                            fillOpacity={1}
                        />
                    )}

                    <MapBounds racingLine={racingLine} />
                </MapContainer>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 text-sm text-slate-300">
                <div>
                    <p><strong>Total Points:</strong> {racingLine.length.toLocaleString()}</p>
                    <p><strong>Max Speed:</strong> {maxSpeed.toFixed(1)} mph</p>
                </div>
                <div className="text-right">
                    <p><strong>Track:</strong> GPS Coordinates</p>
                    <p><strong>Center:</strong> {centerLat.toFixed(6)}°, {centerLng.toFixed(6)}°</p>
                </div>
            </div>

            <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                <div className="flex items-center gap-2">
                    <span>🟢 Start</span>
                    <span>🔴 Finish</span>
                </div>
                <div className="flex items-center gap-2">
                    <span>Speed:</span>
                    <div className="flex items-center">
                        <div className="w-4 h-2 bg-gradient-to-r from-red-500 via-yellow-500 via-green-500 to-blue-500"></div>
                        <span className="ml-1">Slow → Fast</span>
                    </div>
                </div>
            </div>
        </div>
    );
} 