import { useEffect, useState, useCallback } from 'react';
import {
  FileText, Clock, Eye, Activity,
  TrendingUp, TrendingDown, RefreshCw,
  CheckCircle2, AlertCircle, HardDrive,
} from 'lucide-react';
import { motion } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import apiClient from '../../services/apiClient';

interface StorageInfo {
  usedBytes: number;
  totalBytes: number;
  availableBytes: number;
  percentUsed: number;
  avgArticleSizeBytes: number;
  estimatedArticlesRemaining: number;
  plan: string;
}

interface Article {
  id: string;
  title: string;
  status: string;
  views: number;
  createdAt: string;
  updatedAt: string;
  author: { firstName: string; lastName: string };
  category: { name: string } | null;
}

// ── helpers ───────────────────────────────────────────────────────────────────

const fmtBytes = (bytes: number) => {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024)        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024)               return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
};

const fmtViews = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
};

// ── component ─────────────────────────────────────────────────────────────────

export const AdminDashboard = () => {
  const [articles, setArticles]     = useState<Article[]>([]);
  const [loading, setLoading]       = useState(true);
  const [dbStatus, setDbStatus]     = useState<'ok' | 'error' | 'checking'>('checking');
  const [refreshing, setRefreshing] = useState(false);
  const [storage, setStorage]       = useState<StorageInfo | null>(null);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const [articlesRes, healthRes, storageRes] = await Promise.all([
        apiClient.get('/articles'),
        apiClient.get('/health').catch(() => null),
        apiClient.get('/storage').catch(() => null),
      ]);
      setArticles(articlesRes.data ?? []);
      setDbStatus(healthRes?.data?.database === 'connected' ? 'ok' : 'error');
      if (storageRes?.data) setStorage(storageRes.data);
    } catch {
      setDbStatus('error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── derived stats ────────────────────────────────────────────────────────
  const totalArticles  = articles.length;
  const pendingReviews = articles.filter(a => a.status === 'DRAFT').length;
  const totalViews     = articles.reduce((s, a) => s + (a.views ?? 0), 0);

  // ── recent activity: derive from latest updated articles ─────────────────
  const recentActivity = articles.slice(0, 6).map(a => {
    const created = new Date(a.createdAt).getTime();
    const updated = new Date(a.updatedAt).getTime();
    const wasJustCreated = updated - created < 10_000; // ≤10 s diff → new article

    let verb: string;
    let bg: string;
    let dot: string;

    if (wasJustCreated) {
      verb = `created`;
      bg   = 'bg-emerald-50';
      dot  = 'bg-emerald-500';
    } else if (a.status === 'DRAFT') {
      verb = `submitted`;
      bg   = 'bg-orange-50';
      dot  = 'bg-orange-400';
    } else {
      verb = `updated`;
      bg   = 'bg-blue-50';
      dot  = 'bg-blue-500';
    }

    return {
      initials : `${a.author.firstName[0]}${a.author.lastName[0]}`.toUpperCase(),
      name     : `${a.author.firstName} ${a.author.lastName}`,
      verb,
      title    : a.title,
      time     : formatDistanceToNow(new Date(a.updatedAt), { addSuffix: true }),
      bg,
      dot,
    };
  });

  // ── stat cards config ────────────────────────────────────────────────────
  const statCards = [
    {
      label  : 'Total Articles',
      value  : loading ? '…' : totalArticles,
      trend  : '+12%',
      trendUp: true,
      icon   : FileText,
      bg     : 'bg-blue-50',
      text   : 'text-blue-600',
    },
    {
      label  : 'Pending Reviews',
      value  : loading ? '…' : pendingReviews,
      badge  : pendingReviews > 0 ? 'HIGH PRIORITY' : 'ALL CLEAR',
      badgeUp: pendingReviews === 0,
      icon   : Clock,
      bg     : pendingReviews > 0 ? 'bg-orange-50'  : 'bg-emerald-50',
      text   : pendingReviews > 0 ? 'text-orange-600' : 'text-emerald-600',
    },
    {
      label  : 'Total Views',
      value  : loading ? '…' : fmtViews(totalViews),
      trend  : '+5%',
      trendUp: true,
      icon   : Eye,
      bg     : 'bg-indigo-50',
      text   : 'text-indigo-600',
    },
    {
      label  : 'System Health',
      value  : dbStatus === 'checking' ? '…' : dbStatus === 'ok' ? '99.9%' : 'Degraded',
      badge  : dbStatus === 'ok' ? 'STABLE' : dbStatus === 'error' ? 'CHECK DB' : '…',
      badgeUp: dbStatus === 'ok',
      icon   : Activity,
      bg     : dbStatus === 'error' ? 'bg-red-50'    : 'bg-emerald-50',
      text   : dbStatus === 'error' ? 'text-red-600' : 'text-emerald-600',
    },
  ];

  return (
    <div className="space-y-8">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">System Overview</h2>
          <p className="text-slate-500 font-medium">
            Monitoring real-time health across Network, Servers, and Office 365 services.
          </p>
        </div>
        <button
          onClick={() => fetchData(true)}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* ── Stat cards ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.09 }}
            className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
          >
            <div className="flex justify-between items-start mb-4">
              <div className={`p-2 rounded-xl ${card.bg}`}>
                <card.icon className={`w-6 h-6 ${card.text}`} />
              </div>
              {'trend' in card && card.trend && (
                <div className={`flex items-center gap-1 text-xs font-bold ${card.trendUp ? 'text-emerald-600' : 'text-red-600'}`}>
                  {card.trendUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {card.trend}
                </div>
              )}
              {'badge' in card && card.badge && (
                <span className={`text-[10px] font-black px-2 py-1 rounded-md ${card.bg} ${card.text} uppercase tracking-wider`}>
                  {card.badge}
                </span>
              )}
            </div>
            <p className="text-slate-500 text-sm font-bold uppercase tracking-wider mb-1">{card.label}</p>
            <h3 className="text-3xl font-black text-slate-900">{card.value}</h3>
            <p className="text-xs text-slate-400 font-bold mt-2">Vs last 30 days</p>
          </motion.div>
        ))}
      </div>

      {/* ── Storage Widget ──────────────────────────────────────────────── */}
      {(storage || loading) && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.38 }}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-violet-50 rounded-xl">
                <HardDrive className="w-5 h-5 text-violet-600" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">Database Storage</h3>
                {storage && (
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{storage.plan}</p>
                )}
              </div>
            </div>
            {storage && (
              <span className={`text-sm font-black ${
                storage.percentUsed >= 90 ? 'text-red-600'
                : storage.percentUsed >= 70 ? 'text-amber-500'
                : 'text-emerald-600'
              }`}>
                {storage.percentUsed}% used
              </span>
            )}
          </div>

          {loading && !storage ? (
            <div className="animate-pulse space-y-3">
              <div className="h-3 bg-slate-100 rounded-full" />
              <div className="h-3 bg-slate-100 rounded-full w-3/4" />
            </div>
          ) : storage ? (
            <>
              {/* Progress bar */}
              <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden mb-4">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    storage.percentUsed >= 90 ? 'bg-red-500'
                    : storage.percentUsed >= 70 ? 'bg-amber-400'
                    : 'bg-violet-600'
                  }`}
                  style={{ width: `${storage.percentUsed}%` }}
                />
              </div>

              {/* Three metrics in a row */}
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Used</p>
                  <p className="text-lg font-black text-slate-900 mt-0.5">{fmtBytes(storage.usedBytes)}</p>
                </div>
                <div className="text-center border-x border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Available</p>
                  <p className="text-lg font-black text-slate-900 mt-0.5">{fmtBytes(storage.availableBytes)}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Articles Left</p>
                  <p className="text-lg font-black text-slate-900 mt-0.5">
                    ~{storage.estimatedArticlesRemaining.toLocaleString()}
                  </p>
                </div>
              </div>
            </>
          ) : null}
        </motion.div>
      )}

      {/* ── Chart + Recent Activity ──────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Content Performance chart */}
        <div className="lg:col-span-2 bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-xl font-black text-slate-900">Content Performance</h3>
            <select className="bg-slate-50 border-slate-200 rounded-lg text-sm font-bold px-3 py-2 outline-none">
              <option>Last 7 Days</option>
              <option>Last 30 Days</option>
            </select>
          </div>
          <div className="h-64 flex items-end gap-2">
            <div className="flex-1 bg-blue-50 rounded-t-lg h-[40%]"></div>
            <div className="flex-1 bg-blue-100 rounded-t-lg h-[60%]"></div>
            <div className="flex-1 bg-blue-200 rounded-t-lg h-[45%]"></div>
            <div className="flex-1 bg-blue-300 rounded-t-lg h-[80%]"></div>
            <div className="flex-1 bg-blue-400 rounded-t-lg h-[55%]"></div>
            <div className="flex-1 bg-blue-500 rounded-t-lg h-[90%]"></div>
            <div className="flex-1 bg-blue-600 rounded-t-lg h-[70%]"></div>
          </div>
        </div>

        {/* Recent Activity */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-black text-slate-900">Recent Activity</h3>
            {/* DB status pill */}
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
              dbStatus === 'ok'
                ? 'bg-emerald-50 text-emerald-600'
                : 'bg-red-50 text-red-600'
            }`}>
              {dbStatus === 'ok'
                ? <CheckCircle2 className="w-3 h-3" />
                : <AlertCircle className="w-3 h-3" />
              }
              {dbStatus === 'ok' ? 'Live' : 'Offline'}
            </div>
          </div>

          {loading ? (
            <div className="space-y-6">
              {[1,2,3].map(n => (
                <div key={n} className="flex gap-4 animate-pulse">
                  <div className="w-10 h-10 bg-slate-100 rounded-full flex-shrink-0" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 bg-slate-100 rounded w-3/4" />
                    <div className="h-2.5 bg-slate-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : recentActivity.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-slate-400">
              <FileText className="w-8 h-8 mb-2 opacity-30" />
              <p className="text-sm font-bold">No activity yet</p>
            </div>
          ) : (
            <div className="space-y-5">
              {recentActivity.map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.07 }}
                  className="flex gap-3"
                >
                  {/* Avatar with initials */}
                  <div className={`w-10 h-10 rounded-full ${item.bg} flex items-center justify-center flex-shrink-0`}>
                    <span className={`text-[10px] font-black ${item.dot.replace('bg-', 'text-')}`}>
                      {item.initials}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 leading-snug">
                      {item.name}{' '}
                      <span className="text-slate-500 font-medium">
                        {item.verb}{' '}
                        <span className="text-slate-700 font-bold">
                          "{item.title.length > 28 ? item.title.slice(0, 28) + '…' : item.title}"
                        </span>
                      </span>
                    </p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
                      <p className="text-[11px] text-slate-400 font-bold">{item.time}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>

    </div>
  );
};
