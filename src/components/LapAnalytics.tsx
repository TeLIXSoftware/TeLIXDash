'use client';

import { useState, useEffect, useRef } from 'react';
import { trpc } from '@/trpc/client';
import {
    ChevronDownIcon,
    ClockIcon,
    ZapIcon,
    AlertTriangleIcon,
    TrendingUpIcon,
    TrendingDownIcon,
    CheckCircleIcon,
    XCircleIcon
} from 'lucide-react';

interface LapAnalyticsProps {
    onSessionSelect?: (sessionId: string) => void;
}

interface AnalysisResult {
    category: string;
    score: number; // 0-100
    status: 'excellent' | 'good' | 'needs_improvement' | 'poor';
    suggestions: string[];
    details: string;
}

export default function LapAnalytics({ onSessionSelect }: LapAnalyticsProps) {
    const [selectedSessionId, setSelectedSessionId] = useState<string>('');
    const [selectedLapIndex, setSelectedLapIndex] = useState<number>(0);
    const [analysisResults, setAnalysisResults] = useState<AnalysisResult[]>([]);
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    // Fetch user sessions
    const { data: userSessions = [], isLoading: sessionsLoading } = trpc.sessions.getUserSessions.useQuery();

    // Fetch selected session details
    const { data: sessionDetails, isLoading: sessionLoading } = trpc.sessions.getSession.useQuery(
        { sessionId: selectedSessionId },
        { enabled: !!selectedSessionId }
    );

    // Analysis functions
    const analyzeBraking = (lapData: any[]) => {
        // Brake values are already in percentage (0-100), normalize to 0-1 for analysis
        const brakeEvents = lapData.filter(point => (point.brake || 0) > 1); // 1% threshold
        if (brakeEvents.length === 0) return null;

        const brakeValues = brakeEvents.map(p => Math.min(100, Math.max(0, p.brake || 0)));
        const maxBrake = Math.max(...brakeValues) / 100; // Convert to 0-1
        const avgBrake = brakeValues.reduce((sum, val) => sum + val, 0) / brakeValues.length / 100; // Convert to 0-1
        const brakeConsistency = Math.max(0, 100 - (Math.abs(maxBrake - avgBrake) * 200)); // Scale appropriately

        const suggestions = [];
        let status: 'excellent' | 'good' | 'needs_improvement' | 'poor' = 'good';

        if (brakeConsistency < 60) {
            status = 'needs_improvement';
            suggestions.push('Work on consistent brake pressure - try to avoid sudden brake inputs');
            suggestions.push('Practice threshold braking to find the optimal brake pressure');
        } else if (brakeConsistency < 80) {
            suggestions.push('Good brake consistency - focus on trail braking techniques');
        } else {
            status = 'excellent';
            suggestions.push('Excellent brake control - maintain this consistency');
        }

        if (maxBrake < 0.8) {
            suggestions.push('You may not be using full brake potential - try braking harder initially');
        }

        return {
            category: 'Braking Performance',
            score: Math.min(100, Math.max(0, brakeConsistency)),
            status,
            suggestions,
            details: `Max brake: ${(maxBrake * 100).toFixed(1)}%, Avg brake: ${(avgBrake * 100).toFixed(1)}%, Consistency: ${brakeConsistency.toFixed(1)}%`
        };
    };

    const analyzeThrottle = (lapData: any[]) => {
        // Throttle values are already in percentage (0-100), normalize for analysis
        const throttleEvents = lapData.filter(point => (point.throttle || 0) > 1); // 1% threshold
        if (throttleEvents.length === 0) return null;

        const throttleValues = throttleEvents.map(p => Math.min(100, Math.max(0, p.throttle || 0)));
        const maxThrottle = Math.max(...throttleValues) / 100; // Convert to 0-1
        const avgThrottle = throttleValues.reduce((sum, val) => sum + val, 0) / throttleValues.length / 100; // Convert to 0-1

        // Calculate throttle smoothness (less variation = smoother)
        let throttleVariations = 0;
        for (let i = 1; i < lapData.length; i++) {
            const current = Math.min(100, Math.max(0, lapData[i].throttle || 0));
            const previous = Math.min(100, Math.max(0, lapData[i - 1].throttle || 0));
            throttleVariations += Math.abs(current - previous);
        }
        const smoothness = Math.max(0, 100 - (throttleVariations / lapData.length)); // Normalize by lap length

        const suggestions = [];
        let status: 'excellent' | 'good' | 'needs_improvement' | 'poor' = 'good';

        if (smoothness < 60) {
            status = 'needs_improvement';
            suggestions.push('Focus on smoother throttle application - avoid aggressive inputs');
            suggestions.push('Practice progressive throttle application out of corners');
        } else if (smoothness < 80) {
            suggestions.push('Good throttle control - work on optimizing corner exit timing');
        } else {
            status = 'excellent';
            suggestions.push('Excellent throttle smoothness - maintain this technique');
        }

        if (avgThrottle < 0.6) {
            suggestions.push('Consider more aggressive throttle application on straights');
        }

        return {
            category: 'Throttle Control',
            score: Math.min(100, Math.max(0, smoothness)),
            status,
            suggestions,
            details: `Max throttle: ${(maxThrottle * 100).toFixed(1)}%, Avg throttle: ${(avgThrottle * 100).toFixed(1)}%, Smoothness: ${smoothness.toFixed(1)}%`
        };
    };

    const analyzeSpeed = (lapData: any[]) => {
        const speeds = lapData.map(p => p.speed);
        const maxSpeed = Math.max(...speeds);
        const avgSpeed = speeds.reduce((sum, s) => sum + s, 0) / speeds.length;

        // Analyze speed consistency in corners (low speed sections)
        const cornerSpeeds = speeds.filter(s => s < maxSpeed * 0.6);
        const speedConsistency = cornerSpeeds.length > 0 ?
            100 - (Math.max(...cornerSpeeds) - Math.min(...cornerSpeeds)) : 100;

        const suggestions = [];
        let status: 'excellent' | 'good' | 'needs_improvement' | 'poor' = 'good';

        if (speedConsistency < 70) {
            status = 'needs_improvement';
            suggestions.push('Work on maintaining consistent corner speeds');
            suggestions.push('Focus on finding the optimal racing line through corners');
        } else if (speedConsistency < 85) {
            suggestions.push('Good speed consistency - work on optimizing corner entry speeds');
        } else {
            status = 'excellent';
            suggestions.push('Excellent speed consistency through corners');
        }

        if (avgSpeed < maxSpeed * 0.75) {
            suggestions.push('Look for opportunities to carry more speed through corners');
        }

        return {
            category: 'Speed Management',
            score: Math.min(100, Math.max(0, speedConsistency)),
            status,
            suggestions,
            details: `Max speed: ${maxSpeed.toFixed(1)} mph, Avg speed: ${avgSpeed.toFixed(1)} mph, Corner consistency: ${speedConsistency.toFixed(1)}%`
        };
    };

    const analyzeLapTime = (lapData: any[], allLaps: any[]) => {
        if (!lapData.length || !allLaps.length) return null;

        // Get lap time from the lap data structure instead of calculating from sessionTime
        const currentLap = allLaps.find(lap => lap.lapNumber === lapData[0]?.lap);
        if (!currentLap?.lapTime) return null;

        const currentLapTime = currentLap.lapTime;
        const lapTimes = allLaps.map(lap => lap.lapTime).filter(time => time && time > 0 && isFinite(time));
        if (lapTimes.length === 0) return null;

        const bestLapTime = Math.min(...lapTimes);
        const avgLapTime = lapTimes.reduce((sum, time) => sum + time, 0) / lapTimes.length;

        const timeFromBest = currentLapTime - bestLapTime;
        const timeFromAvg = currentLapTime - avgLapTime;

        const suggestions = [];
        let status: 'excellent' | 'good' | 'needs_improvement' | 'poor' = 'good';
        let score = Math.max(0, 100 - (timeFromBest * 2)); // 2 points per second off best

        if (timeFromBest < 0.5) {
            status = 'excellent';
            suggestions.push('Outstanding lap time - within 0.5s of your best!');
        } else if (timeFromBest < 1.0) {
            suggestions.push('Very good lap time - fine-tune to find those last few tenths');
        } else if (timeFromBest < 2.0) {
            status = 'needs_improvement';
            suggestions.push('Room for improvement - focus on consistency first');
            suggestions.push('Analyze your best lap to identify key differences');
        } else {
            status = 'poor';
            suggestions.push('Significant time to find - work on fundamentals');
            suggestions.push('Focus on smooth driving before pushing for speed');
        }

        return {
            category: 'Lap Time Performance',
            score: Math.min(100, Math.max(0, score)),
            status,
            suggestions,
            details: `Current: ${currentLapTime.toFixed(3)}s, Best: ${bestLapTime.toFixed(3)}s, Gap: ${timeFromBest >= 0 ? '+' : ''}${timeFromBest.toFixed(3)}s`
        };
    };

    const analyzeCornerSpeed = (lapData: any[]) => {
        if (lapData.length < 10) return null;

        // Find corner sections (speed drops below 70% of max)
        const maxSpeed = Math.max(...lapData.map((p: any) => p.speed));
        const cornerThreshold = maxSpeed * 0.7;

        let corners = [];
        let inCorner = false;
        let cornerStart = 0;

        for (let i = 0; i < lapData.length; i++) {
            if (lapData[i].speed < cornerThreshold && !inCorner) {
                inCorner = true;
                cornerStart = i;
            } else if (lapData[i].speed >= cornerThreshold && inCorner) {
                inCorner = false;
                const cornerData = lapData.slice(cornerStart, i);
                if (cornerData.length > 5) {
                    corners.push({
                        entry: cornerData[0].speed,
                        exit: cornerData[cornerData.length - 1].speed,
                        min: Math.min(...cornerData.map((p: any) => p.speed)),
                        avg: cornerData.reduce((sum: any, p: any) => sum + p.speed, 0) / cornerData.length
                    });
                }
            }
        }

        if (corners.length === 0) return null;

        const avgCornerSpeed = corners.reduce((sum, c) => sum + c.avg, 0) / corners.length;
        const cornerConsistency = 100 - ((Math.max(...corners.map(c => c.avg)) - Math.min(...corners.map(c => c.avg))) / avgCornerSpeed * 100);

        const suggestions = [];
        let status: 'excellent' | 'good' | 'needs_improvement' | 'poor' = 'good';

        if (cornerConsistency < 85) {
            status = 'needs_improvement';
            suggestions.push('Work on consistent corner speeds - some corners much slower than others');
            suggestions.push('Focus on maintaining momentum through technical sections');
        } else if (cornerConsistency < 95) {
            suggestions.push('Good corner speed consistency - fine-tune the slowest corners');
        } else {
            status = 'excellent';
            suggestions.push('Excellent corner speed consistency across the lap');
        }

        // Check corner exit vs entry speeds
        const exitSpeedAdvantage = corners.reduce((sum, c) => sum + (c.exit - c.entry), 0) / corners.length;
        if (exitSpeedAdvantage < 0) {
            suggestions.push('Focus on corner exit speed - you\'re losing speed through corners');
        } else if (exitSpeedAdvantage > 5) {
            suggestions.push('Great corner exit technique - maintaining or gaining speed');
        }

        return {
            category: 'Corner Performance',
            score: Math.min(100, Math.max(0, cornerConsistency)),
            status,
            suggestions,
            details: `${corners.length} corners analyzed, Avg speed: ${avgCornerSpeed.toFixed(1)} mph, Consistency: ${cornerConsistency.toFixed(1)}%`
        };
    };

    const performAnalysis = () => {
        if (!sessionDetails?.racingLine || selectedLapIndex >= sessionDetails.laps.length) {
            return;
        }

        setIsAnalyzing(true);

        // Get data for selected lap
        const selectedLap = sessionDetails.laps[selectedLapIndex];
        const lapData = sessionDetails.racingLine.filter((point: any) => point.lap === selectedLap.lapNumber);

        if (lapData.length === 0) {
            setIsAnalyzing(false);
            return;
        }

        // Perform analysis
        const results = [];

        try {
            const brakingAnalysis = analyzeBraking(lapData);
            if (brakingAnalysis && isFinite(brakingAnalysis.score)) results.push(brakingAnalysis);

            const throttleAnalysis = analyzeThrottle(lapData);
            if (throttleAnalysis && isFinite(throttleAnalysis.score)) results.push(throttleAnalysis);

            const speedAnalysis = analyzeSpeed(lapData);
            if (speedAnalysis && isFinite(speedAnalysis.score)) results.push(speedAnalysis);

            const lapTimeAnalysis = analyzeLapTime(lapData, sessionDetails.laps);
            if (lapTimeAnalysis && isFinite(lapTimeAnalysis.score)) results.push(lapTimeAnalysis);

            const cornerAnalysis = analyzeCornerSpeed(lapData);
            if (cornerAnalysis && isFinite(cornerAnalysis.score)) results.push(cornerAnalysis);
        } catch (error) {
            console.error('Error during analysis:', error);
        }

        setAnalysisResults(results);
        setIsAnalyzing(false);
    };

    // Auto-analyze when session and lap are selected
    useEffect(() => {
        if (selectedSessionId && sessionDetails && selectedLapIndex >= 0) {
            performAnalysis();
        }
    }, [selectedSessionId, sessionDetails, selectedLapIndex]);

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'excellent': return <CheckCircleIcon className="h-5 w-5 text-green-400" />;
            case 'good': return <CheckCircleIcon className="h-5 w-5 text-blue-400" />;
            case 'needs_improvement': return <AlertTriangleIcon className="h-5 w-5 text-yellow-400" />;
            case 'poor': return <XCircleIcon className="h-5 w-5 text-red-400" />;
            default: return <ClockIcon className="h-5 w-5 text-slate-400" />;
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'excellent': return 'text-green-400 border-green-400';
            case 'good': return 'text-blue-400 border-blue-400';
            case 'needs_improvement': return 'text-yellow-400 border-yellow-400';
            case 'poor': return 'text-red-400 border-red-400';
            default: return 'text-slate-400 border-slate-400';
        }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between animate-slide-up">
                <h1 className="text-2xl font-bold text-white">Lap Analytics</h1>
            </div>

            {/* Session and Lap Selection */}
            <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 animate-slide-up animate-delay-100">
                <h2 className="text-lg font-semibold text-white mb-4">Select Session & Lap</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Session Selection */}
                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-2">
                            Session
                        </label>
                        <div className="relative">
                            <select
                                value={selectedSessionId}
                                onChange={(e) => {
                                    setSelectedSessionId(e.target.value);
                                    setSelectedLapIndex(0);
                                }}
                                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
                                disabled={sessionsLoading}
                            >
                                <option value="">Select a session...</option>
                                {userSessions.map((session: any) => (
                                    <option key={session.id} value={session.id}>
                                        {session.trackName} - {session.carName} ({session.totalLaps} laps)
                                    </option>
                                ))}
                            </select>
                            <ChevronDownIcon className="h-5 w-5 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                        </div>
                    </div>

                    {/* Lap Selection */}
                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-2">
                            Lap to Analyze
                        </label>
                        <div className="relative">
                            <select
                                value={selectedLapIndex}
                                onChange={(e) => setSelectedLapIndex(parseInt(e.target.value))}
                                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
                                disabled={!sessionDetails || sessionLoading}
                            >
                                {sessionDetails?.laps.map((lap: any, index: number) => (
                                    <option key={index} value={index}>
                                        Lap {lap.lapNumber} - {lap.lapTime ? `${lap.lapTime.toFixed(3)}s` : 'Incomplete'}
                                    </option>
                                ))}
                            </select>
                            <ChevronDownIcon className="h-5 w-5 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Analysis Results */}
            {selectedSessionId && sessionDetails && (
                <div className="space-y-4 animate-slide-up animate-delay-200">
                    {isAnalyzing ? (
                        <div className="bg-slate-800 rounded-lg border border-slate-700 p-12 text-center">
                            <div className="animate-pulse-custom">
                                <ZapIcon className="h-12 w-12 text-blue-400 mx-auto mb-4" />
                                <p className="text-white text-lg">Analyzing lap data...</p>
                                <p className="text-slate-400 text-sm">Processing telemetry for insights</p>
                            </div>
                        </div>
                    ) : analysisResults.length > 0 ? (
                        <>
                            {/* Overall Score */}
                            <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 animate-scale-in">
                                <div className="text-center">
                                    <h3 className="text-xl font-semibold text-white mb-2">Overall Lap Score</h3>
                                    <div className="text-4xl font-bold text-blue-400 mb-2">
                                        {Math.round(analysisResults.reduce((sum, r) => sum + r.score, 0) / analysisResults.length)}
                                        <span className="text-lg text-slate-400">/100</span>
                                    </div>
                                    <p className="text-slate-400">
                                        Lap {sessionDetails.laps[selectedLapIndex]?.lapNumber} Analysis
                                    </p>
                                </div>
                            </div>

                            {/* Detailed Analysis */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                                {analysisResults.map((result, index) => (
                                    <div
                                        key={result.category}
                                        className={`bg-slate-800 rounded-lg border border-slate-700 p-6 hover-lift smooth-transition animate-scale-in animate-delay-${(index + 1) * 100}`}
                                    >
                                        <div className="flex items-center justify-between mb-4">
                                            <div className="flex items-center space-x-2">
                                                {getStatusIcon(result.status)}
                                                <h4 className="text-lg font-semibold text-white">{result.category}</h4>
                                            </div>
                                            <div className={`px-3 py-1 rounded-full border text-sm font-medium ${getStatusColor(result.status)}`}>
                                                {Math.round(result.score)}/100
                                            </div>
                                        </div>

                                        {/* Score Bar */}
                                        <div className="mb-4">
                                            <div className="w-full bg-slate-700 rounded-full h-2">
                                                <div
                                                    className={`h-2 rounded-full smooth-transition ${result.status === 'excellent' ? 'bg-green-500' :
                                                        result.status === 'good' ? 'bg-blue-500' :
                                                            result.status === 'needs_improvement' ? 'bg-yellow-500' : 'bg-red-500'
                                                        }`}
                                                    style={{ width: `${result.score}%` }}
                                                ></div>
                                            </div>
                                        </div>

                                        <p className="text-slate-400 text-sm mb-4">{result.details}</p>

                                        <div className="space-y-2">
                                            <h5 className="text-white font-medium text-sm">Suggestions:</h5>
                                            <ul className="space-y-1">
                                                {result.suggestions.map((suggestion, idx) => (
                                                    <li key={idx} className="flex items-start space-x-2 text-sm text-slate-300">
                                                        <span className="text-blue-400 mt-1 text-xs">▶</span>
                                                        <span>{suggestion}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : selectedSessionId ? (
                        <div className="bg-slate-800 rounded-lg border border-slate-700 p-12 text-center animate-scale-in">
                            <ClockIcon className="h-12 w-12 text-slate-400 mx-auto mb-4" />
                            <p className="text-white text-lg">No analysis available</p>
                            <p className="text-slate-400 text-sm">Select a valid session and lap to begin analysis</p>
                        </div>
                    ) : null}
                </div>
            )}

            {/* Help Text */}
            {!selectedSessionId && (
                <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 animate-scale-in animate-delay-300">
                    <h3 className="text-lg font-semibold text-white mb-3">How Lap Analytics Works</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-300">
                        <div>
                            <h4 className="font-medium text-white mb-2">What We Analyze:</h4>
                            <ul className="space-y-1">
                                <li>• Braking consistency and technique</li>
                                <li>• Throttle application smoothness</li>
                                <li>• Speed management through corners</li>
                                <li>• Corner entry/exit performance</li>
                                <li>• Lap time performance vs your best</li>
                            </ul>
                        </div>
                        <div>
                            <h4 className="font-medium text-white mb-2">You'll Get:</h4>
                            <ul className="space-y-1">
                                <li>• Specific driving suggestions</li>
                                <li>• Performance scores (0-100)</li>
                                <li>• Areas for improvement</li>
                                <li>• Data-driven insights</li>
                            </ul>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
} 