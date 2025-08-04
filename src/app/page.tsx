'use client';

import { useState, useEffect } from 'react';
import { useSession } from '@/lib/auth-client';
import { trpc } from '@/trpc/client';
import LoginForm from '@/components/auth/LoginForm';
import Navigation from '@/components/Navigation';
import PerformanceInsights from '@/components/PerformanceInsights';
import SessionsList from '@/components/SessionsList';
import FileUpload from '@/components/FileUpload';
import RacingLineVisualization from '@/components/RacingLineVisualization';
import SatelliteRacingLineVisualization from '@/components/SatelliteRacingLineVisualization';
import TelemetryGraphs from '@/components/TelemetryGraphs';
import LapAnalytics from '@/components/LapAnalytics';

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

interface LapData {
    lapNumber: number;
    lapTime: number;
    points: RacingLinePoint[];
    maxSpeed: number;
    avgSpeed: number;
}

interface ParsedData {
    success: boolean;
    filename: string;
    racingLine: RacingLinePoint[];
    laps: LapData[];
    totalFrames: number;
    totalLaps: number;
    error?: string;
}

export default function Dashboard() {
    const { data: session, isPending } = useSession();
    const [parsedData, setParsedData] = useState<ParsedData | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedLap, setSelectedLap] = useState<number | 'all'>(1);
    const [visualizationType, setVisualizationType] = useState<'canvas' | 'satellite'>('satellite');
    const [hoveredTimestamp, setHoveredTimestamp] = useState<number | null>(null);
    const [currentView, setCurrentView] = useState<'dashboard' | 'sessions' | 'analytics' | 'leaderboards' | 'garage' | 'upload' | 'session' | 'lap-analysis' | 'api-access' | 'settings'>('dashboard');
    const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

    // Get racing line data for the selected lap
    const getCurrentRacingLineData = (): RacingLinePoint[] => {
        if (!parsedData?.laps) return [];

        if (selectedLap === 'all') {
            return parsedData.racingLine || [];
        } else {
            const lap = parsedData.laps.find(l => l.lapNumber === selectedLap);
            return lap?.points || [];
        }
    };

    // tRPC mutation for saving sessions
    const saveSessionMutation = trpc.sessions.save.useMutation({
        onSuccess: (data: any) => {
            console.log('Session saved successfully:', data);
            setParsedData({
                success: true,
                filename: data.filename,
                racingLine: [],
                laps: data.laps || [],
                totalFrames: 0,
                totalLaps: data.laps || 0,
            });
            setIsLoading(false);
            // Show success message and option to analyze or go to dashboard
        },
        onError: (error) => {
            console.error('Error saving session:', error);
            setParsedData({
                success: false,
                filename: 'Unknown',
                racingLine: [],
                laps: [],
                totalFrames: 0,
                totalLaps: 0,
                error: error.message || 'Failed to save session',
            });
            setIsLoading(false);
        },
    });

    // Query to get session data when a session is selected
    const { data: sessionData, isLoading: sessionLoading } = trpc.sessions.getSession.useQuery(
        { sessionId: selectedSessionId! },
        { enabled: !!selectedSessionId }
    );

    // Handle session selection
    const handleSessionSelect = async (sessionId: string) => {
        setSelectedSessionId(sessionId);
        setCurrentView('session');
        setIsLoading(true);
    };

    // Handle navigation
    const handleViewChange = (view: 'dashboard' | 'sessions' | 'analytics' | 'leaderboards' | 'garage' | 'upload' | 'session' | 'lap-analysis' | 'api-access' | 'settings') => {
        setCurrentView(view);
        // Clear session data when leaving session view
        if (view !== 'session') {
            setSelectedSessionId(null);
            setParsedData(null);
        }
    };

    // Effect to update parsed data when session data loads
    useEffect(() => {
        if (sessionData && selectedSessionId) {
            const parsedData: ParsedData = {
                success: true,
                filename: sessionData.filename,
                racingLine: sessionData.racingLine || [],
                laps: sessionData.laps || [],
                totalFrames: sessionData.racingLine?.length || 0,
                totalLaps: sessionData.laps?.length || 0,
            };
            setParsedData(parsedData);
            if (sessionData.laps && sessionData.laps.length > 0) {
                setSelectedLap(sessionData.laps[0].lapNumber);
            }
            setIsLoading(false);
        }
    }, [sessionData, selectedSessionId]);

    const handleFileUpload = async (file: File) => {
        setIsLoading(true);
        setParsedData(null);

        try {
            const reader = new FileReader();
            reader.onload = async () => {
                const base64 = reader.result as string;
                const base64Data = base64.split(',')[1];

                await saveSessionMutation.mutateAsync({
                    filename: file.name,
                    fileData: base64Data,
                    sessionName: file.name.replace('.ibt', ''),
                });
            };
            reader.readAsDataURL(file);
        } catch (error) {
            console.error('Error uploading file:', error);
            setParsedData({
                success: false,
                filename: file.name,
                racingLine: [],
                laps: [],
                totalFrames: 0,
                totalLaps: 0,
                error: 'Failed to upload file',
            });
            setIsLoading(false);
        }
    };

    const formatNumber = (num: number | undefined | null): string => {
        if (typeof num !== 'number' || isNaN(num)) {
            return '0';
        }
        return num.toLocaleString();
    };

    // Show loading while checking authentication
    if (isPending) {
        return (
            <div className="min-h-screen bg-slate-900 flex items-center justify-center">
                <div className="text-white text-xl">Loading...</div>
            </div>
        );
    }

    // Show login form if not authenticated
    if (!session?.user) {
        return <LoginForm />;
    }

    // Main TeLix-style interface with sidebar navigation
    return (
        <div className="flex h-screen bg-slate-900">
            <Navigation
                currentView={currentView}
                onViewChange={handleViewChange}
            />

            <div className="flex-1 overflow-hidden">
                <div className="h-full overflow-y-auto">
                    <div className="p-6">
                        {/* Dashboard View */}
                        {currentView === 'dashboard' && (
                            <div className="animate-fade-in">
                                <div className="flex items-center justify-between mb-6">
                                    <h1 className="text-2xl font-bold text-white">Dashboard</h1>
                                    <button
                                        onClick={() => setCurrentView('upload')}
                                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg smooth-transition hover-lift transform hover:scale-105"
                                    >
                                        Upload Session
                                    </button>
                                </div>
                                <PerformanceInsights
                                    sessionData={sessionData}
                                    onViewAllSessions={() => handleViewChange('sessions')}
                                    onSessionSelect={handleSessionSelect}
                                    onNavigate={handleViewChange}
                                />
                            </div>
                        )}

                        {/* Sessions View */}
                        {currentView === 'sessions' && (
                            <div className="animate-fade-in">
                                <SessionsList onSessionSelect={handleSessionSelect} />
                            </div>
                        )}

                        {/* Analytics View */}
                        {currentView === 'analytics' && (
                            <div className="animate-fade-in">
                                <LapAnalytics onSessionSelect={handleSessionSelect} />
                            </div>
                        )}

                        {/* Upload View */}
                        {currentView === 'upload' && (
                            <div className="max-w-4xl mx-auto animate-slide-up">
                                <div className="bg-slate-800 rounded-xl p-8 border border-slate-700 hover-lift smooth-transition">
                                    <h2 className="text-2xl font-semibold text-white mb-6 animate-slide-up animate-delay-100">
                                        Upload IBT File
                                    </h2>
                                    <div className="animate-scale-in animate-delay-200">
                                        <FileUpload onFileUpload={handleFileUpload} isLoading={isLoading} />
                                    </div>

                                    {isLoading && (
                                        <div className="mt-6 text-center">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
                                            <p className="text-white mt-2">Parsing telemetry data...</p>
                                        </div>
                                    )}

                                    {parsedData && parsedData.success && (
                                        <div className="mt-6 p-4 bg-slate-700/50 rounded-lg border border-slate-600">
                                            <h3 className="text-lg font-semibold text-white mb-2">File Information</h3>
                                            <div className="space-y-1 text-sm text-gray-300">
                                                <p><strong>Filename:</strong> {parsedData.filename}</p>
                                                <p><strong>Total Frames:</strong> {formatNumber(parsedData.totalFrames)}</p>
                                                <p><strong>Total Laps:</strong> {parsedData.totalLaps}</p>
                                            </div>

                                            <div className="flex gap-4 mt-6">
                                                <button
                                                    onClick={() => handleViewChange('sessions')}
                                                    className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                                                >
                                                    View Sessions
                                                </button>
                                                <button
                                                    onClick={() => handleViewChange('dashboard')}
                                                    className="px-6 py-2 bg-slate-600 text-white rounded-md hover:bg-slate-700 transition-colors"
                                                >
                                                    Back to Dashboard
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {parsedData && !parsedData.success && (
                                        <div className="mt-6 p-4 bg-red-900/50 rounded-lg border border-red-700 animate-scale-in animate-delay-300">
                                            <h3 className="text-lg font-semibold text-red-400 mb-2 animate-slide-up">Error</h3>
                                            <p className="text-red-300 animate-slide-up animate-delay-100">{parsedData.error}</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Session Analysis View */}
                        {currentView === 'session' && parsedData?.success && (
                            <div className="space-y-6 animate-fade-in">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h2 className="text-2xl font-semibold text-white">Session Analysis</h2>
                                        <p className="text-slate-400">{parsedData.filename}</p>
                                    </div>
                                    <button
                                        onClick={() => setCurrentView('dashboard')}
                                        className="px-4 py-2 bg-slate-600 text-white rounded-md hover:bg-slate-700 transition-colors"
                                    >
                                        Back to Dashboard
                                    </button>
                                </div>

                                {/* Lap Selection & Controls */}
                                {parsedData && parsedData.laps && (
                                    <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
                                        <h3 className="text-xl font-semibold text-white mb-4">Lap Selection</h3>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-slate-300 mb-2">
                                                    Select Lap to Analyze
                                                </label>
                                                <select
                                                    value={selectedLap}
                                                    onChange={(e) => setSelectedLap(e.target.value === 'all' ? 'all' : parseInt(e.target.value))}
                                                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                >
                                                    <option value="all">All Laps</option>
                                                    {parsedData.laps.map((lap) => (
                                                        <option key={lap.lapNumber} value={lap.lapNumber}>
                                                            Lap {lap.lapNumber} ({lap.lapTime.toFixed(2)}s)
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label className="block text-sm font-medium text-slate-300 mb-2">
                                                    Visualization Type
                                                </label>
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => setVisualizationType('satellite')}
                                                        className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${visualizationType === 'satellite'
                                                            ? 'bg-blue-600 text-white'
                                                            : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                                                            }`}
                                                    >
                                                        Satellite View
                                                    </button>
                                                    <button
                                                        onClick={() => setVisualizationType('canvas')}
                                                        className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${visualizationType === 'canvas'
                                                            ? 'bg-blue-600 text-white'
                                                            : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                                                            }`}
                                                    >
                                                        Canvas View
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Lap Statistics */}
                                        {selectedLap !== 'all' && parsedData.laps && (() => {
                                            const currentLap = parsedData.laps.find(lap => lap.lapNumber === selectedLap);
                                            return currentLap ? (
                                                <div className="mt-4 p-4 bg-slate-700/50 rounded-lg">
                                                    <h4 className="text-sm font-semibold text-white mb-3">Lap {currentLap.lapNumber} Statistics</h4>
                                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                                        <div>
                                                            <span className="text-slate-400">Lap Time:</span>
                                                            <p className="text-white font-medium">{currentLap.lapTime.toFixed(3)}s</p>
                                                        </div>
                                                        <div>
                                                            <span className="text-slate-400">Max Speed:</span>
                                                            <p className="text-white font-medium">{currentLap.maxSpeed.toFixed(1)} mph</p>
                                                        </div>
                                                        <div>
                                                            <span className="text-slate-400">Avg Speed:</span>
                                                            <p className="text-white font-medium">{currentLap.avgSpeed.toFixed(1)} mph</p>
                                                        </div>
                                                        <div>
                                                            <span className="text-slate-400">Data Points:</span>
                                                            <p className="text-white font-medium">{formatNumber(currentLap.points?.length)}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : null;
                                        })()}
                                    </div>
                                )}

                                {/* Racing Line Visualization */}
                                <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
                                    <h3 className="text-xl font-semibold text-white mb-4">Racing Line Visualization</h3>

                                    {getCurrentRacingLineData().length > 0 ? (
                                        <>
                                            {visualizationType === 'satellite' ? (
                                                <SatelliteRacingLineVisualization
                                                    racingLine={getCurrentRacingLineData()}
                                                    hoveredTimestamp={hoveredTimestamp}
                                                />
                                            ) : (
                                                <RacingLineVisualization
                                                    racingLine={getCurrentRacingLineData()}
                                                    hoveredTimestamp={hoveredTimestamp}
                                                />
                                            )}

                                            {/* Telemetry Graphs - only show when a specific lap is selected */}
                                            {selectedLap !== 'all' && (
                                                <div className="mt-6">
                                                    <h3 className="text-xl font-semibold text-white mb-4">
                                                        Telemetry Analysis - Lap {selectedLap}
                                                    </h3>
                                                    <TelemetryGraphs
                                                        racingLine={getCurrentRacingLineData()}
                                                        onHover={setHoveredTimestamp}
                                                        hoveredTimestamp={hoveredTimestamp}
                                                    />
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <div className="h-64 flex items-center justify-center text-slate-400 bg-slate-700/50 rounded-lg border-2 border-dashed border-slate-600">
                                            <div className="text-center">
                                                <div className="text-4xl mb-2">📊</div>
                                                <p>No racing line data available</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Placeholder views */}
                        {currentView === 'analytics' && (
                            <div className="text-center py-12">
                                <h1 className="text-2xl font-bold text-white mb-4">Analytics</h1>
                                <p className="text-slate-400">Advanced analytics features coming soon...</p>
                            </div>
                        )}

                        {currentView === 'leaderboards' && (
                            <div className="text-center py-12">
                                <h1 className="text-2xl font-bold text-white mb-4">Leaderboards</h1>
                                <p className="text-slate-400">Leaderboards features coming soon...</p>
                            </div>
                        )}

                        {currentView === 'garage' && (
                            <div className="text-center py-12">
                                <h1 className="text-2xl font-bold text-white mb-4">Garage</h1>
                                <p className="text-slate-400">Car setup and tuning features coming soon...</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
} 