import { useEffect, useState } from 'react';
import {
  Eye,
  Search,
  Star,
  TrendingUp,
  Download,
  MessageSquare,
  Zap,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { motion } from 'motion/react';
import apiClient from '../../services/apiClient';

// ── Helpers ───────────────────────────────────────────────────────────────────

const formatViews = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);

// ── Component ─────────────────────────────────────────────────────────────────

export const AnalyticsPage = () => {
  const [overview, setOverview] = useState<any>(null);
  const [topArticles, setTopArticles] = useState<any[]>([]);
  const [searchTrends, setSearchTrends] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [overviewRes, topRes, trendsRes] = await Promise.all([
          apiClient.get('/analytics/overview'),
          apiClient.get('/analytics/top-articles?limit=5'),
          apiClient.get('/analytics/search-trends?days=7'),
        ]);
        setOverview(overviewRes.data);
        setTopArticles(topRes.data);
        setSearchTrends(trendsRes.data);
      } catch (err) {
        console.error('Failed to load analytics', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const statCards = [
    {
      label: 'Total Views',
      value: overview ? formatViews(overview.totalViews) : '—',
      icon: Eye,
      bg: 'bg-blue-50', text: 'text-blue-600',
    },
    {
      label: 'Published Articles',
      value: overview ? String(overview.publishedArticles) : '—',
      icon: MessageSquare,
      bg: 'bg-emerald-50', text: 'text-emerald-600',
    },
    {
      label: 'Search Success',
      value: searchTrends ? `${searchTrends.successRate}%` : '—',
      icon: Search,
      bg: 'bg-amber-50', text: 'text-amber-600',
    },
    {
      label: 'Total Users',
      value: overview ? String(overview.totalUsers) : '—',
      icon: Zap,
      bg: 'bg-indigo-50', text: 'text-indigo-600',
    },
  ];

  const maxViews = topArticles.length > 0 ? (topArticles[0]?.views || 1) : 1;
  const chartH = 160;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-8">

      {/* ── Page header ────────────────────────────────────────────── */}
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Knowledge Base Analytics</h2>
          <p className="text-slate-500 font-medium">Real-time performance metrics and user engagement insights.</p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm font-bold rounded-xl shadow-sm hover:bg-blue-700 transition-colors"
        >
          <Download className="w-4 h-4" />
          Export Data
        </motion.button>
      </div>

      {/* ── Stat cards ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
          >
            <div className="flex justify-between items-start mb-4">
              <div className={`p-2.5 rounded-xl ${card.bg}`}>
                <card.icon className={`w-5 h-5 ${card.text}`} />
              </div>
              <div className="flex items-center gap-1 text-xs font-bold text-emerald-600">
                <TrendingUp className="w-3 h-3" />
                Live
              </div>
            </div>
            <p className="text-slate-500 text-xs font-black uppercase tracking-wider mb-1">{card.label}</p>
            <h3 className="text-3xl font-black text-slate-900">{card.value}</h3>
          </motion.div>
        ))}
      </div>

      {/* ── Most Viewed + Search Trends ────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Most Viewed Articles */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-black text-slate-900">Most Viewed Articles</h3>
              <p className="text-xs text-slate-400 font-bold mt-0.5">By total view count</p>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50">
              <Eye className="w-3.5 h-3.5 text-blue-600" />
              <span className="text-xs font-black text-blue-600 uppercase tracking-wider">
                {topArticles.length} Articles
              </span>
            </div>
          </div>

          {topArticles.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-slate-400">
              <Eye className="w-10 h-10 mb-2 opacity-30" />
              <p className="text-sm font-bold">No article views yet</p>
            </div>
          ) : (
            <div className="space-y-5">
              {topArticles.map((article: any, i: number) => {
                const pct = Math.round(((article.views ?? 0) / maxViews) * 100);
                return (
                  <motion.div
                    key={article.id}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 + i * 0.07 }}
                  >
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-sm font-bold text-slate-800 truncate pr-4">{article.title}</span>
                      <span className="text-sm font-black text-slate-500 whitespace-nowrap">
                        {(article.views ?? 0).toLocaleString()} views
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-blue-500 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ delay: 0.5 + i * 0.07, duration: 0.6, ease: 'easeOut' }}
                      />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>

        {/* Search Trends */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-black text-slate-900">Search Activity</h3>
              <p className="text-xs text-slate-400 font-bold mt-0.5">Last 7 days</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-blue-50 rounded-xl">
              <span className="text-xs font-black text-blue-700 uppercase tracking-wider">Total Searches</span>
              <span className="text-xl font-black text-blue-700">{searchTrends?.totalSearches ?? 0}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-xl">
              <span className="text-xs font-black text-emerald-700 uppercase tracking-wider">Success Rate</span>
              <span className="text-xl font-black text-emerald-700">{searchTrends?.successRate ?? 100}%</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-red-50 rounded-xl">
              <span className="text-xs font-black text-red-700 uppercase tracking-wider">No Results</span>
              <span className="text-xl font-black text-red-700">{searchTrends?.noResultSearches ?? 0}</span>
            </div>
          </div>

          {/* Top queries */}
          {searchTrends?.topQueries?.length > 0 && (
            <div className="mt-6">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-3">Top Queries</p>
              <div className="space-y-2">
                {searchTrends.topQueries.slice(0, 5).map((q: any, i: number) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="font-bold text-slate-700 truncate pr-2">"{q.query}"</span>
                    <span className="text-xs font-black text-slate-400 whitespace-nowrap">{q.count}×</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* ── Daily Breakdown ────────────────────────────────────────── */}
      {searchTrends?.dailyBreakdown?.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
        >
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-black text-slate-900">Search Volume by Day</h3>
              <p className="text-xs text-slate-400 font-bold mt-0.5">Success vs No Results</p>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 mb-5">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Success</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-200 inline-block" />
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">No Results</span>
            </div>
          </div>

          {/* Bars */}
          <div className="flex items-end justify-between gap-1.5" style={{ height: chartH }}>
            {searchTrends.dailyBreakdown.map((d: any, i: number) => {
              const maxTotal = Math.max(...searchTrends.dailyBreakdown.map((x: any) => x.total), 1);
              const successPct = (d.success / maxTotal) * 100;
              const noResultPct = (d.noResults / maxTotal) * 100;
              const dayLabel = new Date(d.date + 'T00:00:00').toLocaleDateString('en', { weekday: 'short' }).toUpperCase().slice(0, 3);
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex gap-0.5 items-end" style={{ height: chartH - 24 }}>
                    <motion.div
                      className="flex-1 bg-blue-500 rounded-t-md"
                      initial={{ height: 0 }}
                      animate={{ height: `${successPct}%` }}
                      transition={{ delay: 0.5 + i * 0.06, duration: 0.5, ease: 'easeOut' }}
                      title={`${d.success} success`}
                    />
                    <motion.div
                      className="flex-1 bg-slate-200 rounded-t-md"
                      initial={{ height: 0 }}
                      animate={{ height: `${noResultPct}%` }}
                      transition={{ delay: 0.55 + i * 0.06, duration: 0.5, ease: 'easeOut' }}
                      title={`${d.noResults} no results`}
                    />
                  </div>
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">{dayLabel}</span>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* ── Content by Category ─────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.65 }}
        className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
      >
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="text-lg font-black text-slate-900">Overview Summary</h3>
            <p className="text-xs text-slate-400 font-bold mt-0.5">Key metrics at a glance</p>
          </div>
        </div>

        {overview && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { label: 'Total Articles', value: overview.totalArticles, color: 'bg-blue-50 text-blue-700 border-blue-100' },
              { label: 'Published', value: overview.publishedArticles, color: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
              { label: 'Drafts', value: overview.draftArticles, color: 'bg-amber-50 text-amber-700 border-amber-100' },
              { label: 'Categories', value: overview.totalCategories, color: 'bg-indigo-50 text-indigo-700 border-indigo-100' },
              { label: 'Users', value: overview.totalUsers, color: 'bg-purple-50 text-purple-700 border-purple-100' },
            ].map((item) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`p-4 rounded-xl border ${item.color} flex flex-col gap-2`}
              >
                <span className="text-xs font-black uppercase tracking-wider truncate">{item.label}</span>
                <p className="text-2xl font-black">{item.value}</p>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>

    </div>
  );
};
