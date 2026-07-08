import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';

const CATEGORIES = [
    { id: 'politics', label: 'Politics', icon: '🏛️', desc: 'Government, policy, elections' },
    { id: 'business', label: 'Business', icon: '💼', desc: 'Markets, finance, economy' },
    { id: 'technology', label: 'Technology', icon: '💻', desc: 'Tech, AI, startups' },
    { id: 'sports', label: 'Sports', icon: '⚽', desc: 'Scores, transfers, events' },
    { id: 'entertainment', label: 'Entertainment', icon: '🎬', desc: 'Movies, music, celebrities' },
    { id: 'health', label: 'Health', icon: '🏥', desc: 'Health, medicine, wellness' },
    { id: 'general', label: 'General', icon: '📰', desc: 'Top headlines, breaking news' },
];

const LANGUAGES = [
    { value: 'hi', label: '🇮🇳 हिंदी (Hindi)', badge: 'India' },
    { value: 'en', label: '🇺🇸 English' },
    { value: 'es', label: '🇪🇸 Spanish' },
    { value: 'fr', label: '🇫🇷 French' },
    { value: 'de', label: '🇩🇪 German' },
    { value: 'pt', label: '🇧🇷 Portuguese' },
    { value: 'ja', label: '🇯🇵 Japanese' },
    { value: 'ar', label: '🇸🇦 Arabic' },
];

const TONES = [
    { value: 'neutral', label: 'Neutral', desc: 'Balanced and objective' },
    { value: 'professional', label: 'Professional', desc: 'Authoritative tone' },
    { value: 'casual', label: 'Casual', desc: 'Conversational and friendly' },
    { value: 'analytical', label: 'Analytical', desc: 'Data-driven insights' },
];

