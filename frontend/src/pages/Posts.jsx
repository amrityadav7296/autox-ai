import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';

const STATUS_COLORS = {
    posted: 'badge-success',
    failed: 'badge-error',
    pending: 'badge-pending',
    skipped: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

// ─── PostCard ────────────────────────────────────────────────────────────────
function PostCard({ post, onDelete }) {
    const [deleting, setDeleting] = useState(false);

    const handleDelete = async () => {
        if (!confirm('Delete this post from history?')) return;
        setDeleting(true);
        try {
            await api.delete(`/posts/${post._id}`);
            onDelete(post._id);
            toast.success('Post deleted');
        } catch {
            toast.error('Delete failed');
        } finally {
            setDeleting(false);
        }
    };

    return (
        <div className="card p-5 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between gap-3 mb-3">
                <span className={STATUS_COLORS[post.status] || STATUS_COLORS.pending}>
                    {post.status}
                </span>
                <div className="flex items-center gap-2">
                    {post.tweetId && (
                        <a
                            href={`https://x.com/i/web/status/${post.tweetId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-blue-500 hover:text-blue-600 font-medium"
                        >
                            View on 𝕏
                        </a>
                    )}
                    <button
                        onClick={handleDelete}
                        disabled={deleting}
                        className="text-slate-400 hover:text-red-500 transition-colors"
                        aria-label="Delete post"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                    </button>
                </div>
            </div>

            <p className="text-sm text-slate-900 dark:text-white leading-relaxed">{post.content}</p>

            {post.sourceArticle?.title && (
                <div className="mt-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wide mb-1">
                        Source • {post.sourceArticle.category}
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">
                        {post.sourceArticle.title}
                    </p>
                    {post.sourceArticle.url && (
                        <a
                            href={post.sourceArticle.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-blue-500 hover:underline mt-1 block"
                        >
                            {post.sourceArticle.source}
                        </a>
                    )}
                </div>
            )}

            {post.status === 'failed' && post.errorMessage && (
                <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
                    <p className="text-xs text-red-600 dark:text-red-400">{post.errorMessage}</p>
                </div>
            )}

            <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                <span>{new Date(post.createdAt).toLocaleString()}</span>
                {post.retryCount > 0 && <span>Retried {post.retryCount}×</span>}
            </div>
        </div>
    );
}

// ─── ConnectXBanner ──────────────────────────────────────────────────────────
function ConnectXBanner({ onConnect, connecting }) {
    return (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-600 p-6 text-center space-y-3">
            <div className="text-4xl">𝕏</div>
            <div>
                <p className="font-semibold text-slate-900 dark:text-white">X Account Not Connected</p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Connect your X account to post tweets directly from creator inspiration
                </p>
            </div>
            <button
                onClick={onConnect}
                disabled={connecting}
                className="btn-primary mx-auto px-6"
            >
                {connecting ? (
                    <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Connecting...
                    </span>
                ) : '𝕏 Connect X Account'}
            </button>
        </div>
    );
}

// ─── CreatorCard ─────────────────────────────────────────────────────────────
function CreatorCard({ creator, onDelete, onToggle, onGenerate, xConnected, onConnectX }) {
    const [generating, setGenerating] = useState(false);
    const [topic, setTopic] = useState('');
    const [showTopicInput, setShowTopicInput] = useState(false);

    const handlePostNowClick = () => {
        if (!xConnected) {
            onConnectX();
            return;
        }
        setShowTopicInput((v) => !v);
    };

    const handleGenerate = async () => {
        setGenerating(true);
        try {
            const { data } = await api.post(`/creator/${creator._id}/generate`, {
                topic: topic.trim() || 'India trending news today',
            });
            toast.success('Tweet posted successfully!');
            setShowTopicInput(false);
            setTopic('');
            onGenerate && onGenerate(data);
        } catch (err) {
            const resp = err.response?.data;
            if (resp?.needsXConnect) {
                toast.error('Connect your X account first');
                onConnectX();
            } else if (resp?.creditsDepleted) {
                toast.error(
                    (t) => (
                        <span>
                            X API credits depleted.{' '}
                            <a
                                href="https://developer.twitter.com/en/portal/products"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline font-semibold"
                                onClick={() => toast.dismiss(t.id)}
                            >
                                Upgrade plan →
                            </a>
                            {resp.content && (
                                <div className="mt-1 text-xs opacity-80">Generated text copied to clipboard.</div>
                            )}
                        </span>
                    ),
                    { duration: 8000 }
                );
                // Copy generated content to clipboard so it's not lost
                if (resp.content) {
                    navigator.clipboard?.writeText(resp.content).catch(() => { });
                }
            } else {
                toast.error(resp?.message || 'Failed to generate post');
            }
        } finally {
            setGenerating(false);
        }
    };

    const handleToggleClick = () => {
        if (!xConnected) {
            onConnectX();
            return;
        }
        onToggle(creator._id);
    };

    return (
        <div className="card p-4">
            <div className="flex items-center justify-between gap-3">
                {/* Avatar + info */}
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                        {creator.xHandle[0].toUpperCase()}
                    </div>
                    <div className="min-w-0">
                        <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                            @{creator.xHandle}
                        </p>
                        {creator.label && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{creator.label}</p>
                        )}
                        {creator.styleProfile?.sampleTweets?.length > 0 ? (
                            <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">
                                ✓ Style learned ({creator.styleProfile.sampleTweets.length} samples)
                            </p>
                        ) : (
                            <p className="text-xs text-slate-400 mt-0.5">Style will be fetched on first post</p>
                        )}
                    </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 flex-shrink-0">
                    {/* Auto toggle */}
                    <div className="flex flex-col items-center gap-0.5">
                        <button
                            onClick={handleToggleClick}
                            title={
                                !xConnected
                                    ? 'Connect X account to enable auto'
                                    : creator.autoEnabled
                                        ? 'Auto ON — click to disable'
                                        : 'Auto OFF — click to enable'
                            }
                            className={`relative w-10 h-5 rounded-full transition-colors ${creator.autoEnabled && xConnected
                                ? 'bg-blue-500'
                                : 'bg-slate-300 dark:bg-slate-600'
                                }`}
                        >
                            <span
                                className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${creator.autoEnabled && xConnected ? 'translate-x-5' : 'translate-x-0'
                                    }`}
                            />
                        </button>
                        <span className="text-[10px] text-slate-400">Auto</span>
                    </div>

                    {/* Post Now / Connect button */}
                    <button
                        onClick={handlePostNowClick}
                        className={`text-xs py-1.5 px-3 rounded-lg font-medium transition-all ${xConnected
                            ? 'btn-secondary'
                            : 'bg-black text-white hover:bg-slate-800 dark:bg-white dark:text-black dark:hover:bg-slate-200'
                            }`}
                    >
                        {xConnected ? (showTopicInput ? 'Cancel' : 'Post Now') : '𝕏 Connect'}
                    </button>

                    {/* Delete */}
                    <button
                        onClick={() => onDelete(creator._id)}
                        className="text-slate-400 hover:text-red-500 transition-colors p-1"
                        title="Remove creator"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Topic input — shown only when X connected and Post Now clicked */}
            {showTopicInput && xConnected && (
                <div className="mt-3 space-y-2">
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && !generating && handleGenerate()}
                            placeholder="Topic (e.g. Delhi floods, IPL 2025) — leave blank for trending India news"
                            className="input text-sm flex-1"
                            autoFocus
                        />
                        <button
                            onClick={handleGenerate}
                            disabled={generating}
                            className="btn-primary text-sm py-2 px-4 flex-shrink-0"
                        >
                            {generating ? (
                                <span className="flex items-center gap-1.5">
                                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Posting…
                                </span>
                            ) : 'Post'}
                        </button>
                    </div>
                    <p className="text-xs text-slate-400">
                        AI will fetch @{creator.xHandle}'s recent tweets, study their style, and post in that voice on your account.
                    </p>
                </div>
            )}
        </div>
    );
}

// ─── CreatorInspirationSection ────────────────────────────────────────────────
function CreatorInspirationSection() {
    const { user, updateUser } = useAuth();
    const [creators, setCreators] = useState([]);
    const [loading, setLoading] = useState(true);
    const [handle, setHandle] = useState('');
    const [label, setLabel] = useState('');
    const [adding, setAdding] = useState(false);
    const [connecting, setConnecting] = useState(false);
    const [showForm, setShowForm] = useState(false);

    const xConnected = !!user?.xConnected;

    useEffect(() => {
        fetchCreators();
    }, []);

    const fetchCreators = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/creator');
            setCreators(data.creators);
        } catch {
            toast.error('Failed to load creators');
        } finally {
            setLoading(false);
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

    const handleAdd = async () => {
        if (!handle.trim()) return toast.error('Enter an X handle');
        setAdding(true);
        try {
            const { data } = await api.post('/creator', {
                xHandle: handle.trim(),
                label: label.trim(),
            });
            setCreators((prev) => [data.creator, ...prev]);
            setHandle('');
            setLabel('');
            setShowForm(false);
            toast.success(`@${data.creator.xHandle} added!`);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to add creator');
        } finally {
            setAdding(false);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Remove this creator?')) return;
        try {
            await api.delete(`/creator/${id}`);
            setCreators((prev) => prev.filter((c) => c._id !== id));
            toast.success('Creator removed');
        } catch {
            toast.error('Failed to remove');
        }
    };

    const handleToggle = async (id) => {
        try {
            const { data } = await api.patch(`/creator/${id}/toggle`);
            setCreators((prev) =>
                prev.map((c) => (c._id === id ? { ...c, autoEnabled: data.autoEnabled } : c))
            );
            toast.success(data.autoEnabled ? 'Auto-posting enabled for this creator' : 'Auto-posting disabled');
        } catch {
            toast.error('Failed to toggle');
        }
    };

    return (
        <div className="card p-6 space-y-4">
            {/* Section header */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <span className="text-lg">🎭</span>
                        Creator Style Inspiration
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Add any X creator — AI studies their style and posts in their voice on your account
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {/* X connection status pill */}
                    {xConnected ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            @{user.xUsername}
                        </span>
                    ) : (
                        <button
                            onClick={handleConnectX}
                            disabled={connecting}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-black text-white hover:bg-slate-800 dark:bg-white dark:text-black dark:hover:bg-slate-200 transition-colors"
                        >
                            {connecting ? (
                                <>
                                    <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin dark:border-black/30 dark:border-t-black" />
                                    Connecting…
                                </>
                            ) : (
                                <>𝕏 Connect X Account</>
                            )}
                        </button>
                    )}
                    <button
                        onClick={() => setShowForm((v) => !v)}
                        className="btn-primary text-sm py-2 px-4"
                    >
                        {showForm ? 'Cancel' : '+ Add Creator'}
                    </button>
                </div>
            </div>

            {/* X not connected — full banner (only when no creators yet) */}
            {!xConnected && creators.length === 0 && !loading && (
                <ConnectXBanner onConnect={handleConnectX} connecting={connecting} />
            )}

            {/* X not connected notice (when creators exist) */}
            {!xConnected && creators.length > 0 && (
                <div className="flex items-center justify-between gap-3 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-800">
                    <div className="flex items-center gap-2">
                        <span className="text-amber-500 text-base">⚠️</span>
                        <p className="text-sm text-amber-700 dark:text-amber-400">
                            Connect your X account to post tweets from creator inspiration
                        </p>
                    </div>
                    <button
                        onClick={handleConnectX}
                        disabled={connecting}
                        className="flex-shrink-0 text-xs font-medium px-3 py-1.5 bg-black text-white rounded-lg hover:bg-slate-800 dark:bg-white dark:text-black transition-colors"
                    >
                        {connecting ? 'Connecting…' : 'Connect 𝕏'}
                    </button>
                </div>
            )}

            {/* Add creator form */}
            {showForm && (
                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl space-y-3 border border-slate-200 dark:border-slate-700">
                    <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                            X Handle *
                        </label>
                        <input
                            type="text"
                            value={handle}
                            onChange={(e) => setHandle(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && !adding && handleAdd()}
                            placeholder="e.g. narendramodi  or  @abhinaymaths"
                            className="input text-sm"
                            autoFocus
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                            Label (optional)
                        </label>
                        <input
                            type="text"
                            value={label}
                            onChange={(e) => setLabel(e.target.value)}
                            placeholder="e.g. PM Modi, Math Teacher, Tech Influencer..."
                            className="input text-sm"
                        />
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={handleAdd}
                            disabled={adding}
                            className="btn-primary text-sm py-2 px-5"
                        >
                            {adding ? (
                                <span className="flex items-center gap-1.5">
                                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Adding…
                                </span>
                            ) : 'Add Creator'}
                        </button>
                        <button onClick={() => setShowForm(false)} className="btn-secondary text-sm py-2 px-4">
                            Cancel
                        </button>
                    </div>
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                        ⚠️ The creator's account must be public. AI will read their recent tweets to learn their style.
                    </p>
                </div>
            )}

            {/* Creator list */}
            {loading ? (
                <div className="flex items-center justify-center py-8">
                    <div className="w-6 h-6 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                </div>
            ) : creators.length === 0 && !showForm ? (
                <div className="text-center py-8 text-slate-400 dark:text-slate-500">
                    <p className="text-3xl mb-2">🎭</p>
                    <p className="text-sm">No creators added yet.</p>
                    <p className="text-xs mt-1">Add a creator's X handle to start posting in their style.</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {creators.map((creator) => (
                        <CreatorCard
                            key={creator._id}
                            creator={creator}
                            xConnected={xConnected}
                            onDelete={handleDelete}
                            onToggle={handleToggle}
                            onConnectX={handleConnectX}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

// ─── Posts page ───────────────────────────────────────────────────────────────
export default function Posts() {
    const [posts, setPosts] = useState([]);
    const [pagination, setPagination] = useState({ total: 0, pages: 1, page: 1 });
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);

    const fetchPosts = useCallback(async () => {
        setLoading(true);
        try {
            const params = { page, limit: 15 };
            if (statusFilter) params.status = statusFilter;
            const { data } = await api.get('/posts', { params });
            setPosts(data.posts);
            setPagination(data.pagination);
        } catch {
            toast.error('Failed to load posts');
        } finally {
            setLoading(false);
        }
    }, [page, statusFilter]);

    useEffect(() => {
        fetchPosts();
    }, [fetchPosts]);

    const handleDelete = (id) => {
        setPosts((prev) => prev.filter((p) => p._id !== id));
        setPagination((prev) => ({ ...prev, total: prev.total - 1 }));
    };

    const filters = [
        { value: '', label: 'All' },
        { value: 'posted', label: 'Posted' },
        { value: 'failed', label: 'Failed' },
        { value: 'pending', label: 'Pending' },
    ];

    return (
        <div className="max-w-3xl space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between gap-4 flex-wrap">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                    {pagination.total} total posts
                </p>

                {/* Status filter */}
                <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                    {filters.map((f) => (
                        <button
                            key={f.value}
                            onClick={() => { setStatusFilter(f.value); setPage(1); }}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${statusFilter === f.value
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Posts list */}
            {loading ? (
                <div className="flex items-center justify-center py-16">
                    <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                </div>
            ) : posts.length === 0 ? (
                <div className="card p-12 text-center">
                    <p className="text-4xl mb-3">📭</p>
                    <p className="text-slate-500 dark:text-slate-400">No posts found</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {posts.map((post) => (
                        <PostCard key={post._id} post={post} onDelete={handleDelete} />
                    ))}
                </div>
            )}

            {/* Pagination */}
            {pagination.pages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-2">
                    <button
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={page === 1}
                        className="btn-secondary py-2 px-4 text-sm disabled:opacity-40"
                    >
                        Previous
                    </button>
                    <span className="text-sm text-slate-500 dark:text-slate-400">
                        Page {page} of {pagination.pages}
                    </span>
                    <button
                        onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
                        disabled={page === pagination.pages}
                        className="btn-secondary py-2 px-4 text-sm disabled:opacity-40"
                    >
                        Next
                    </button>
                </div>
            )}

            {/* ── Creator Style Inspiration ── */}
            <CreatorInspirationSection />
        </div>
    );
}
