import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';

const CATEGORIES = [
    { id: 'politics', label: 'Politics', icon: '🏛️' },
    { id: 'business', label: 'Business', icon: '💼' },
    { id: 'technology', label: 'Technology', icon: '💻' },
    { id: 'sports', label: 'Sports', icon: '⚽' },
    { id: 'entertainment', label: 'Entertainment', icon: '🎬' },
];

function StatCard({ label, value, icon, color }) {
    return (
        <div className="card p-5 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl ${color}`}>
                {icon}
            </div>
            <div>
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
            </div>
        </div>
    );
}

export default function Dashboard() {
    const { user, refreshUser, updateUser } = useAuth();
    const [searchParams] = useSearchParams();
    const [stats, setStats] = useState(null);
    const [settings, setSettings] = useState(null);
    const [togglingAutomation, setTogglingAutomation] = useState(false);
    const [connecting, setConnecting] = useState(false);
    const [triggering, setTriggering] = useState(false);

    useEffect(() => {
        // Handle X OAuth redirect
        const xConnected = searchParams.get('xConnected');
        const xError = searchParams.get('xError');
        if (xConnected === 'true') {
            toast.success('X account connected successfully!');
            refreshUser();
        } else if (xError) {
            const messages = {
                auth_failed: 'X authentication failed. Please try again.',
                invalid_state: 'Session expired. Please try connecting again.',
                missing_params: 'Connection cancelled.',
                access_denied: 'Permission denied by X.',
            };
            toast.error(messages[xError] || 'X connection failed.');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [analyticsRes, settingsRes] = await Promise.all([
                api.get('/posts/analytics'),
                api.get('/automation/settings'),
            ]);
            setStats(analyticsRes.data.analytics);
            setSettings(settingsRes.data.settings);
        } catch {
            // silent fail
        }
    };

    const handleConnectX = async () => {
        setConnecting(true);
        try {
            const { data } = await api.get('/x/auth');
            window.location.href = data.authUrl;
        } catch {
            toast.error('Failed to start X connection');
            setConnecting(false);
        }
    };

    const handleDisconnectX = async () => {
        if (!confirm('Disconnect your X account? Automation will be disabled.')) return;
        try {
            await api.delete('/x/disconnect');
            toast.success('X account disconnected');
            updateUser({ xConnected: false, xUsername: null, automationEnabled: false });
        } catch {
            toast.error('Failed to disconnect');
        }
    };

    const handleToggleAutomation = async () => {
        setTogglingAutomation(true);
        try {
            const { data } = await api.post('/automation/toggle');
            updateUser({ automationEnabled: data.automationEnabled });
            toast.success(data.message);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to toggle automation');
        } finally {
            setTogglingAutomation(false);
        }
    };

    const handleTriggerNow = async () => {
        setTriggering(true);
        try {
            await api.post('/automation/trigger');
            toast.success('Automation triggered! Check post history in a moment.');
            setTimeout(fetchData, 3000);
        } catch (err) {
            const resp = err.response?.data;
            if (err.response?.status === 402 || resp?.result?.error === 'credits_depleted') {
                toast.error(
                    'X API credits depleted — automation paused. Upgrade your X developer plan to continue.',
                    { duration: 8000 }
                );
                updateUser({ automationEnabled: false });
            } else {
                toast.error(resp?.message || 'Trigger failed');
            }
        } finally {
            setTriggering(false);
        }
    };

    return (
        <div className="space-y-6 max-w-5xl">
            {/* Welcome */}
            <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                    Welcome back, {user?.name?.split(' ')[0]}! 👋
                </h2>
                <p className="text-slate-500 dark:text-slate-400 mt-1">
                    Here's an overview of your automation activity.
                </p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    label="Total Posts"
                    value={stats?.overview?.total ?? '—'}
                    icon="📝"
                    color="bg-blue-50 dark:bg-blue-900/20"
                />
                <StatCard
                    label="Posted"
                    value={stats?.overview?.posted ?? '—'}
                    icon="✅"
                    color="bg-emerald-50 dark:bg-emerald-900/20"
                />
                <StatCard
                    label="Failed"
                    value={stats?.overview?.failed ?? '—'}
                    icon="❌"
                    color="bg-red-50 dark:bg-red-900/20"
                />
                <StatCard
                    label="Success Rate"
                    value={stats?.overview?.successRate ? `${stats.overview.successRate}%` : '—'}
                    icon="📈"
                    color="bg-violet-50 dark:bg-violet-900/20"
                />
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
                {/* X Connection Card */}
                <div className="card p-6">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                        <span className="text-xl">𝕏</span> X Account
                    </h3>

                    {user?.xConnected ? (
                        <div className="space-y-4">
                            <div className="flex items-center gap-3 p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl">
                                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                <div>
                                    <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Connected</p>
                                    <p className="text-xs text-emerald-600 dark:text-emerald-500">@{user.xUsername}</p>
                                </div>
                            </div>

                            {/* Automation Toggle */}
                            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                                <div>
                                    <p className="text-sm font-medium text-slate-900 dark:text-white">Auto-posting</p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        {user.automationEnabled ? 'Running automatically' : 'Currently paused'}
                                    </p>
                                </div>
                                <button
                                    onClick={handleToggleAutomation}
                                    disabled={togglingAutomation}
                                    className={`relative w-12 h-6 rounded-full transition-colors ${user.automationEnabled ? 'bg-blue-500' : 'bg-slate-300 dark:bg-slate-600'
                                        } disabled:opacity-50`}
                                    aria-label="Toggle automation"
                                >
                                    <span
                                        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${user.automationEnabled ? 'translate-x-6' : 'translate-x-0'
                                            }`}
                                    />
                                </button>
                            </div>

                            <div className="flex gap-2">
                                <button
                                    onClick={handleTriggerNow}
                                    disabled={triggering || !user.automationEnabled}
                                    className="btn-primary flex-1 text-sm py-2"
                                >
                                    {triggering ? '⏳ Running...' : '▶ Post Now'}
                                </button>
                                <button
                                    onClick={handleDisconnectX}
                                    className="btn-secondary text-sm py-2 px-4"
                                >
                                    Disconnect
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl">
                                <div className="w-2 h-2 rounded-full bg-amber-500" />
                                <p className="text-sm text-amber-700 dark:text-amber-400 font-medium">Not connected</p>
                            </div>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Connect your X account to start automating your posts.
                            </p>
                            <button
                                onClick={handleConnectX}
                                disabled={connecting}
                                className="btn-primary w-full"
                            >
                                {connecting ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        Connecting...
                                    </span>
                                ) : (
                                    '𝕏 Connect X Account'
                                )}
                            </button>
                        </div>
                    )}
                </div>

                {/* Categories Overview */}
                <div className="card p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Content Categories</h3>
                        <Link to="/settings" className="text-sm text-blue-500 hover:text-blue-600 font-medium">
                            Edit →
                        </Link>
                    </div>

                    <div className="space-y-2">
                        {CATEGORIES.map((cat) => {
                            const active = settings?.categories?.includes(cat.id);
                            return (
                                <div
                                    key={cat.id}
                                    className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${active
                                        ? 'border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/20'
                                        : 'border-slate-200 dark:border-slate-700 opacity-50'
                                        }`}
                                >
                                    <span className="text-lg">{cat.icon}</span>
                                    <span className={`text-sm font-medium ${active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500'}`}>
                                        {cat.label}
                                    </span>
                                    {active && (
                                        <span className="ml-auto badge-success">Active</span>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                    { label: 'Settings', path: '/settings', icon: '⚙️', desc: 'Configure automation' },
                    { label: 'Post History', path: '/posts', icon: '📋', desc: 'View all posts' },
                    { label: 'Analytics', path: '/analytics', icon: '📊', desc: 'Performance stats' },
                    { label: 'Profile', path: '/settings', icon: '👤', desc: 'Update profile' },
                ].map((action) => (
                    <Link
                        key={action.label}
                        to={action.path}
                        className="card p-4 hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-md transition-all group"
                    >
                        <span className="text-2xl block mb-2">{action.icon}</span>
                        <p className="font-semibold text-slate-900 dark:text-white text-sm group-hover:text-blue-600 dark:group-hover:text-blue-400">
                            {action.label}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{action.desc}</p>
                    </Link>
                ))}
            </div>
        </div>
    );
}
