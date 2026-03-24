import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { Search, ChevronLeft, FileText, ArrowRight, Loader2, X, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import apiClient from '../../services/apiClient';
import { apiCache } from '../../services/cache';

const stripHtml = (html: string) => html.replace(/<[^>]*>/g, '').replace(/&[^;]+;/g, ' ').trim();

export const CategoryPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const searchRef = useRef<HTMLDivElement>(null);

  const cacheKey = `/articles?categoryId=${id}`;
  const [articles, setArticles] = useState<any[]>(apiCache.get<any[]>(cacheKey) ?? []);
  const [categoryName, setCategoryName] = useState<string>(location.state?.name || '');
  const [loading, setLoading] = useState(!apiCache.get(cacheKey));
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  useEffect(() => {
    const cached = apiCache.get<any[]>(cacheKey);
    if (cached) {
      if (!categoryName && cached.length > 0) setCategoryName(cached[0].category?.name || 'Category');
      setLoading(false);
      return;
    }
    const fetchArticles = async () => {
      try {
        const res = await apiClient.get(cacheKey);
        apiCache.set(cacheKey, res.data);
        setArticles(res.data);
        if (res.data.length > 0 && !categoryName) {
          setCategoryName(res.data[0].category?.name || 'Category');
        }
      } catch (err) {
        console.error('Failed to fetch articles', err);
      } finally {
        setLoading(false);
      }
    };
    fetchArticles();
  }, [id]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredArticles = searchQuery.trim()
    ? articles.filter(a =>
        a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        stripHtml(a.content).toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  return (
    <div className="max-w-5xl mx-auto px-8 py-12 space-y-10">
      {/* Back */}
      <motion.button
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-400 hover:text-blue-600 font-bold text-sm uppercase tracking-wider transition-colors group"
      >
        <ChevronLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
        Back
      </motion.button>

      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <h1 className="text-4xl font-black text-slate-900 tracking-tight">
          {categoryName || 'Category'}
        </h1>
        {!loading && (
          <p className="text-slate-500 font-medium">
            {articles.length} article{articles.length !== 1 ? 's' : ''} available
          </p>
        )}
      </motion.div>

      {/* Search with Dropdown */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        ref={searchRef}
        className="relative"
      >
        <div className="relative group">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value);
              setIsDropdownOpen(true);
            }}
            onFocus={() => searchQuery.trim() && setIsDropdownOpen(true)}
            placeholder={`Search in ${categoryName || 'this category'}...`}
            className="w-full h-14 pl-14 pr-12 bg-white border-2 border-slate-100 focus:border-blue-500 rounded-2xl shadow-sm text-base font-medium outline-none transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => { setSearchQuery(''); setIsDropdownOpen(false); }}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Dropdown Results */}
        <AnimatePresence>
          {isDropdownOpen && searchQuery.trim() && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-100 rounded-2xl shadow-2xl z-50 overflow-hidden"
            >
              {filteredArticles.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="font-black text-slate-400">No articles match "{searchQuery}"</p>
                  <p className="text-xs text-slate-400 font-medium mt-1">Try a different keyword</p>
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-50">
                  {filteredArticles.map(article => (
                    <Link
                      key={article.id}
                      to={`/kb/${article.id}`}
                      className="flex items-start gap-4 p-4 hover:bg-blue-50 transition-colors group"
                      onClick={() => setIsDropdownOpen(false)}
                    >
                      <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 flex-shrink-0 mt-0.5 group-hover:bg-blue-600 group-hover:text-white transition-all">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-black text-slate-900 text-sm">{article.title}</p>
                        <p className="text-xs text-slate-500 font-medium mt-0.5 line-clamp-1">
                          {stripHtml(article.content).slice(0, 100)}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 flex-shrink-0 mt-1 transition-colors" />
                    </Link>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Articles Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-24 gap-3 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <span className="font-bold">Loading articles...</span>
        </div>
      ) : articles.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
          <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
            <FileText className="w-10 h-10" />
          </div>
          <div>
            <p className="font-black text-slate-900 text-xl">No articles yet</p>
            <p className="text-slate-500 font-medium mt-1">This category doesn't have any articles yet.</p>
          </div>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          {articles.map((article, i) => (
            <motion.div
              key={article.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.05 }}
            >
              <Link
                to={`/kb/${article.id}`}
                className="flex flex-col h-full bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:border-blue-500 hover:shadow-md transition-all group"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all">
                    <FileText className="w-5 h-5" />
                  </div>
                  <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                </div>
                <h3 className="text-lg font-black text-slate-900 mb-2 leading-snug">{article.title}</h3>
                <p className="text-sm text-slate-500 font-medium line-clamp-2 flex-1">
                  {stripHtml(article.content).slice(0, 150)}
                </p>
                <div className="flex items-center gap-2 mt-4 text-xs text-slate-400 font-bold">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{format(new Date(article.updatedAt), 'MMM dd, yyyy')}</span>
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
};
