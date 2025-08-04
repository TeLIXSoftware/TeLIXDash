'use client';

import { useEffect, useRef, useState } from 'react';

interface RacingLinePoint {
    x: number;
    y: number;
    timestamp: number;
    speed: number;
    throttle: number;
    brake: number;
    steeringWheelAngle: number;
    lapDistPct: number;
    lapNumber: number;
}

interface TelemetryGraphsProps {
    racingLine: RacingLinePoint[];
    onHover?: (timestamp: number | null) => void;
    hoveredTimestamp?: number | null;
}

export default function TelemetryGraphs({ racingLine, onHover, hoveredTimestamp }: TelemetryGraphsProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [hoveredPoint, setHoveredPoint] = useState<{ timestamp: number; x: number; y: number } | null>(null);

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

        // Graph dimensions
        const graphHeight = (rect.height - 60) / 4; // 4 graphs with margins
        const graphWidth = rect.width - 120; // Leave space for labels
        const leftMargin = 80;
        const topMargin = 20;

        // Data preparation
        const timestamps = racingLine.map(p => p.timestamp);
        const minTime = Math.min(...timestamps);
        const maxTime = Math.max(...timestamps);
        const timeRange = maxTime - minTime;

        const normalizeX = (timestamp: number) => leftMargin + ((timestamp - minTime) / timeRange) * graphWidth;

        // Graph data
        const graphs = [
            {
                label: 'Speed (mph)',
                data: racingLine.map(p => p.speed),
                color: '#3b82f6',
                min: 0,
                max: Math.max(...racingLine.map(p => p.speed)) * 1.1
            },
            {
                label: 'Throttle (%)',
                data: racingLine.map(p => p.throttle),
                color: '#10b981',
                min: 0,
                max: 100
            },
            {
                label: 'Brake (%)',
                data: racingLine.map(p => p.brake),
                color: '#ef4444',
                min: 0,
                max: 100
            },
            {
                label: 'Steering (°)',
                data: racingLine.map(p => p.steeringWheelAngle),
                color: '#f59e0b',
                min: -180,
                max: 180
            }
        ];

        // Draw graphs
        graphs.forEach((graph, index) => {
            const graphY = topMargin + index * (graphHeight + 15);
            const normalizeY = (value: number) => graphY + graphHeight - ((value - graph.min) / (graph.max - graph.min)) * graphHeight;

            // Draw background
            ctx.fillStyle = '#334155';
            ctx.fillRect(leftMargin, graphY, graphWidth, graphHeight);

            // Draw grid lines
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1;

            // Horizontal grid lines
            for (let i = 0; i <= 4; i++) {
                const y = graphY + (i * graphHeight / 4);
                ctx.beginPath();
                ctx.moveTo(leftMargin, y);
                ctx.lineTo(leftMargin + graphWidth, y);
                ctx.stroke();
            }

            // Vertical grid lines (every 5 seconds)
            const timeStep = 5; // seconds
            const numSteps = Math.ceil(timeRange / timeStep);
            for (let i = 0; i <= numSteps; i++) {
                const time = minTime + i * timeStep;
                const x = normalizeX(time);
                if (x >= leftMargin && x <= leftMargin + graphWidth) {
                    ctx.beginPath();
                    ctx.moveTo(x, graphY);
                    ctx.lineTo(x, graphY + graphHeight);
                    ctx.stroke();
                }
            }

            // Draw data line
            ctx.strokeStyle = graph.color;
            ctx.lineWidth = 2;
            ctx.beginPath();

            for (let i = 0; i < racingLine.length; i++) {
                const x = normalizeX(racingLine[i].timestamp);
                const y = normalizeY(graph.data[i]);

                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            }
            ctx.stroke();

            // Draw hover marker if hoveredTimestamp is set
            if (hoveredTimestamp !== null && hoveredTimestamp !== undefined) {
                const hoverX = normalizeX(hoveredTimestamp);
                const pointIndex = racingLine.findIndex(p => Math.abs(p.timestamp - hoveredTimestamp) < 0.1);

                if (pointIndex !== -1) {
                    const hoverY = normalizeY(graph.data[pointIndex]);

                    // Draw vertical line
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 1;
                    ctx.setLineDash([2, 2]);
                    ctx.beginPath();
                    ctx.moveTo(hoverX, graphY);
                    ctx.lineTo(hoverX, graphY + graphHeight);
                    ctx.stroke();
                    ctx.setLineDash([]);

                    // Draw point
                    ctx.fillStyle = graph.color;
                    ctx.beginPath();
                    ctx.arc(hoverX, hoverY, 4, 0, 2 * Math.PI);
                    ctx.fill();

                    // Draw value label
                    ctx.fillStyle = '#ffffff';
                    ctx.font = '12px system-ui';
                    ctx.fillText(graph.data[pointIndex].toFixed(1), hoverX + 5, hoverY - 5);
                }
            }

            // Draw labels
            ctx.fillStyle = '#ffffff';
            ctx.font = '14px system-ui';
            ctx.textAlign = 'right';
            ctx.fillText(graph.label, leftMargin - 10, graphY + graphHeight / 2);

            // Draw min/max labels
            ctx.font = '10px system-ui';
            ctx.fillText(graph.max.toFixed(0), leftMargin - 5, graphY + 10);
            ctx.fillText(graph.min.toFixed(0), leftMargin - 5, graphY + graphHeight - 5);
        });

        // Draw time axis
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px system-ui';
        ctx.textAlign = 'center';

        const timeStep = 5; // seconds
        const numSteps = Math.ceil(timeRange / timeStep);
        for (let i = 0; i <= numSteps; i++) {
            const time = minTime + i * timeStep;
            const x = normalizeX(time);
            if (x >= leftMargin && x <= leftMargin + graphWidth) {
                ctx.fillText(`${time.toFixed(1)}s`, x, rect.height - 5);
            }
        }

        // Draw title
        ctx.fillStyle = '#ffffff';
        ctx.font = '16px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('Telemetry Data', rect.width / 2, 15);

    }, [racingLine, hoveredTimestamp]);

    const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!canvasRef.current || racingLine.length === 0) return;

        const rect = canvasRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // Calculate which graph is being hovered
        const graphHeight = (rect.height - 60) / 4;
        const leftMargin = 80;
        const graphWidth = rect.width - 120;
        const topMargin = 20;

        if (x >= leftMargin && x <= leftMargin + graphWidth) {
            // Convert x position to timestamp
            const timestamps = racingLine.map(p => p.timestamp);
            const minTime = Math.min(...timestamps);
            const maxTime = Math.max(...timestamps);
            const timeRange = maxTime - minTime;

            const timestamp = minTime + ((x - leftMargin) / graphWidth) * timeRange;

            // Find closest point
            const closestPoint = racingLine.reduce((closest, current) =>
                Math.abs(current.timestamp - timestamp) < Math.abs(closest.timestamp - timestamp) ? current : closest
            );

            setHoveredPoint({ timestamp: closestPoint.timestamp, x, y });
            onHover?.(closestPoint.timestamp);
        }
    };

    const handleMouseLeave = () => {
        setHoveredPoint(null);
        onHover?.(null);
    };

    if (racingLine.length === 0) {
        return (
            <div className="h-96 flex items-center justify-center text-slate-400 bg-slate-800/50 rounded-lg">
                <p>No telemetry data available</p>
            </div>
        );
    }

    return (
        <div className="relative">
            <canvas
                ref={canvasRef}
                className="w-full h-96 bg-slate-800 rounded-lg border border-slate-600 cursor-crosshair"
                style={{ width: '100%', height: '400px' }}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
            />

            {hoveredPoint && (
                <div
                    className="absolute bg-slate-700 text-white px-2 py-1 rounded text-sm pointer-events-none z-10"
                    style={{
                        left: hoveredPoint.x + 10,
                        top: hoveredPoint.y - 30,
                        transform: hoveredPoint.x > 300 ? 'translateX(-100%)' : 'none'
                    }}
                >
                    <div>Time: {hoveredPoint.timestamp.toFixed(1)}s</div>
                    <div>Hover over racing line to see position</div>
                </div>
            )}
        </div>
    );
} 