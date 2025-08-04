'use client';

import { useState } from 'react';
import { useSession, signOut } from '@/lib/auth-client';
import { trpc } from '@/trpc/client';
import {
    UserIcon,
    LogOutIcon,
    UploadIcon,
    TrophyIcon,
    ClockIcon,
    ZapIcon,
    BarChart3Icon,
    CalendarIcon,
    TrashIcon,
    PlayIcon,
} from 'lucide-react';

interface RacingSession {
    id: string;
    filename: string;
    sessionName: string;
    trackName: string;
    carName: string;
    sessionDate: string;
    totalLaps: number;
    bestLapTime: number | null;
    avgLapTime: number | null;
    maxSpeed: number | null;
    createdAt: string;
}

interface DashboardLayoutProps {
    children?: React.ReactNode;
    onSessionSelect?: (sessionId: string) => void;
    onUploadClick?: () => void;
}

export default function DashboardLayout({ children, onSessionSelect, onUploadClick }: DashboardLayoutProps) {
    const { data: session, isPending } = useSession();
    const [isLoading, setIsLoading] = useState(false);

    // Fetch real user sessions and stats
    const { data: userSessions = [], isLoading: sessionsLoading } = trpc.sessions.getUserSessions.useQuery(
        undefined,
        { enabled: !!session?.user }
    );

    const { data: userStats = {
        totalSessions: 0,
        totalLaps: 0,
        bestOverallLap: null,
        topSpeed: 0,
    }, isLoading: statsLoading } = trpc.sessions.getUserStats.useQuery(
        undefined,
        { enabled: !!session?.user }
    );

    const handleSignOut = async () => {
        setIsLoading(true);
        try {
            await signOut();
            window.location.reload();
        } catch (error) {
            console.error('Sign out error:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const formatLapTime = (seconds: number | null) => {
        if (!seconds) return 'N/A';
        const minutes = Math.floor(seconds / 60);
        const secs = (seconds % 60).toFixed(3);
        return `${minutes}:${secs.padStart(6, '0')}`;
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    if (isPending) {
        return (
            <div className="min-h-screen bg-slate-900 flex items-center justify-center">
                <div className="text-white text-xl">Loading...</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-900">
            {/* Navigation Header */}
            <nav className="bg-slate-800 border-b border-slate-700">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between h-16">
                        <div className="flex items-center">
                            <h1 className="text-xl font-bold text-white flex items-center">
                                🏎️ <span className="ml-2">TeLIX Dashboard</span>
                            </h1>
                        </div>

                        <div className="flex items-center space-x-4">
                            <button
                                onClick={onUploadClick}
                                className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                            >
                                <UploadIcon className="w-4 h-4 mr-2" />
                                Upload IBT
                            </button>

                            <div className="flex items-center space-x-2 text-slate-300">
                                <UserIcon className="w-5 h-5" />
                                <span>{session?.user?.name || session?.user?.email}</span>
                            </div>

                            <button
                                onClick={handleSignOut}
                                disabled={isLoading}
                                className="flex items-center px-3 py-2 text-slate-300 hover:text-white transition-colors disabled:opacity-50"
                            >
                                <LogOutIcon className="w-4 h-4 mr-1" />
                                Sign Out
                            </button>
                        </div>
                    </div>
                </div>
            </nav>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {children ? (
                    children
                ) : (
                    <>
                        {/* Stats Overview */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8 animate-slide-up">
                            <div className="bg-slate-800 rounded-lg p-6 border border-slate-700 hover-lift smooth-transition animate-scale-in">
                                <div className="flex items-center">
                                    <div className="flex-shrink-0">
                                        <BarChart3Icon className="h-8 w-8 text-blue-400" />
                                    </div>
                                    <div className="ml-4">
                                        <p className="text-sm font-medium text-slate-400">Total Sessions</p>
                                        <p className="text-2xl font-bold text-white">{userStats.totalSessions}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-slate-800 rounded-lg p-6 border border-slate-700 hover-lift smooth-transition animate-scale-in animate-delay-100">
                                <div className="flex items-center">
                                    <div className="flex-shrink-0">
                                        <ClockIcon className="h-8 w-8 text-green-400" />
                                    </div>
                                    <div className="ml-4">
                                        <p className="text-sm font-medium text-slate-400">Total Laps</p>
                                        <p className="text-2xl font-bold text-white">{userStats.totalLaps}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-slate-800 rounded-lg p-6 border border-slate-700 hover-lift smooth-transition animate-scale-in animate-delay-200">
                                <div className="flex items-center">
                                    <div className="flex-shrink-0">
                                        <TrophyIcon className="h-8 w-8 text-yellow-400" />
                                    </div>
                                    <div className="ml-4">
                                        <p className="text-sm font-medium text-slate-400">Best Lap</p>
                                        <p className="text-2xl font-bold text-white">{formatLapTime(userStats.bestOverallLap)}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-slate-800 rounded-lg p-6 border border-slate-700 hover-lift smooth-transition animate-scale-in animate-delay-300">
                                <div className="flex items-center">
                                    <div className="flex-shrink-0">
                                        <ZapIcon className="h-8 w-8 text-orange-400" />
                                    </div>
                                    <div className="ml-4">
                                        <p className="text-sm font-medium text-slate-400">Top Speed</p>
                                        <p className="text-2xl font-bold text-white">{userStats.topSpeed} mph</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Recent Sessions */}
                        <div className="bg-slate-800 rounded-lg border border-slate-700 animate-slide-up animate-delay-200 hover-lift smooth-transition">
                            <div className="px-6 py-4 border-b border-slate-700">
                                <h2 className="text-xl font-semibold text-white">Recent Racing Sessions</h2>
                                <p className="text-slate-400 text-sm mt-1">Your latest telemetry data and analysis</p>
                            </div>

                            <div className="p-6">
                                {userSessions.length === 0 ? (
                                    <div className="text-center py-12">
                                        <UploadIcon className="mx-auto h-12 w-12 text-slate-600" />
                                        <h3 className="mt-4 text-lg font-medium text-slate-300">No sessions yet</h3>
                                        <p className="mt-2 text-slate-500">Upload your first IBT file to get started with telemetry analysis</p>
                                        <button
                                            onClick={onUploadClick}
                                            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                                        >
                                            Upload IBT File
                                        </button>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                        {userSessions.map((session: RacingSession, index: number) => (
                                            <div
                                                key={session.id}
                                                className={`bg-slate-750 rounded-lg border border-slate-600 p-6 hover:border-slate-500 smooth-transition cursor-pointer group hover-lift animate-scale-in animate-delay-${(index % 4 + 1) * 100}`}
                                                onClick={() => onSessionSelect?.(session.id)}
                                            >
                                                <div className="flex justify-between items-start mb-4">
                                                    <div>
                                                        <h3 className="text-lg font-semibold text-white group-hover:text-blue-400 transition-colors">
                                                            {session.sessionName}
                                                        </h3>
                                                        <p className="text-slate-400 text-sm">{session.trackName}</p>
                                                        <p className="text-slate-500 text-xs">{session.carName}</p>
                                                    </div>
                                                    <div className="flex space-x-2">
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                onSessionSelect?.(session.id);
                                                            }}
                                                            className="p-2 text-slate-400 hover:text-green-400 transition-colors"
                                                            title="View Session"
                                                        >
                                                            <PlayIcon className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                // Handle delete
                                                            }}
                                                            className="p-2 text-slate-400 hover:text-red-400 transition-colors"
                                                            title="Delete Session"
                                                        >
                                                            <TrashIcon className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-2 gap-4 mb-4">
                                                    <div>
                                                        <p className="text-xs text-slate-500">Laps</p>
                                                        <p className="text-white font-semibold">{session.totalLaps}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-slate-500">Best Lap</p>
                                                        <p className="text-white font-semibold">{formatLapTime(session.bestLapTime)}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-slate-500">Avg Lap</p>
                                                        <p className="text-white font-semibold">{formatLapTime(session.avgLapTime)}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-slate-500">Top Speed</p>
                                                        <p className="text-white font-semibold">{session.maxSpeed?.toFixed(1)} mph</p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center text-xs text-slate-500">
                                                    <CalendarIcon className="w-3 h-3 mr-1" />
                                                    {formatDate(session.sessionDate)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
} 