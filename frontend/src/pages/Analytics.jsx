import { useState, useEffect } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    PointElement,
    ArcElement,
    Tooltip,
    Legend,
    Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import api from '../services/api';
import toast from 'react-hot-toast';
import { useTheme } from '../context/ThemeContext';

ChartJS.register(
    CategoryScale, LinearScale, BarElement, LineElement, PointElement,
    ArcElement, Tooltip, Legend, Filler
);

function StatCard({ label, value, change, icon }) {
    return (
        <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
                <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
                <span className="text-xl">{icon}</span>
            </div>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">{value}</p>
            {change !== undefined && (
                <p className={`text-sm mt-1 font-medium ${change >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                    {change >= 0 ? '↑' : '↓'} {Math.abs(change)}%
                </p>
            )}
        </div>
    );
}

export default function Analytics() {
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const { theme } = useTheme();

    const isDark = theme === 'dark';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    const tickColor = isDark ? '#94a3b8' : '#64748b';

    useEffect(() => {
        api.get('/posts/analytics')
            .then(({ data }) => setAnalytics(data.analytics))
            .catch(() => toast.error('Failed to load analytics'))
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!analytics) return null;

    const { overview, dailyActivity, categoryBreakdown } = analytics;

    const dailyChartData = {
        labels: dailyActivity.map((d) => {
            const date = new Date(d._id);
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }),
        datasets: [
            {
                label: 'Posted',
                data: dailyActivity.map((d) => d.posted),
                backgroundColor: 'rgba(59, 130, 246, 0.8)',
                borderRadius: 6,
            },
            {
                label: 'Failed',
                data: dailyActivity.map((d) => d.failed),
                backgroundColor: 'rgba(239, 68, 68, 0.8)',
                borderRadius: 6,
            },
        ],
    };

    const categoryChartData = {
        labels: categoryBreakdown.map((c) => c._id || 'Unknown'),
        datasets: [
            {
                data: categoryBreakdown.map((c) => c.count),
                backgroundColor: [
                    'rgba(59, 130, 246, 0.8)',
                    'rgba(139, 92, 246, 0.8)',
                    'rgba(16, 185, 129, 0.8)',
                    'rgba(245, 158, 11, 0.8)',
                    'rgba(239, 68, 68, 0.8)',
                ],
                borderWidth: 0,
            },
        ],
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                labels: { color: tickColor, font: { size: 12 } },
            },
        },
        scales: {
            x: {
                ticks: { color: tickColor, font: { size: 11 } },
                grid: { color: gridColor },
            },
            y: {
                ticks: { color: tickColor, font: { size: 11 } },
                grid: { color: gridColor },
                beginAtZero: true,
            },
        },
    };

    const doughnutOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'bottom',
                labels: { color: tickColor, font: { size: 12 }, padding: 16 },
            },
        },
    };

    return (
        <div className="space-y-6 max-w-5xl">
            {/* Overview cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Total Posts" value={overview.total} icon="📝" />
                <StatCard label="Successfully Posted" value={overview.posted} icon="✅" />
                <StatCard label="Failed" value={overview.failed} icon="❌" />
                <StatCard
                    label="Success Rate"
                    value={`${overview.successRate}%`}
                    icon="📈"
                    change={overview.successRate >= 80 ? 0 : -1}
                />
            </div>

            {/* Daily activity chart */}
            <div className="card p-6">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                    Daily Activity (Last 30 Days)
                </h3>
                {dailyActivity.length > 0 ? (
                    <div className="h-64">
                        <Bar data={dailyChartData} options={chartOptions} />
                    </div>
                ) : (
                    <div className="h-64 flex items-center justify-center text-slate-400">
                        No activity data yet
                    </div>
                )}
            </div>

            {/* Category breakdown */}
            <div className="grid lg:grid-cols-2 gap-6">
                <div className="card p-6">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                        Posts by Category
                    </h3>
                    {categoryBreakdown.length > 0 ? (
                        <div className="h-56">
                            <Doughnut data={categoryChartData} options={doughnutOptions} />
                        </div>
                    ) : (
                        <div className="h-56 flex items-center justify-center text-slate-400">
                            No category data yet
                        </div>
                    )}
                </div>

                <div className="card p-6">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                        Category Breakdown
                    </h3>
                    <div className="space-y-3">
                        {categoryBreakdown.length > 0 ? (
                            categoryBreakdown.map((cat, i) => {
                                const total = categoryBreakdown.reduce((a, c) => a + c.count, 0);
                                const pct = total > 0 ? Math.round((cat.count / total) * 100) : 0;
                                const colors = ['bg-blue-500', 'bg-violet-500', 'bg-emerald-500', 'bg-amber-500', 'bg-red-500'];
                                return (
                                    <div key={cat._id || i}>
                                        <div className="flex items-center justify-between text-sm mb-1">
                                            <span className="capitalize font-medium text-slate-700 dark:text-slate-300">
                                                {cat._id || 'Unknown'}
                                            </span>
                                            <span className="text-slate-500 dark:text-slate-400">{cat.count} posts ({pct}%)</span>
                                        </div>
                                        <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full ${colors[i % colors.length]} rounded-full`}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <p className="text-slate-400 text-sm">No posts yet</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
