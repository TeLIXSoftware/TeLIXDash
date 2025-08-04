'use client';

import { useState, useEffect, useRef } from 'react';
import { trpc } from '@/trpc/client';
import {
    FuelIcon,
    AlertTriangleIcon,
    ClockIcon,
    InfoIcon,
    DownloadIcon,
} from 'lucide-react';

interface PerformanceInsightsProps {
    sessionData?: any;
    onViewAllSessions?: () => void;
    onSessionSelect?: (sessionId: string) => void;
    onNavigate?: (view: 'dashboard' | 'sessions' | 'analytics' | 'leaderboards' | 'garage' | 'upload' | 'session' | 'lap-analysis' | 'api-access' | 'settings') => void;
}

export default function PerformanceInsights({ sessionData, onViewAllSessions, onSessionSelect, onNavigate }: PerformanceInsightsProps) {
    const throttleChartRef = useRef<HTMLCanvasElement>(null);
    const trackMapRef = useRef<HTMLCanvasElement>(null);
    const lapTimeChartRef = useRef<HTMLCanvasElement>(null);

    // Fetch real user data
    const { data: userSessions = [], isLoading: sessionsLoading } = trpc.sessions.getUserSessions.useQuery();
    const { data: userStats, isLoading: statsLoading } = trpc.sessions.getUserStats.useQuery();

    // Calculate real analytics from user data
    const mostRecentSession = userSessions[0];

    // Fetch session details for lap time chart
    const { data: sessionDetails } = trpc.sessions.getSession.useQuery(
        { sessionId: mostRecentSession?.id || '' },
        { enabled: !!mostRecentSession?.id }
    );

    // Calculate real throttle consistency from telemetry data
    const calculateThrottleConsistency = (sessionData: any) => {
        if (!sessionData?.laps) return {
            percentage: 0,
            description: "No telemetry data available for throttle analysis.",
            data: []
        };

        const allThrottleData: number[] = [];
        sessionData.laps.forEach((lap: any) => {
            if (lap.points) {
                lap.points.forEach((point: any) => {
                    if (point.throttle >= 0) {
                        allThrottleData.push(point.throttle);
                    }
                });
            }
        });

        if (allThrottleData.length === 0) return {
            percentage: 0,
            description: "No throttle data available.",
            data: []
        };

        // Calculate throttle consistency by analyzing variance in full throttle periods
        const fullThrottlePeriods: number[][] = [];
        let currentPeriod: number[] = [];

        allThrottleData.forEach(throttle => {
            if (throttle > 90) { // Consider >90% as full throttle
                currentPeriod.push(throttle);
            } else {
                if (currentPeriod.length > 5) { // Only consider periods with more than 5 samples
                    fullThrottlePeriods.push([...currentPeriod]);
                }
                currentPeriod = [];
            }
        });

        if (fullThrottlePeriods.length === 0) return {
            percentage: 0,
            description: "No sustained full throttle periods found.",
            data: []
        };

        // Calculate consistency score based on standard deviation within full throttle periods
        const consistencyScores = fullThrottlePeriods.map(period => {
            const mean = period.reduce((a, b) => a + b, 0) / period.length;
            const variance = period.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / period.length;
            const stdDev = Math.sqrt(variance);
            // Lower standard deviation = higher consistency (inverted scale)
            return Math.max(0, 100 - (stdDev * 10));
        });

        const avgConsistency = consistencyScores.reduce((a, b) => a + b, 0) / consistencyScores.length;

        // Create data points for the last 12 significant throttle periods for visualization
        const chartData = consistencyScores.slice(-12).map(score => Math.round(score));
        while (chartData.length < 12) {
            chartData.unshift(avgConsistency);
        }

        return {
            percentage: Math.round(avgConsistency),
            description: `You maintain ${Math.round(avgConsistency)}% throttle consistency during full acceleration periods.`,
            data: chartData
        };
    };

    const throttleConsistency = calculateThrottleConsistency(sessionDetails);

    // Calculate real brake zones analysis from telemetry data
    const calculateBrakeZones = (sessionData: any) => {
        if (!sessionData?.laps) return {
            percentage: 0,
            description: "No telemetry data available for brake analysis.",
            suggestion: "Upload telemetry data to analyze braking performance."
        };

        const brakeEvents: { intensity: number, speed: number }[] = [];
        sessionData.laps.forEach((lap: any) => {
            if (lap.points) {
                let previousPoint: any = null;
                lap.points.forEach((point: any) => {
                    if (previousPoint && point.brake > 5 && previousPoint.brake <= 5) {
                        // Brake application detected
                        brakeEvents.push({
                            intensity: point.brake,
                            speed: point.speed
                        });
                    }
                    previousPoint = point;
                });
            }
        });

        if (brakeEvents.length === 0) return {
            percentage: 0,
            description: "No significant braking events detected.",
            suggestion: "Drive more aggressively to generate brake analysis data."
        };

        // Analyze brake timing efficiency
        const highSpeedBraking = brakeEvents.filter(event => event.speed > 60);
        const avgBrakeIntensity = brakeEvents.reduce((sum, event) => sum + event.intensity, 0) / brakeEvents.length;

        // Calculate efficiency based on brake intensity and speed relationship
        const efficiency = Math.min(100, (avgBrakeIntensity / 100) * 100);

        const suggestions = [];
        if (avgBrakeIntensity < 70) {
            suggestions.push("Try braking harder to maximize deceleration.");
        }
        if (highSpeedBraking.length < brakeEvents.length * 0.3) {
            suggestions.push("Look for opportunities to brake later from higher speeds.");
        }
        if (efficiency < 80) {
            suggestions.push("Focus on consistent brake pressure for better lap times.");
        }

        return {
            percentage: Math.round(efficiency),
            description: `Your braking efficiency is ${Math.round(efficiency)}% based on brake pressure analysis.`,
            suggestion: suggestions[0] || "Your braking technique looks good!"
        };
    };

    const brakeZones = calculateBrakeZones(sessionDetails);

    // Calculate real time lost in turns analysis
    const calculateTimeLostInTurns = (sessionData: any) => {
        if (!sessionData?.laps || sessionData.laps.length < 2) return {
            description: "Need multiple laps to analyze time lost in turns.",
            turns: []
        };

        // Analyze cornering performance by comparing speeds at similar track positions
        const bestLap = sessionData.laps.reduce((best: any, lap: any) =>
            (!best || lap.lapTime < best.lapTime) ? lap : best
        );

        const timeLostData: { turn: string, timeLost: number }[] = [];

        if (bestLap?.points) {
            // Divide track into sections and analyze speed differences
            const sectionCount = 8; // Analyze 8 track sections (simulating turns)
            const pointsPerSection = Math.floor(bestLap.points.length / sectionCount);

            sessionData.laps.forEach((lap: any) => {
                if (lap.lapTime === bestLap.lapTime || !lap.points) return; // Skip best lap

                for (let section = 0; section < sectionCount; section++) {
                    const startIdx = section * pointsPerSection;
                    const endIdx = startIdx + pointsPerSection;

                    // Calculate average speed in this section for both laps
                    const bestSectionSpeed = bestLap.points.slice(startIdx, endIdx)
                        .reduce((sum: number, point: any) => sum + point.speed, 0) / pointsPerSection;
                    const currentSectionSpeed = lap.points.slice(startIdx, endIdx)
                        .reduce((sum: number, point: any) => sum + point.speed, 0) / pointsPerSection;

                    // Estimate time lost based on speed difference
                    const speedDiff = bestSectionSpeed - currentSectionSpeed;
                    const estimatedTimeLost = speedDiff > 0 ? (speedDiff / bestSectionSpeed) * (lap.lapTime / sectionCount) : 0;

                    const existing = timeLostData.find(t => t.turn === `Turn ${section + 1}`);
                    if (existing) {
                        existing.timeLost = Math.max(existing.timeLost, estimatedTimeLost);
                    } else if (estimatedTimeLost > 0.05) { // Only track significant time loss
                        timeLostData.push({
                            turn: `Turn ${section + 1}`,
                            timeLost: estimatedTimeLost
                        });
                    }
                }
            });
        }

        // Sort by time lost and take top 3
        const sortedTurns = timeLostData.sort((a, b) => b.timeLost - a.timeLost).slice(0, 3);

        if (sortedTurns.length === 0) {
            return {
                description: "Consistent performance across all sections!",
                turns: []
            };
        }

        const topTurn = sortedTurns[0];
        const description = sortedTurns.length > 1
            ? `Most time lost at ${topTurn.turn} (+${topTurn.timeLost.toFixed(1)}s) and ${sortedTurns[1].turn} (+${sortedTurns[1].timeLost.toFixed(1)}s).`
            : `Most time lost at ${topTurn.turn} (+${topTurn.timeLost.toFixed(1)}s).`;

        return {
            description,
            turns: sortedTurns
        };
    };

    const timeLostInTurns = calculateTimeLostInTurns(sessionDetails);



    const formatLapTime = (seconds: number | null) => {
        if (!seconds) return '--';
        const mins = Math.floor(seconds / 60);
        const secs = (seconds % 60).toFixed(3);
        return `${mins}:${secs.padStart(6, '0')}`;
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric'
        });
    };

    const calculateConsistency = (avgTime: number | null, bestTime: number | null) => {
        if (!avgTime || !bestTime) return 0;
        return (bestTime / avgTime) * 100;
    };

    useEffect(() => {
        if (throttleChartRef.current) {
            const canvas = throttleChartRef.current;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            // Clear canvas
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Draw throttle consistency bars
            const barWidth = 20;
            const barSpacing = 4;
            const maxHeight = 80;
            const startX = 20;
            const startY = canvas.height - 20;

            throttleConsistency.data.forEach((value, index) => {
                const barHeight = (value / 100) * maxHeight;
                const x = startX + index * (barWidth + barSpacing);
                const y = startY - barHeight;

                // Draw bar
                ctx.fillStyle = '#10b981'; // Green
                ctx.fillRect(x, y, barWidth, barHeight);
            });
        }

        if (trackMapRef.current && sessionDetails?.racingLine) {
            const canvas = trackMapRef.current;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            // Clear canvas
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            const points = sessionDetails.racingLine;
            if (points.length === 0) return;

            // Find GPS coordinate bounds
            const lats = points.map((p: any) => p.y);
            const lons = points.map((p: any) => p.x);
            const minLat = Math.min(...lats);
            const maxLat = Math.max(...lats);
            const minLon = Math.min(...lons);
            const maxLon = Math.max(...lons);

            const latRange = maxLat - minLat || 0.001;
            const lonRange = maxLon - minLon || 0.001;

            // Canvas dimensions with padding
            const padding = 40;
            const canvasWidth = canvas.width - 2 * padding;
            const canvasHeight = canvas.height - 2 * padding;

            // Transform GPS coordinates to canvas coordinates
            const transformPoint = (point: any) => {
                const x = padding + ((point.x - minLon) / lonRange) * canvasWidth;
                const y = padding + ((maxLat - point.y) / latRange) * canvasHeight; // Flip Y for screen coordinates
                return { x, y };
            };

            // Draw track outline using GPS coordinates
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 2;
            ctx.beginPath();

            points.forEach((point: any, index: number) => {
                const canvasPoint = transformPoint(point);
                if (index === 0) {
                    ctx.moveTo(canvasPoint.x, canvasPoint.y);
                } else {
                    ctx.lineTo(canvasPoint.x, canvasPoint.y);
                }
            });
            ctx.stroke();

            // Draw optimal racing line based on speed (blue = faster, red = slower)
            const maxSpeed = Math.max(...points.map((p: any) => p.speed));
            const minSpeed = Math.min(...points.map((p: any) => p.speed));
            const speedRange = maxSpeed - minSpeed || 1;

            ctx.lineWidth = 3;
            ctx.beginPath();

            for (let i = 0; i < points.length - 1; i++) {
                const point = points[i];
                const nextPoint = points[i + 1];

                const canvasPoint = transformPoint(point);
                const nextCanvasPoint = transformPoint(nextPoint);

                // Color based on speed (blue for fast, red for slow)
                const speedRatio = (point.speed - minSpeed) / speedRange;
                const red = Math.floor(255 * (1 - speedRatio));
                const blue = Math.floor(255 * speedRatio);
                ctx.strokeStyle = `rgb(${red}, 0, ${blue})`;

                ctx.beginPath();
                ctx.moveTo(canvasPoint.x, canvasPoint.y);
                ctx.lineTo(nextCanvasPoint.x, nextCanvasPoint.y);
                ctx.stroke();
            }

            // Draw start/finish line
            if (points.length > 0) {
                const startPoint = transformPoint(points[0]);
                ctx.fillStyle = '#10b981';
                ctx.beginPath();
                ctx.arc(startPoint.x, startPoint.y, 6, 0, 2 * Math.PI);
                ctx.fill();

                // Label
                ctx.fillStyle = '#ffffff';
                ctx.font = '12px system-ui';
                ctx.fillText('Start/Finish', startPoint.x + 10, startPoint.y - 10);
            }
        }

        // Draw lap time chart
        if (lapTimeChartRef.current && sessionDetails?.laps) {
            const canvas = lapTimeChartRef.current;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            const lapTimes = sessionDetails.laps.map((lap: any) => lap.lapTime).filter((time: number) => time > 0);
            if (lapTimes.length === 0) return;

            // Clear canvas
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Chart dimensions
            const padding = 60;
            const chartWidth = canvas.width - 2 * padding;
            const chartHeight = canvas.height - 2 * padding;

            // Calculate data ranges
            const minTime = Math.min(...lapTimes);
            const maxTime = Math.max(...lapTimes);
            const timeRange = maxTime - minTime || 1;
            const avgTime = lapTimes.reduce((a: number, b: number) => a + b, 0) / lapTimes.length;

            // Drawing functions
            const getX = (lapIndex: number) => padding + (lapIndex / (lapTimes.length - 1)) * chartWidth;
            const getY = (lapTime: number) => padding + ((maxTime - lapTime) / timeRange) * chartHeight;

            // Draw grid lines
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1;

            // Horizontal grid lines
            for (let i = 0; i <= 4; i++) {
                const y = padding + (i / 4) * chartHeight;
                ctx.beginPath();
                ctx.moveTo(padding, y);
                ctx.lineTo(padding + chartWidth, y);
                ctx.stroke();
            }

            // Vertical grid lines
            for (let i = 0; i <= Math.min(lapTimes.length - 1, 10); i++) {
                const step = Math.floor(lapTimes.length / 10) || 1;
                const lapIndex = i * step;
                if (lapIndex < lapTimes.length) {
                    const x = getX(lapIndex);
                    ctx.beginPath();
                    ctx.moveTo(x, padding);
                    ctx.lineTo(x, padding + chartHeight);
                    ctx.stroke();
                }
            }

            // Draw average line (green)
            ctx.strokeStyle = '#10b981';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            const avgY = getY(avgTime);
            ctx.beginPath();
            ctx.moveTo(padding, avgY);
            ctx.lineTo(padding + chartWidth, avgY);
            ctx.stroke();
            ctx.setLineDash([]);

            // Draw fastest lap line (red)
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            const fastestY = getY(minTime);
            ctx.beginPath();
            ctx.moveTo(padding, fastestY);
            ctx.lineTo(padding + chartWidth, fastestY);
            ctx.stroke();
            ctx.setLineDash([]);

            // Draw lap time line (blue)
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 3;
            ctx.beginPath();

            lapTimes.forEach((lapTime: number, index: number) => {
                const x = getX(index);
                const y = getY(lapTime);

                if (index === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            });
            ctx.stroke();

            // Draw points
            ctx.fillStyle = '#3b82f6';
            lapTimes.forEach((lapTime: number, index: number) => {
                const x = getX(index);
                const y = getY(lapTime);

                ctx.beginPath();
                ctx.arc(x, y, 4, 0, 2 * Math.PI);
                ctx.fill();
            });

            // Draw labels
            ctx.fillStyle = '#ffffff';
            ctx.font = '12px system-ui';
            ctx.textAlign = 'center';

            // Y-axis labels
            ctx.textAlign = 'right';
            for (let i = 0; i <= 4; i++) {
                const time = maxTime - (i / 4) * timeRange;
                const y = padding + (i / 4) * chartHeight;
                ctx.fillText(formatLapTime(time), padding - 10, y + 4);
            }

            // X-axis labels (lap numbers)
            ctx.textAlign = 'center';
            for (let i = 0; i < lapTimes.length; i += Math.max(1, Math.floor(lapTimes.length / 8))) {
                const x = getX(i);
                ctx.fillText(`${i + 1}`, x, canvas.height - 10);
            }
        }
    }, [sessionDetails?.laps]);

    return (
        <div className="space-y-6 animate-fade-in">

            {/* Most Recent Session */}
            {sessionsLoading ? (
                <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 animate-scale-in">
                    <div className="animate-pulse animate-shimmer">
                        <div className="h-6 bg-slate-700 rounded w-48 mb-4"></div>
                        <div className="bg-slate-750 rounded-lg p-4">
                            <div className="h-4 bg-slate-700 rounded w-32 mb-2"></div>
                            <div className="h-3 bg-slate-700 rounded w-24 mb-4"></div>
                            <div className="grid grid-cols-4 gap-6">
                                {[...Array(4)].map((_, i) => (
                                    <div key={i}>
                                        <div className="h-3 bg-slate-700 rounded w-16 mb-1"></div>
                                        <div className="h-6 bg-slate-700 rounded w-20 mb-1"></div>
                                        <div className="h-2 bg-slate-700 rounded w-12"></div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            ) : mostRecentSession ? (
                <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 animate-slide-up hover-lift smooth-transition">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-xl font-semibold text-white">Most Recent Session</h2>
                        <button
                            onClick={onViewAllSessions}
                            className="text-blue-400 hover:text-blue-300 font-medium"
                        >
                            View All Sessions
                        </button>
                    </div>

                    <div className="bg-slate-750 rounded-lg p-4 mb-4 animate-scale-in animate-delay-200">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-semibold text-white">{mostRecentSession.trackName}</h3>
                                <p className="text-slate-400">{mostRecentSession.carName} • {formatDate(mostRecentSession.sessionDate)}</p>
                            </div>
                            <div className="flex space-x-3">
                                <button className="flex items-center space-x-2 px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition-colors">
                                    <DownloadIcon className="h-4 w-4" />
                                    <span>Export</span>
                                </button>
                                <button
                                    onClick={() => onSessionSelect?.(mostRecentSession.id)}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg smooth-transition hover-lift transform hover:scale-105"
                                >
                                    View Details
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-4 gap-6 mt-4 animate-slide-up animate-delay-300">
                            <div>
                                <p className="text-slate-400 text-sm">FASTEST LAP</p>
                                <p className="text-green-400 text-xl font-bold">{formatLapTime(mostRecentSession.bestLapTime)}</p>
                                <p className="text-slate-500 text-xs">Best of {mostRecentSession.totalLaps}</p>
                            </div>
                            <div>
                                <p className="text-slate-400 text-sm">AVG LAP TIME</p>
                                <p className="text-blue-400 text-xl font-bold">{formatLapTime(mostRecentSession.avgLapTime)}</p>
                                <p className="text-slate-500 text-xs">
                                    {mostRecentSession.avgLapTime && mostRecentSession.bestLapTime ?
                                        `+${(mostRecentSession.avgLapTime - mostRecentSession.bestLapTime).toFixed(3)}s from best` :
                                        '--'
                                    }
                                </p>
                            </div>
                            <div>
                                <p className="text-slate-400 text-sm">TOP SPEED</p>
                                <p className="text-orange-400 text-xl font-bold">{mostRecentSession.maxSpeed?.toFixed(0) || '--'}<span className="text-sm">mph</span></p>
                                <p className="text-slate-500 text-xs">Session max</p>
                            </div>
                            <div>
                                <p className="text-slate-400 text-sm">CONSISTENCY</p>
                                <p className="text-green-400 text-xl font-bold">{calculateConsistency(mostRecentSession.avgLapTime, mostRecentSession.bestLapTime).toFixed(1)}%</p>
                                <p className="text-slate-500 text-xs">Best/Avg ratio</p>
                            </div>
                        </div>

                        {/* Lap Times Chart */}
                        <div className="mt-6 animate-slide-up animate-delay-400">
                            <div className="flex items-center justify-between mb-3">
                                <h4 className="text-white font-medium">Lap Times</h4>
                                <div className="flex space-x-4 text-sm">
                                    <div className="flex items-center space-x-2">
                                        <div className="w-3 h-3 bg-blue-400 rounded"></div>
                                        <span className="text-slate-400">Lap Time</span>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <div className="w-3 h-3 bg-red-400 rounded"></div>
                                        <span className="text-slate-400">Fastest Lap</span>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <div className="w-3 h-3 bg-green-400 rounded"></div>
                                        <span className="text-slate-400">Session Avg</span>
                                    </div>
                                </div>
                            </div>
                            <canvas
                                ref={lapTimeChartRef}
                                width={800}
                                height={300}
                                className="w-full bg-slate-800 rounded-lg border border-slate-600 animate-scale-in animate-delay-100"
                                style={{ height: '300px' }}
                            />
                        </div>
                    </div>
                </div>
            ) : !sessionsLoading && userSessions.length === 0 ? (
                <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 animate-scale-in">
                    <div className="text-center py-12">
                        <div className="text-slate-600 text-4xl mb-4">📊</div>
                        <h2 className="text-xl font-semibold text-white mb-2">No Sessions Yet</h2>
                        <p className="text-slate-400 mb-6">Upload your first IBT file to start analyzing your racing performance</p>
                        <button
                            onClick={() => onNavigate?.('upload')}
                            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg smooth-transition hover-lift transform hover:scale-105"
                        >
                            Upload Session
                        </button>
                    </div>
                </div>
            ) : null}

            {/* Performance Insights */}
            <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 animate-slide-up hover-lift smooth-transition">
                <h2 className="text-xl font-semibold text-white mb-6">Performance Insights</h2>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-slide-up animate-delay-200">
                    {/* Throttle Consistency */}
                    <div className="bg-slate-750 rounded-lg p-6 hover-lift smooth-transition animate-scale-in">
                        <div className="flex items-center space-x-2 mb-4">
                            <FuelIcon className="h-5 w-5 text-green-400" />
                            <h3 className="text-lg font-semibold text-white">Throttle Consistency</h3>
                        </div>

                        <div className="mb-4">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-2xl font-bold text-white">{throttleConsistency.percentage}%</span>
                            </div>
                            <div className="w-full bg-slate-600 rounded-full h-2 mb-4">
                                <div
                                    className="bg-green-500 h-2 rounded-full smooth-transition"
                                    style={{ width: `${throttleConsistency.percentage}%` }}
                                ></div>
                            </div>
                            <canvas
                                ref={throttleChartRef}
                                width={300}
                                height={120}
                                className="w-full h-20 animate-scale-in animate-delay-200"
                            />
                        </div>

                        <p className="text-slate-300 text-sm">{throttleConsistency.description}</p>
                    </div>

                    {/* Brake Zones */}
                    <div className="bg-slate-750 rounded-lg p-6 hover-lift smooth-transition animate-scale-in animate-delay-100">
                        <div className="flex items-center space-x-2 mb-4">
                            <AlertTriangleIcon className="h-5 w-5 text-red-400" />
                            <h3 className="text-lg font-semibold text-white">Brake Zones</h3>
                        </div>

                        <div className="mb-4">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-2xl font-bold text-white">{brakeZones.percentage}%</span>
                            </div>
                            <div className="w-full bg-slate-600 rounded-full h-2">
                                <div
                                    className="bg-red-500 h-2 rounded-full smooth-transition"
                                    style={{ width: `${brakeZones.percentage}%` }}
                                ></div>
                            </div>
                        </div>

                        <p className="text-slate-300 text-sm mb-3">{brakeZones.description}</p>

                        <div className="bg-slate-800 rounded-lg p-3">
                            <p className="text-slate-400 text-xs font-medium mb-1">Suggestion</p>
                            <p className="text-slate-300 text-sm">{brakeZones.suggestion}</p>
                        </div>
                    </div>

                    {/* Time Lost in Turns */}
                    <div className="bg-slate-750 rounded-lg p-6 hover-lift smooth-transition animate-scale-in animate-delay-200">
                        <div className="flex items-center space-x-2 mb-4">
                            <ClockIcon className="h-5 w-5 text-blue-400" />
                            <h3 className="text-lg font-semibold text-white">Time Lost in Turns</h3>
                        </div>

                        <p className="text-slate-300 text-sm mb-4">{timeLostInTurns.description}</p>

                        <div className="space-y-2">
                            {timeLostInTurns.turns && timeLostInTurns.turns.length > 0 ? (
                                timeLostInTurns.turns.map((turn: any, index: number) => (
                                    <div key={index} className="flex justify-between items-center">
                                        <span className="text-slate-400 text-sm">{turn.turn}</span>
                                        <span className={`font-medium ${turn.timeLost > 0.3 ? 'text-red-400' :
                                            turn.timeLost > 0.1 ? 'text-yellow-400' : 'text-green-400'
                                            }`}>
                                            +{turn.timeLost.toFixed(1)}s
                                        </span>
                                    </div>
                                ))
                            ) : (
                                <div className="text-center text-slate-500 text-sm py-2">
                                    No significant time loss detected
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Track Consistency */}
            <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 animate-slide-up hover-lift smooth-transition animate-delay-300">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-semibold text-white">Track Consistency</h2>
                    <div className="flex space-x-3">
                        <button className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">
                            Optimal Line
                        </button>
                        <button className="px-4 py-2 bg-slate-600 text-slate-300 rounded-lg text-sm">
                            Heat Map
                        </button>
                    </div>
                </div>

                <div className="flex justify-center">
                    <div className="relative">
                        <canvas
                            ref={trackMapRef}
                            width={400}
                            height={300}
                            className="bg-black rounded-lg animate-scale-in animate-delay-100"
                        />

                        {/* Legend */}
                        <div className="absolute bottom-4 right-4 bg-slate-800/90 rounded-lg p-3 space-y-2">
                            <div className="flex items-center space-x-2">
                                <div className="w-3 h-3 bg-blue-500 rounded"></div>
                                <span className="text-white text-sm">High Speed</span>
                            </div>
                            <div className="flex items-center space-x-2">
                                <div className="w-3 h-3 bg-red-500 rounded"></div>
                                <span className="text-white text-sm">Low Speed</span>
                            </div>
                            <div className="flex items-center space-x-2">
                                <div className="w-3 h-3 bg-green-500 rounded"></div>
                                <span className="text-white text-sm">Start/Finish</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
} 