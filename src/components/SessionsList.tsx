'use client';

import { useState } from 'react';
import { trpc } from '@/trpc/client';
import {
    FilterIcon,
    CalendarIcon,
    MapPinIcon,
    CarIcon,
    EyeIcon,
    DownloadIcon,
} from 'lucide-react';

interface SessionsListProps {
    onSessionSelect?: (sessionId: string) => void;
}

export default function SessionsList({ onSessionSelect }: SessionsListProps) {
    const [dateFilter, setDateFilter] = useState('');
    const [trackFilter, setTrackFilter] = useState('All');
    const [carFilter, setCarFilter] = useState('All');

    // Fetch user sessions
    const { data: userSessions = [], isLoading } = trpc.sessions.getUserSessions.useQuery();

    const formatLapTime = (seconds: number | null) => {
        if (!seconds) return '--';
        const mins = Math.floor(seconds / 60);
        const secs = (seconds % 60).toFixed(3);
        return `${mins}:${secs.padStart(6, '0')}`;
    };

    const formatSessionType = (filename: string) => {
        if (filename.toLowerCase().includes('practice')) return 'Practice';
        if (filename.toLowerCase().includes('qualify')) return 'Qualifying';
        if (filename.toLowerCase().includes('race')) return 'Race';
        return 'Race';
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
    };

    // Calculate fastest laps from user sessions
    const fastestLaps = userSessions
        .filter((session: any) => session.bestLapTime)
        .sort((a: any, b: any) => (a.bestLapTime || 0) - (b.bestLapTime || 0))
        .slice(0, 4)
        .map((session: any) => ({
            id: session.id,
            track: session.trackName,
            car: session.carName,
            time: formatLapTime(session.bestLapTime),
            lapInfo: `Best of ${session.totalLaps}`,
            date: formatDate(session.sessionDate)
        }));

    const calculateConsistency = (avgTime: number | null, bestTime: number | null) => {
        if (!avgTime || !bestTime) return '--';
        const consistency = (bestTime / avgTime) * 100;
        return `${consistency.toFixed(1)}%`;
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-white">Sessions</h1>
                <button className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors">
                    <DownloadIcon className="h-4 w-4" />
                    <span>Download TeLIX Client</span>
                </button>
            </div>

            {/* Filters */}
            <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 animate-slide-up hover-lift smooth-transition">
                <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                        <CalendarIcon className="h-4 w-4 text-slate-400" />
                        <span className="text-slate-400 text-sm">Date</span>
                        <input
                            type="date"
                            value={dateFilter}
                            onChange={(e) => setDateFilter(e.target.value)}
                            className="bg-slate-700 border border-slate-600 rounded px-3 py-1 text-white text-sm"
                        />
                    </div>

                    <div className="flex items-center space-x-2">
                        <MapPinIcon className="h-4 w-4 text-slate-400" />
                        <span className="text-slate-400 text-sm">Track</span>
                        <select
                            value={trackFilter}
                            onChange={(e) => setTrackFilter(e.target.value)}
                            className="bg-slate-700 border border-slate-600 rounded px-3 py-1 text-white text-sm"
                        >
                            <option value="All">All</option>
                            <option value="Nürburgring GP">Nürburgring GP</option>
                            <option value="Spa-Francorchamps">Spa-Francorchamps</option>
                            <option value="Monza">Monza</option>
                        </select>
                    </div>

                    <div className="flex items-center space-x-2">
                        <CarIcon className="h-4 w-4 text-slate-400" />
                        <span className="text-slate-400 text-sm">Car</span>
                        <select
                            value={carFilter}
                            onChange={(e) => setCarFilter(e.target.value)}
                            className="bg-slate-700 border border-slate-600 rounded px-3 py-1 text-white text-sm"
                        >
                            <option value="All">All</option>
                            <option value="Ferrari 488 GT3">Ferrari 488 GT3</option>
                            <option value="Porsche 911 RSR">Porsche 911 RSR</option>
                            <option value="BMW M4 GT3">BMW M4 GT3</option>
                        </select>
                    </div>

                    <button className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors">
                        <FilterIcon className="h-4 w-4" />
                        <span>Filter</span>
                    </button>
                </div>
            </div>

            {/* Past Sessions */}
            <div className="bg-slate-800 rounded-lg border border-slate-700 animate-slide-up animate-delay-200 hover-lift smooth-transition">
                <div className="px-6 py-4 border-b border-slate-700 flex items-center justify-between">
                    <h2 className="text-xl font-semibold text-white">Past Sessions</h2>
                    <button className="text-blue-400 hover:text-blue-300 font-medium">
                        Export All
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-slate-750">
                            <tr className="text-left">
                                <th className="px-6 py-4 text-slate-400 font-medium text-sm">DATE</th>
                                <th className="px-6 py-4 text-slate-400 font-medium text-sm">TRACK</th>
                                <th className="px-6 py-4 text-slate-400 font-medium text-sm">CAR</th>
                                <th className="px-6 py-4 text-slate-400 font-medium text-sm">LAPS</th>
                                <th className="px-6 py-4 text-slate-400 font-medium text-sm">BEST LAP</th>
                                <th className="px-6 py-4 text-slate-400 font-medium text-sm">CONSISTENCY</th>
                                <th className="px-6 py-4 text-slate-400 font-medium text-sm">SESSION TYPE</th>
                                <th className="px-6 py-4 text-slate-400 font-medium text-sm"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                <tr>
                                    <td colSpan={8} className="px-6 py-8 text-center text-slate-400">
                                        Loading sessions...
                                    </td>
                                </tr>
                            ) : userSessions.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="px-6 py-8 text-center text-slate-400">
                                        No sessions found. Upload your first IBT file to get started.
                                    </td>
                                </tr>
                            ) : (
                                userSessions.map((session: any, index: number) => (
                                    <tr key={session.id} className={`border-b border-slate-700 hover:bg-slate-750 smooth-transition animate-slide-up animate-delay-${(index % 4 + 1) * 100}`}>
                                        <td className="px-6 py-4 text-slate-300">
                                            {formatDate(session.sessionDate)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center space-x-2">
                                                <MapPinIcon className="h-4 w-4 text-blue-400" />
                                                <span className="text-white font-medium">{session.trackName}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center space-x-2">
                                                <CarIcon className="h-4 w-4 text-green-400" />
                                                <span className="text-white">{session.carName}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-slate-300">
                                            {session.totalLaps}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-green-400 font-mono">
                                                {formatLapTime(session.bestLapTime)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-blue-400 font-medium">
                                                {calculateConsistency(session.avgLapTime, session.bestLapTime)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-slate-300">
                                                {formatSessionType(session.filename)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <button
                                                onClick={() => onSessionSelect?.(session.id)}
                                                className="flex items-center space-x-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm"
                                            >
                                                <EyeIcon className="h-4 w-4" />
                                                <span>View Details</span>
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Fastest Laps */}
            <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 animate-slide-up animate-delay-300 hover-lift smooth-transition">
                <h2 className="text-xl font-semibold text-white mb-6">Fastest Laps</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {fastestLaps.map((lap: any, index: number) => (
                        <div key={index} className={`bg-slate-750 rounded-lg p-6 hover-lift smooth-transition animate-scale-in animate-delay-${(index + 1) * 100}`}>
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <div className="flex items-center space-x-2 mb-1">
                                        <MapPinIcon className="h-4 w-4 text-blue-400" />
                                        <h3 className="text-lg font-semibold text-white">{lap.track}</h3>
                                    </div>
                                    <p className="text-slate-400">{lap.car}</p>
                                </div>
                                <button
                                    onClick={() => onSessionSelect?.(lap.id)}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm"
                                >
                                    View Session
                                </button>
                            </div>

                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-green-400 text-2xl font-bold font-mono">{lap.time}</p>
                                    <p className="text-slate-500 text-sm">{lap.lapInfo}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-slate-400 text-sm">{lap.date}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
} 