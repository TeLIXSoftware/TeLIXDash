'use client';

import dynamic from 'next/dynamic';

// Create a client-only wrapper for the map
const LeafletMap = dynamic(() => import('./LeafletMapWrapper'), {
    ssr: false,
    loading: () => (
        <div className="h-96 flex items-center justify-center text-slate-400 bg-slate-800/50 rounded-lg">
            <p>Loading map...</p>
        </div>
    )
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

interface SatelliteRacingLineVisualizationProps {
    racingLine: RacingLinePoint[];
    hoveredTimestamp?: number | null;
}

export default function SatelliteRacingLineVisualization({ racingLine, hoveredTimestamp }: SatelliteRacingLineVisualizationProps) {
    return <LeafletMap racingLine={racingLine} hoveredTimestamp={hoveredTimestamp} />;
} 