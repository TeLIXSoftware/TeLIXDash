'use client';

import { useState } from 'react';
import { useSession, signOut } from '@/lib/auth-client';
import {
    HomeIcon,
    CalendarIcon,
    BarChart3Icon,
    TrophyIcon,
    Settings2Icon,
    UserIcon,
    LogOutIcon,
    HelpCircleIcon,
    DownloadIcon,
} from 'lucide-react';

interface NavigationProps {
    currentView: string;
    onViewChange: (view: 'dashboard' | 'sessions' | 'analytics' | 'leaderboards' | 'garage' | 'upload' | 'session' | 'lap-analysis' | 'api-access' | 'settings') => void;
}

const navigationItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: HomeIcon },
    { id: 'sessions' as const, label: 'Sessions', icon: CalendarIcon },
    { id: 'analytics' as const, label: 'Analytics', icon: BarChart3Icon },
    { id: 'leaderboards' as const, label: 'Leaderboards', icon: TrophyIcon },
    { id: 'garage' as const, label: 'Garage', icon: Settings2Icon },
];

const toolItems = [
    { id: 'api-access' as const, label: 'API Access', icon: HelpCircleIcon },
    { id: 'settings' as const, label: 'Settings', icon: Settings2Icon },
];

export default function Navigation({ currentView, onViewChange }: NavigationProps) {
    const { data: session } = useSession();
    const [isLoading, setIsLoading] = useState(false);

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

    return (
        <div className="w-64 bg-slate-800 border-r border-slate-700 flex flex-col h-screen sticky top-0 animate-slide-left">
            {/* Header */}
            <div className="p-6 border-b border-slate-700 animate-fade-in">
                <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 flex items-center justify-center">
                        <img src="/logo.png" alt="TeLIX" className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-white">TeLIX</h1>
                    </div>
                </div>
                <div className="mt-4 flex items-center justify-between">
                    <button className="flex items-center space-x-2 text-blue-400 hover:text-blue-300 transition-colors">
                        <DownloadIcon className="h-4 w-4" />
                        <span className="text-sm font-medium">Download TeLIX Client</span>
                    </button>
                </div>
            </div>

            {/* Main Navigation */}
            <div className="flex-1 p-4 overflow-y-auto">
                <nav className="space-y-2">
                    {navigationItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentView === item.id;

                        return (
                            <button
                                key={item.id}
                                onClick={() => onViewChange(item.id)}
                                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-left smooth-transition hover-lift ${isActive
                                    ? 'bg-blue-600 text-white shadow-lg'
                                    : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                                    }`}
                            >
                                <Icon className="h-5 w-5" />
                                <span className="font-medium">{item.label}</span>
                            </button>
                        );
                    })}
                </nav>

                {/* Tools Section */}
                <div className="mt-8">
                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                        TOOLS
                    </h3>
                    <nav className="space-y-2">
                        {toolItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = currentView === item.id;

                            return (
                                <button
                                    key={item.id}
                                    onClick={() => onViewChange(item.id)}
                                    className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-left smooth-transition hover-lift ${isActive
                                        ? 'bg-blue-600 text-white shadow-lg'
                                        : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                                        }`}
                                >
                                    <Icon className="h-5 w-5" />
                                    <span className="font-medium">{item.label}</span>
                                </button>
                            );
                        })}
                    </nav>
                </div>
            </div>

            {/* User Profile */}
            <div className="p-4 border-t border-slate-700">
                {session?.user && (
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-slate-600 rounded-full flex items-center justify-center">
                            <UserIcon className="h-5 w-5 text-slate-300" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                                {session.user.name || session.user.email}
                            </p>
                        </div>
                        <button
                            onClick={handleSignOut}
                            disabled={isLoading}
                            className="text-slate-400 hover:text-white transition-colors"
                            title="Sign out"
                        >
                            <LogOutIcon className="h-5 w-5" />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
} 