'use client';

import { useEffect, useRef } from 'react';

interface RacingLinePoint {
    x: number;
    y: number;
    timestamp: number;
    speed: number;
    throttle: number;
    brake: number;
    lapDistPct: number;
    lapNumber: number;
}

interface RacingLineVisualizationProps {
    racingLine: RacingLinePoint[];
    hoveredTimestamp?: number | null;
}

export default function RacingLineVisualization({ racingLine, hoveredTimestamp }: RacingLineVisualizationProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (!canvasRef.current || racingLine.length === 0) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Set canvas size
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * window.devicePixelRatio;
        canvas.height = rect.height * window.devicePixelRatio;
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

        // Clear canvas
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, rect.width, rect.height);

        // Find min/max values for normalization
        const xValues = racingLine.map(point => point.x);
        const yValues = racingLine.map(point => point.y);
        const speedValues = racingLine.map(point => point.speed);

        const minX = Math.min(...xValues);
        const maxX = Math.max(...xValues);
        const minY = Math.min(...yValues);
        const maxY = Math.max(...yValues);
        const minSpeed = Math.min(...speedValues);
        const maxSpeed = Math.max(...speedValues);

        // Add padding
        const padding = 40;
        const drawWidth = rect.width - 2 * padding;
        const drawHeight = rect.height - 2 * padding;

        // Normalize coordinates
        const normalizeX = (x: number) => padding + ((x - minX) / (maxX - minX)) * drawWidth;
        const normalizeY = (y: number) => padding + ((y - minY) / (maxY - minY)) * drawHeight;

        // Function to get color based on speed
        const getSpeedColor = (speed: number) => {
            const normalizedSpeed = (speed - minSpeed) / (maxSpeed - minSpeed);

            if (normalizedSpeed < 0.3) {
                // Red to Yellow (slow)
                const ratio = normalizedSpeed / 0.3;
                return `rgb(${255}, ${Math.round(255 * ratio)}, 0)`;
            } else if (normalizedSpeed < 0.7) {
                // Yellow to Green (medium)
                const ratio = (normalizedSpeed - 0.3) / 0.4;
                return `rgb(${Math.round(255 * (1 - ratio))}, 255, 0)`;
            } else {
                // Green to Blue (fast)
                const ratio = (normalizedSpeed - 0.7) / 0.3;
                return `rgb(0, ${Math.round(255 * (1 - ratio))}, ${Math.round(255 * ratio)})`;
            }
        };

        // Draw racing line
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let i = 0; i < racingLine.length - 1; i++) {
            const currentPoint = racingLine[i];
            const nextPoint = racingLine[i + 1];

            if (currentPoint && nextPoint) {
                const x1 = normalizeX(currentPoint.x);
                const y1 = normalizeY(currentPoint.y);
                const x2 = normalizeX(nextPoint.x);
                const y2 = normalizeY(nextPoint.y);

                ctx.strokeStyle = getSpeedColor(currentPoint.speed);
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
            }
        }

        // Draw start/finish markers
        if (racingLine.length > 0) {
            const startPoint = racingLine[0];
            const endPoint = racingLine[racingLine.length - 1];

            // Start marker (green)
            ctx.fillStyle = '#10b981';
            ctx.beginPath();
            ctx.arc(normalizeX(startPoint.x), normalizeY(startPoint.y), 6, 0, 2 * Math.PI);
            ctx.fill();

            // End marker (red)
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(normalizeX(endPoint.x), normalizeY(endPoint.y), 6, 0, 2 * Math.PI);
            ctx.fill();
        }

        // Draw hover marker if hoveredTimestamp is set
        if (hoveredTimestamp !== null && hoveredTimestamp !== undefined && racingLine.length > 0) {
            const hoveredPoint = racingLine.find(p => Math.abs(p.timestamp - hoveredTimestamp) < 0.1);

            if (hoveredPoint) {
                const markerX = normalizeX(hoveredPoint.x);
                const markerY = normalizeY(hoveredPoint.y);

                // Draw pulsing marker
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(markerX, markerY, 8, 0, 2 * Math.PI);
                ctx.fill();

                ctx.fillStyle = '#3b82f6';
                ctx.beginPath();
                ctx.arc(markerX, markerY, 5, 0, 2 * Math.PI);
                ctx.fill();

                // Draw crosshair
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(markerX - 12, markerY);
                ctx.lineTo(markerX + 12, markerY);
                ctx.moveTo(markerX, markerY - 12);
                ctx.lineTo(markerX, markerY + 12);
                ctx.stroke();
            }
        }

        // Draw legend
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px system-ui';
        ctx.fillText('🟢 Start', 10, rect.height - 30);
        ctx.fillText('🔴 Finish', 10, rect.height - 15);

        // Speed legend
        const legendX = rect.width - 120;
        ctx.fillText('Speed:', legendX, rect.height - 45);

        // Speed color gradient legend
        const gradientWidth = 80;
        const gradientHeight = 8;
        const gradientY = rect.height - 35;

        for (let i = 0; i < gradientWidth; i++) {
            const ratio = i / gradientWidth;
            ctx.strokeStyle = getSpeedColor(minSpeed + ratio * (maxSpeed - minSpeed));
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(legendX + i, gradientY);
            ctx.lineTo(legendX + i, gradientY + gradientHeight);
            ctx.stroke();
        }

        ctx.fillStyle = '#ffffff';
        ctx.font = '10px system-ui';
        ctx.fillText('Slow', legendX, gradientY + gradientHeight + 12);
        ctx.fillText('Fast', legendX + gradientWidth - 20, gradientY + gradientHeight + 12);

    }, [racingLine, hoveredTimestamp]);

    if (racingLine.length === 0) {
        return (
            <div className="h-64 flex items-center justify-center text-slate-400 bg-slate-800/50 rounded-lg">
                <p>No racing line data available</p>
            </div>
        );
    }

    return (
        <div className="relative">
            <canvas
                ref={canvasRef}
                className="w-full h-64 bg-slate-800 rounded-lg border border-slate-600"
                style={{ width: '100%', height: '400px' }}
            />
            <div className="mt-4 text-sm text-slate-300">
                <p><strong>Total Points:</strong> {racingLine.length.toLocaleString()}</p>
                <p><strong>Max Speed:</strong> {Math.max(...racingLine.map(p => p.speed)).toFixed(1)} mph</p>
            </div>
        </div>
    );
} 