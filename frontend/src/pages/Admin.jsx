import { useState, useEffect } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    PointElement,
    Tooltip,
    Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import api from '../services/api';
import toast from 'react-hot-toast';
import { useTheme } from '../context/ThemeContext';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Tooltip, Legend);

export default function Admin() {
    const [activeTab, setActiveTab] = useState('overview');
    const [analytics, setAnalytics] = useState(null);
    const [users, setUsers] = useState([]);
    const [posts, setPosts] = useState([]);
    const [loadingAnalytics, setLoadingAnalytics] = useState(false);
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [loadingPosts, setLoadingPosts] = useState(false);
    const [search, setSearch] = useState('');
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    useEffect(() => {
        if (activeTab === 'overview') fetchAnalytics();
        if (activeTab === 'users') fetchUsers();
        if (activeTab === 'posts') fetchPosts();
    }, [activeTab]);

    const fetchAnalytics = async () => {
        setLoadingAnalytics(true);
        try {
            const { data } = await api.get('/admin/analytics');
            setAnalytics(data.analytics);
        } catch {
            toast.error('Failed to load analytics');
        } finally {
            setLoadingAnalytics(false);
        }
    };

    const fetchUsers = async () => {
        setLoadingUsers(true);
        try {
            const { data } = await api.get('/admin/users', { params: { search, limit: 50 } });
            setUsers(data.users);
        } catch {
            toast.error('Failed to load users');
        } finally {
            setLoadingUsers(false);
        }
    };

    const fetchPosts = async () => {
        setLoadingPosts(true);
        try {
            const { data } = await api.get('/admin/posts', { params: { limit: 50 } });
            setPosts(data.posts);
        } catch {
            toast.error('Failed to load posts');
        } finally {
            setLoadingPosts(false);
        }
    };

    const handleToggleUser = async (userId, isActive) => {
        try {
            await api.patch(`/admin/users/${userId}`, { isActive: !isActive });
            setUsers((prev) =>
                prev.map((u) => (u._id === userId ? { ...u, isActive: !isActive } : u))
            );
            toast.success(`User ${!isActive ? 'activated' : 'deactivated'}`);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update user');
        }
    };

    const handleDeleteUser = async (userId) => {
        if (!confirm('Permanently delete this user and all their data?')) return;
        try {
            await api.delete(`/admin/users/${userId}`);
            setUsers((prev) => prev.filter((u) => u._id !== userId));
            toast.success('User deleted');
        } catch {
            toast.error('Delete failed');
        }
    };

    const tickColor = isDark ? '#94a3b8' : '#64748b';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: tickColor } } },
        scales: {
            x: { ticks: { color: tickColor, font: { size: 11 } }, grid: { color: gridColor } },
            y: { ticks: { color: tickColor, font: { size: 11 } }, grid: { color: gridColor }, beginAtZero: true },
        },
    };

    const tabs = ['overview', 'users', 'posts'];

    return (
        <div className="space-y-6 max-w-6xl">
            {/* Tabs */}
            <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
                {tabs.map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${activeTab === tab
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {/* Overview */}
            {activeTab === 'overview' && (
                <div className="space-y-6">
                    {loadingAnalytics ? (
                        <div className="flex justify-center py-16">
                            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : analytics ? (
                        <>
                            {/* User stats */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                {[
                                    { label: 'Total Users', value: analytics.users.total, icon: '👥' },
                                    { label: 'Active Users', value: analytics.users.active, icon: '✅' },
                                    { label: 'X Connected', value: analytics.users.xConnected, icon: '𝕏' },
                                    { label: 'Automating', value: analytics.users.automating, icon: '🤖' },
                                ].map((s) => (
                                    <div key={s.label} className="card p-5">
                                        <div className="flex items-center justify-between mb-2">
                                            <p className="text-sm text-slate-500 dark:text-slate-400">{s.label}</p>
                                            <span className="text-xl">{s.icon}</span>
                                        </div>
                                        <p className="text-2xl font-bold text-slate-900 dark:text-white">{s.value}</p>
                                    </div>
                                ))}
                            </div>

                            {/* Post stats */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                {[
                                    { label: 'Total Posts', value: analytics.posts.total, icon: '📝' },
                                    { label: 'Posted', value: analytics.posts.posted, icon: '✅' },
                                    { label: 'Failed', value: analytics.posts.failed, icon: '❌' },
                                    { label: 'Success Rate', value: `${analytics.posts.successRate}%`, icon: '📊' },
                                ].map((s) => (
                                    <div key={s.label} className="card p-5">
                                        <div className="flex items-center justify-between mb-2">
                                            <p className="text-sm text-slate-500 dark:text-slate-400">{s.label}</p>
                                            <span className="text-xl">{s.icon}</span>
                                        </div>
                                        <p className="text-2xl font-bold text-slate-900 dark:text-white">{s.value}</p>
                                    </div>
                                ))}
                            </div>

                            {/* Charts */}
                            <div className="grid lg:grid-cols-2 gap-6">
                                <div className="card p-6">
                                    <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Daily Signups</h3>
                                    <div className="h-52">
                                        <Bar
                                            data={{
                                                labels: analytics.charts.dailySignups.map((d) => d._id),
                                                datasets: [{
                                                    label: 'New Users',
                                                    data: analytics.charts.dailySignups.map((d) => d.count),
                                                    backgroundColor: 'rgba(139, 92, 246, 0.8)',
                                                    borderRadius: 4,
                                                }],
                                            }}
                                            options={chartOptions}
                                        />
                                    </div>
                                </div>

                                <div className="card p-6">
                                    <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Daily Posts</h3>
                                    <div className="h-52">
                                        <Bar
                                            data={{
                                                labels: analytics.charts.dailyPosts.map((d) => d._id),
                                                datasets: [{
                                                    label: 'Posts',
                                                    data: analytics.charts.dailyPosts.map((d) => d.posted),
                                                    backgroundColor: 'rgba(59, 130, 246, 0.8)',
                                                    borderRadius: 4,
                                                }],
                                            }}
                                            options={chartOptions}
                                        />
                                    </div>
                                </div>
                            </div>
                        </>
                    ) : null}
                </div>
            )}

            {/* Users */}
            {activeTab === 'users' && (
                <div className="space-y-4">
                    <div className="flex gap-3">
                        <input
                            type="text"
                            className="input max-w-sm"
                            placeholder="Search users..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && fetchUsers()}
                        />
                        <button onClick={fetchUsers} className="btn-secondary">Search</button>
                    </div>

                    {loadingUsers ? (
                        <div className="flex justify-center py-16">
                            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : (
                        <div className="card overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                                            <th className="text-left px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">User</th>
                                            <th className="text-left px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">X Account</th>
                                            <th className="text-left px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Status</th>
                                            <th className="text-left px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Role</th>
                                            <th className="text-left px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Joined</th>
                                            <th className="px-4 py-3" />
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {users.map((user) => (
                                            <tr key={user._id} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                                                <td className="px-4 py-3">
                                                    <div>
                                                        <p className="font-medium text-slate-900 dark:text-white">{user.name}</p>
                                                        <p className="text-slate-500 dark:text-slate-400 text-xs">{user.email}</p>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                                                    {user.xConnected ? `@${user.xUsername}` : '—'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={user.isActive ? 'badge-success' : 'badge-error'}>
                                                        {user.isActive ? 'Active' : 'Inactive'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className="text-slate-600 dark:text-slate-400 capitalize">{user.role}</span>
                                                </td>
                                                <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-xs">
                                                    {new Date(user.createdAt).toLocaleDateString()}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2 justify-end">
                                                        <button
                                                            onClick={() => handleToggleUser(user._id, user.isActive)}
                                                            className={`text-xs px-2 py-1 rounded-lg font-medium transition-colors ${user.isActive
                                                                    ? 'text-amber-600 bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/20 dark:hover:bg-amber-900/40'
                                                                    : 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/20'
                                                                }`}
                                                        >
                                                            {user.isActive ? 'Deactivate' : 'Activate'}
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteUser(user._id)}
                                                            className="text-xs px-2 py-1 rounded-lg font-medium text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40"
                                                        >
                                                            Delete
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {users.length === 0 && (
                                    <p className="text-center py-10 text-slate-400">No users found</p>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Posts */}
            {activeTab === 'posts' && (
                <div className="space-y-4">
                    {loadingPosts ? (
                        <div className="flex justify-center py-16">
                            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : (
                        <div className="card overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                                            <th className="text-left px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">User</th>
                                            <th className="text-left px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Content</th>
                                            <th className="text-left px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Status</th>
                                            <th className="text-left px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">Date</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {posts.map((post) => (
                                            <tr key={post._id} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                                                <td className="px-4 py-3">
                                                    <p className="font-medium text-slate-900 dark:text-white text-xs">
                                                        {post.userId?.name || 'Unknown'}
                                                    </p>
                                                    <p className="text-slate-500 text-xs">@{post.userId?.xUsername || '—'}</p>
                                                </td>
                                                <td className="px-4 py-3 max-w-xs">
                                                    <p className="text-slate-700 dark:text-slate-300 text-xs line-clamp-2">{post.content}</p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={
                                                        post.status === 'posted' ? 'badge-success' :
                                                            post.status === 'failed' ? 'badge-error' : 'badge-pending'
                                                    }>
                                                        {post.status}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-xs whitespace-nowrap">
                                                    {new Date(post.createdAt).toLocaleDateString()}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {posts.length === 0 && (
                                    <p className="text-center py-10 text-slate-400">No posts found</p>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