export default function Settings() {
    const { user, updateUser } = useAuth();
    const [settings, setSettings] = useState(null);
    const [profile, setProfile] = useState({ name: '', email: '' });
    const [passwords, setPasswords] = useState({ current: '', new: '', confirm: '' });
    const [saving, setSaving] = useState(false);
    const [savingProfile, setSavingProfile] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);
    const [activeTab, setActiveTab] = useState('automation');

    useEffect(() => {
        if (user) setProfile({ name: user.name, email: user.email });
        fetchSettings();
    }, [user]);

    const fetchSettings = async () => {
        try {
            const { data } = await api.get('/automation/settings');
            setSettings(data.settings);
        } catch {
            toast.error('Failed to load settings');
        }
    };

    const toggleCategory = (catId) => {
        setSettings((prev) => {
            const cats = prev.categories.includes(catId)
                ? prev.categories.filter((c) => c !== catId)
                : [...prev.categories, catId];
            if (cats.length === 0) {
                toast.error('Select at least one category');
                return prev;
            }
            return { ...prev, categories: cats };
        });
    };

    const handleSaveSettings = async () => {
        setSaving(true);
        try {
            const { data } = await api.put('/automation/settings', settings);
            setSettings(data.settings);
            toast.success('Settings saved!');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Save failed');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveProfile = async () => {
        setSavingProfile(true);
        try {
            const { data } = await api.put('/auth/update-profile', { name: profile.name });
            updateUser({ name: data.user.name });
            toast.success('Profile updated!');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Update failed');
        } finally {
            setSavingProfile(false);
        }
    };

    const handleChangePassword = async () => {
        if (passwords.new !== passwords.confirm) return toast.error('Passwords do not match');
        if (passwords.new.length < 8) return toast.error('Password must be at least 8 characters');
        setSavingPassword(true);
        try {
            await api.put('/auth/change-password', {
                currentPassword: passwords.current,
                newPassword: passwords.new,
            });
            toast.success('Password changed!');
            setPasswords({ current: '', new: '', confirm: '' });
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to change password');
        } finally {
            setSavingPassword(false);
        }
    };

    const tabs = [
        { id: 'automation', label: 'Automation' },
        { id: 'profile', label: 'Profile' },
        { id: 'security', label: 'Security' },
    ];

    if (!settings) {
        return (
            <div className="flex items-center justify-center py-20">
                <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="max-w-2xl space-y-6">
            {/* Tabs */}
            <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab.id
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Automation Settings */}
            {activeTab === 'automation' && (
                <div className="space-y-6">
                    {/* Categories */}
                    <div className="card p-6">
                        <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-1">Content Categories</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                            Select topics to generate posts about
                        </p>
                        <div className="grid grid-cols-1 gap-3">
                            {CATEGORIES.map((cat) => {
                                const active = settings.categories.includes(cat.id);
                                return (
                                    <button
                                        key={cat.id}
                                        onClick={() => toggleCategory(cat.id)}
                                        className={`flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all ${active
                                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                                            }`}
                                    >
                                        <span className="text-2xl">{cat.icon}</span>
                                        <div className="flex-1">
                                            <p className={`font-semibold text-sm ${active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-900 dark:text-white'}`}>
                                                {cat.label}
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">{cat.desc}</p>
                                        </div>
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${active ? 'border-blue-500 bg-blue-500' : 'border-slate-300 dark:border-slate-600'
                                            }`}>
                                            {active && (
                                                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                </svg>
                                            )}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Posting Schedule */}
                    <div className="card p-6 space-y-5">
                        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Posting Schedule</h3>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                Posts per day: <span className="text-blue-500 font-bold">{settings.postsPerDay}</span>
                            </label>
                            <input
                                type="range"
                                min="1" max="24" step="1"
                                value={settings.postsPerDay}
                                onChange={(e) => setSettings({ ...settings, postsPerDay: parseInt(e.target.value) })}
                                className="w-full accent-blue-500"
                            />
                            <div className="flex justify-between text-xs text-slate-400 mt-1">
                                <span>1</span><span>6</span><span>12</span><span>18</span><span>24</span>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                Min. interval between posts: <span className="text-blue-500 font-bold">
                                    {settings.postingInterval < 60
                                        ? `${settings.postingInterval} min`
                                        : `${(settings.postingInterval / 60).toFixed(1).replace('.0', '')}h`}
                                </span>
                            </label>
                            <input
                                type="range"
                                min="1" max="720" step="1"
                                value={settings.postingInterval}
                                onChange={(e) => setSettings({ ...settings, postingInterval: parseInt(e.target.value) })}
                                className="w-full accent-blue-500"
                            />
                            <div className="flex justify-between text-xs text-slate-400 mt-1">
                                <span>1m</span><span>30m</span><span>2h</span><span>6h</span><span>12h</span>
                            </div>
                        </div>
                    </div>

                    {/* Content Options */}
                    <div className="card p-6 space-y-5">
                        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Content Options</h3>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Language</label>
                            <select
                                value={settings.language}
                                onChange={(e) => setSettings({ ...settings, language: e.target.value })}
                                className="input"
                            >
                                {LANGUAGES.map((l) => (
                                    <option key={l.value} value={l.value}>{l.label}{l.badge ? ` — ${l.badge} news sources` : ''}</option>
                                ))}
                            </select>
                            {settings.language === 'hi' && (
                                <p className="text-xs text-blue-600 dark:text-blue-400 mt-1.5">
                                    🇮🇳 Indian news sources selected automatically. Posts will be written in Hindi (हिंदी).
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">Tone</label>
                            <div className="grid grid-cols-2 gap-2">
                                {TONES.map((tone) => (
                                    <button
                                        key={tone.value}
                                        onClick={() => setSettings({ ...settings, tone: tone.value })}
                                        className={`p-3 rounded-xl border-2 text-left transition-all ${settings.tone === tone.value
                                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                            : 'border-slate-200 dark:border-slate-700'
                                            }`}
                                    >
                                        <p className={`text-sm font-semibold ${settings.tone === tone.value ? 'text-blue-700 dark:text-blue-400' : 'text-slate-900 dark:text-white'}`}>
                                            {tone.label}
                                        </p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">{tone.desc}</p>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-slate-900 dark:text-white">Include Hashtags</p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Add relevant hashtags to posts</p>
                            </div>
                            <button
                                onClick={() => setSettings({ ...settings, includeHashtags: !settings.includeHashtags })}
                                className={`relative w-12 h-6 rounded-full transition-colors ${settings.includeHashtags ? 'bg-blue-500' : 'bg-slate-300 dark:bg-slate-600'
                                    }`}
                            >
                                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${settings.includeHashtags ? 'translate-x-6' : 'translate-x-0'
                                    }`} />
                            </button>
                        </div>
                    </div>

                    <button onClick={handleSaveSettings} disabled={saving} className="btn-primary w-full">
                        {saving ? (
                            <span className="flex items-center justify-center gap-2">
                                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                Saving...
                            </span>
                        ) : (
                            'Save Settings'
                        )}
                    </button>
                </div>
            )}

            {/* Profile */}
            {activeTab === 'profile' && (
                <div className="card p-6 space-y-5">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Profile Information</h3>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Full Name</label>
                        <input
                            type="text"
                            className="input"
                            value={profile.name}
                            onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email</label>
                        <input type="email" className="input opacity-60 cursor-not-allowed" value={profile.email} disabled />
                        <p className="text-xs text-slate-400 mt-1">Email cannot be changed</p>
                    </div>
                    <button onClick={handleSaveProfile} disabled={savingProfile} className="btn-primary">
                        {savingProfile ? 'Saving...' : 'Save Profile'}
                    </button>
                </div>
            )}

            {/* Security */}
            {activeTab === 'security' && (
                <div className="card p-6 space-y-5">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Change Password</h3>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Current Password</label>
                        <input
                            type="password"
                            className="input"
                            value={passwords.current}
                            onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                            placeholder="Enter current password"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">New Password</label>
                        <input
                            type="password"
                            className="input"
                            value={passwords.new}
                            onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
                            placeholder="Min. 8 characters"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Confirm New Password</label>
                        <input
                            type="password"
                            className="input"
                            value={passwords.confirm}
                            onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                            placeholder="Repeat new password"
                        />
                    </div>
                    <button onClick={handleChangePassword} disabled={savingPassword} className="btn-primary">
                        {savingPassword ? 'Updating...' : 'Update Password'}
                    </button>
                </div>
            )}
        </div>
    );
}
