import { useState, useEffect } from 'react';
import {
  User, Building2, Bell, Shield, Palette,
  Save, Loader2, CheckCircle2, Mail, Lock,
  Eye, EyeOff, Globe, Clock, LogOut, AlertTriangle,
  ChevronRight, KeyRound, Smartphone, HardDrive, RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import apiClient from '../../services/apiClient';
import { supabase } from '../../supabaseClient';

// ── Types ─────────────────────────────────────────────────────────────────────

type TabId = 'profile' | 'organization' | 'notifications' | 'security' | 'appearance' | 'storage';
type Theme  = 'light' | 'dark' | 'system';

interface StorageInfo {
  usedBytes: number;
  totalBytes: number;
  availableBytes: number;
  percentUsed: number;
  avgArticleSizeBytes: number;
  estimatedArticlesRemaining: number;
  plan: string;
}

const THEME_KEY = 'kb_theme';

interface NotifPrefs {
  newArticles   : boolean;
  articleUpdates: boolean;
  userActivity  : boolean;
  securityAlerts: boolean;
  weeklyDigest  : boolean;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const NOTIF_KEY = 'kb_notif_prefs';

const defaultNotifs = (): NotifPrefs => {
  try {
    const raw = localStorage.getItem(NOTIF_KEY);
    return raw ? JSON.parse(raw) : {
      newArticles   : true,
      articleUpdates: true,
      userActivity  : false,
      securityAlerts: true,
      weeklyDigest  : false,
    };
  } catch {
    return { newArticles: true, articleUpdates: true, userActivity: false, securityAlerts: true, weeklyDigest: false };
  }
};

// ── Toggle switch ─────────────────────────────────────────────────────────────

const Toggle = ({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) => (
  <button
    onClick={() => onChange(!checked)}
    className={`relative w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none ${
      checked ? 'bg-blue-600' : 'bg-slate-200'
    }`}
  >
    <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 ${
      checked ? 'translate-x-5' : 'translate-x-0'
    }`} />
  </button>
);

// ── Section wrapper ───────────────────────────────────────────────────────────

const Section = ({ title, description, children }: {
  title: string; description: string; children: React.ReactNode;
}) => (
  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
    <div className="px-8 py-6 border-b border-slate-100">
      <h3 className="text-lg font-black text-slate-900">{title}</h3>
      <p className="text-sm text-slate-500 font-medium mt-0.5">{description}</p>
    </div>
    <div className="px-8 py-6">{children}</div>
  </div>
);

// ── Input ─────────────────────────────────────────────────────────────────────

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <label className="block text-xs font-black text-slate-500 uppercase tracking-wider mb-2">{label}</label>
    {children}
  </div>
);

const inputCls = `
  w-full h-11 px-4 bg-slate-50 border border-slate-200
  focus:bg-white focus:border-blue-500 rounded-xl
  text-slate-900 font-medium placeholder:text-slate-400
  transition-all outline-none disabled:opacity-50 disabled:cursor-not-allowed
`.trim();

// ── Main component ────────────────────────────────────────────────────────────

export const SettingsPage = () => {
  const { user, login, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<TabId>('profile');

  // Profile form
  const [firstName,    setFirstName]    = useState(user?.firstName ?? '');
  const [lastName,     setLastName]     = useState(user?.lastName  ?? '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved,  setProfileSaved]  = useState(false);

  // Notifications
  const [notifs,      setNotifs]      = useState<NotifPrefs>(defaultNotifs);
  const [notifSaving, setNotifSaving] = useState(false);

  // Security
  const [showOldPw, setShowOldPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [oldPw,     setOldPw]     = useState('');
  const [newPw,     setNewPw]     = useState('');
  const [pwSaving,  setPwSaving]  = useState(false);

  // Appearance
  const [language, setLanguage] = useState('en');
  const [timezone, setTimezone] = useState('UTC');
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem(THEME_KEY) as Theme) ?? 'light'
  );

  // Storage
  const [storage, setStorage]         = useState<StorageInfo | null>(null);
  const [storageLoading, setStorageLoading] = useState(false);
  const [storageError,   setStorageError]   = useState<string | null>(null);

  // keep form in sync if auth user changes
  useEffect(() => {
    if (user) {
      setFirstName(user.firstName);
      setLastName(user.lastName);
    }
  }, [user]);

  // ── handlers ───────────────────────────────────────────────────────────────

  const saveProfile = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      toast.error('First name and last name are required');
      return;
    }
    setProfileSaving(true);
    try {
      const res = await apiClient.patch('/auth/profile', { firstName, lastName });
      // Refresh the stored user in AuthContext
      const token = localStorage.getItem('token') ?? '';
      login(token, { ...user!, firstName: res.data.firstName, lastName: res.data.lastName });
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 3000);
      toast.success('Profile updated successfully');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setProfileSaving(false);
    }
  };

  const saveNotifications = () => {
    setNotifSaving(true);
    localStorage.setItem(NOTIF_KEY, JSON.stringify(notifs));
    setTimeout(() => {
      setNotifSaving(false);
      toast.success('Notification preferences saved');
    }, 600);
  };

  const changePassword = async () => {
    if (!newPw || newPw.length < 8) {
      toast.error('New password must be at least 8 characters');
      return;
    }
    setPwSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPw });
      if (error) throw error;
      setOldPw('');
      setNewPw('');
      toast.success('Password updated successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update password');
    } finally {
      setPwSaving(false);
    }
  };

  const sendPasswordReset = async () => {
    if (!user?.email) return;
    try {
      await supabase.auth.resetPasswordForEmail(user.email);
      toast.success('Password reset email sent to ' + user.email);
    } catch {
      toast.error('Failed to send reset email');
    }
  };

  // ── theme helpers ───────────────────────────────────────────────────────────

  const applyTheme = (t: Theme) => {
    const dark =
      t === 'dark' ||
      (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  };

  // Re-apply on mount and whenever `theme` changes; listen to OS changes in system mode.
  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyTheme('system');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  const handleThemeChange = (t: Theme) => {
    setTheme(t);
    localStorage.setItem(THEME_KEY, t);
    applyTheme(t);
  };

  // ── storage helpers ─────────────────────────────────────────────────────────

  const fetchStorage = async () => {
    setStorageLoading(true);
    setStorageError(null);
    try {
      const res = await apiClient.get('/storage');
      setStorage(res.data);
    } catch (err: any) {
      setStorageError(err.response?.data?.message ?? 'Failed to load storage info');
    } finally {
      setStorageLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'storage' && !storage && !storageLoading) {
      fetchStorage();
    }
  }, [activeTab]);

  const fmtBytes = (bytes: number) => {
    if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    if (bytes >= 1024 * 1024)        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    if (bytes >= 1024)               return `${(bytes / 1024).toFixed(1)} KB`;
    return `${bytes} B`;
  };

  // ── sidebar tabs ────────────────────────────────────────────────────────────

  const tabs: { id: TabId; icon: React.ElementType; label: string }[] = [
    { id: 'profile',      icon: User,       label: 'My Profile'     },
    { id: 'organization', icon: Building2,  label: 'Organization'   },
    { id: 'notifications',icon: Bell,       label: 'Notifications'  },
    { id: 'security',     icon: Shield,     label: 'Security'       },
    { id: 'appearance',   icon: Palette,    label: 'Appearance'     },
    { id: 'storage',      icon: HardDrive,  label: 'Storage'        },
  ];

  // ── initials avatar ─────────────────────────────────────────────────────────

  const initials = `${(user?.firstName ?? 'A')[0]}${(user?.lastName ?? 'U')[0]}`.toUpperCase();

  return (
    <div className="space-y-6">

      {/* Page header */}
      <div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tight">Settings</h2>
        <p className="text-slate-500 font-medium">Manage your account, preferences and security.</p>
      </div>

      <div className="flex gap-8 items-start">

        {/* ── Sidebar nav ─────────────────────────────────────────────────── */}
        <aside className="w-56 flex-shrink-0 sticky top-24">
          <nav className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {tabs.map((tab, i) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center justify-between px-5 py-3.5 text-sm font-bold transition-all ${
                    i < tabs.length - 1 ? 'border-b border-slate-100' : ''
                  } ${active
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <tab.icon className={`w-4 h-4 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                    {tab.label}
                  </div>
                  {active && <ChevronRight className="w-3.5 h-3.5 text-blue-400" />}
                </button>
              );
            })}
          </nav>

          {/* Logout shortcut */}
          <button
            onClick={logout}
            className="mt-3 w-full flex items-center gap-3 px-5 py-3 rounded-xl text-sm font-bold text-red-500 hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </aside>

        {/* ── Content panel ───────────────────────────────────────────────── */}
        <div className="flex-1 min-w-0 space-y-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >

              {/* ══════════════ PROFILE ══════════════ */}
              {activeTab === 'profile' && (
                <>
                  <Section title="Personal Information" description="Update your display name that appears across the platform.">
                    {/* Avatar */}
                    <div className="flex items-center gap-5 mb-8 pb-8 border-b border-slate-100">
                      <div className="w-20 h-20 rounded-2xl bg-blue-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-600/20">
                        <span className="text-white text-2xl font-black">{initials}</span>
                      </div>
                      <div>
                        <p className="text-lg font-black text-slate-900">{user?.firstName} {user?.lastName}</p>
                        <p className="text-sm text-slate-500 font-medium">{user?.email}</p>
                        <span className={`inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          user?.role === 'ADMIN'
                            ? 'bg-blue-50 text-blue-600'
                            : 'bg-slate-100 text-slate-500'
                        }`}>
                          <Shield className="w-3 h-3" />
                          {user?.role}
                        </span>
                      </div>
                    </div>

                    {/* Name fields */}
                    <div className="grid grid-cols-2 gap-5 mb-6">
                      <Field label="First Name">
                        <input
                          className={inputCls}
                          value={firstName}
                          onChange={e => setFirstName(e.target.value)}
                          placeholder="First name"
                        />
                      </Field>
                      <Field label="Last Name">
                        <input
                          className={inputCls}
                          value={lastName}
                          onChange={e => setLastName(e.target.value)}
                          placeholder="Last name"
                        />
                      </Field>
                    </div>

                    <Field label="Email Address">
                      <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          className={`${inputCls} pl-11`}
                          value={user?.email ?? ''}
                          disabled
                          placeholder="Email"
                        />
                      </div>
                      <p className="text-[11px] text-slate-400 font-medium mt-1.5">
                        Email is managed by your identity provider and cannot be changed here.
                      </p>
                    </Field>

                    <div className="mt-6 flex items-center gap-3">
                      <button
                        onClick={saveProfile}
                        disabled={profileSaving}
                        className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white text-sm font-bold rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-60 shadow-sm"
                      >
                        {profileSaving
                          ? <Loader2 className="w-4 h-4 animate-spin" />
                          : profileSaved
                            ? <CheckCircle2 className="w-4 h-4" />
                            : <Save className="w-4 h-4" />
                        }
                        {profileSaving ? 'Saving…' : profileSaved ? 'Saved!' : 'Save Changes'}
                      </button>
                      {profileSaved && (
                        <motion.span
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="text-xs font-bold text-emerald-600"
                        >
                          Your profile has been updated.
                        </motion.span>
                      )}
                    </div>
                  </Section>

                  {/* Role & Status info card */}
                  <Section title="Account Details" description="Read-only information about your account.">
                    <div className="grid grid-cols-3 gap-4">
                      {[
                        { label: 'Account Role',   value: user?.role ?? '—',          icon: Shield,  color: 'bg-blue-50 text-blue-600'    },
                        { label: 'Account Status', value: user?.status ?? 'ACTIVE',   icon: CheckCircle2, color: 'bg-emerald-50 text-emerald-600' },
                        { label: 'Organization',   value: user?.organization?.name ?? '—', icon: Building2, color: 'bg-indigo-50 text-indigo-600' },
                      ].map(item => (
                        <div key={item.label} className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                          <div className={`w-8 h-8 rounded-lg ${item.color.split(' ')[0]} flex items-center justify-center mb-3`}>
                            <item.icon className={`w-4 h-4 ${item.color.split(' ')[1]}`} />
                          </div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{item.label}</p>
                          <p className="text-sm font-black text-slate-800 mt-0.5">{item.value}</p>
                        </div>
                      ))}
                    </div>
                  </Section>
                </>
              )}

              {/* ══════════════ ORGANIZATION ══════════════ */}
              {activeTab === 'organization' && (
                <Section title="Organization Details" description="Information about your organization on this platform.">
                  <div className="flex items-center gap-4 mb-8 pb-8 border-b border-slate-100">
                    <div className="w-16 h-16 rounded-2xl bg-indigo-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-indigo-600/20">
                      <Building2 className="w-8 h-8 text-white" />
                    </div>
                    <div>
                      <p className="text-xl font-black text-slate-900">{user?.organization?.name ?? '—'}</p>
                      <p className="text-sm text-slate-500 font-medium">Enterprise Knowledge Base</p>
                    </div>
                  </div>

                  <div className="space-y-5">
                    <Field label="Organization Name">
                      <input
                        className={inputCls}
                        value={user?.organization?.name ?? ''}
                        disabled
                      />
                    </Field>

                    <Field label="Organization ID">
                      <input
                        className={`${inputCls} font-mono text-sm`}
                        value={user?.organization?.id ?? ''}
                        disabled
                      />
                    </Field>
                  </div>

                  <div className="mt-8 p-4 bg-amber-50 border border-amber-100 rounded-xl flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-black text-amber-800">Organization settings are managed by a super-admin.</p>
                      <p className="text-xs text-amber-600 font-medium mt-0.5">
                        To update your organization name or billing details, please contact platform support.
                      </p>
                    </div>
                  </div>
                </Section>
              )}

              {/* ══════════════ NOTIFICATIONS ══════════════ */}
              {activeTab === 'notifications' && (
                <Section title="Notification Preferences" description="Choose which events trigger email notifications.">
                  <div className="space-y-1">
                    {([
                      { key: 'newArticles',    label: 'New Articles Published',   desc: 'Get notified when a new article is published to the knowledge base.'   },
                      { key: 'articleUpdates', label: 'Article Updates',          desc: 'Receive alerts when articles you follow are updated or revised.'        },
                      { key: 'userActivity',   label: 'User Activity',            desc: 'Notify me about new user sign-ups and role changes in my organization.' },
                      { key: 'securityAlerts', label: 'Security Alerts',          desc: 'Critical alerts about suspicious login attempts or access violations.'   },
                      { key: 'weeklyDigest',   label: 'Weekly Digest',            desc: 'A weekly summary of the most viewed articles and user engagement.'      },
                    ] as { key: keyof NotifPrefs; label: string; desc: string }[]).map((item, i, arr) => (
                      <div
                        key={item.key}
                        className={`flex items-center justify-between py-5 ${i < arr.length - 1 ? 'border-b border-slate-100' : ''}`}
                      >
                        <div className="pr-8">
                          <p className="text-sm font-bold text-slate-900">{item.label}</p>
                          <p className="text-xs text-slate-500 font-medium mt-0.5">{item.desc}</p>
                        </div>
                        <Toggle
                          checked={notifs[item.key]}
                          onChange={val => setNotifs(prev => ({ ...prev, [item.key]: val }))}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="mt-6">
                    <button
                      onClick={saveNotifications}
                      disabled={notifSaving}
                      className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white text-sm font-bold rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-60 shadow-sm"
                    >
                      {notifSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      {notifSaving ? 'Saving…' : 'Save Preferences'}
                    </button>
                  </div>
                </Section>
              )}

              {/* ══════════════ SECURITY ══════════════ */}
              {activeTab === 'security' && (
                <>
                  <Section title="Change Password" description="Update your login password. Must be at least 8 characters.">
                    <div className="space-y-5">
                      <Field label="Current Password">
                        <div className="relative">
                          <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <input
                            type={showOldPw ? 'text' : 'password'}
                            className={`${inputCls} pl-11 pr-11`}
                            value={oldPw}
                            onChange={e => setOldPw(e.target.value)}
                            placeholder="Enter current password"
                          />
                          <button
                            onClick={() => setShowOldPw(v => !v)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            {showOldPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </Field>
                      <Field label="New Password">
                        <div className="relative">
                          <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <input
                            type={showNewPw ? 'text' : 'password'}
                            className={`${inputCls} pl-11 pr-11`}
                            value={newPw}
                            onChange={e => setNewPw(e.target.value)}
                            placeholder="Min 8 characters"
                          />
                          <button
                            onClick={() => setShowNewPw(v => !v)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        {/* Password strength bar */}
                        {newPw.length > 0 && (
                          <div className="mt-2 flex gap-1">
                            {[1,2,3,4].map(n => (
                              <div
                                key={n}
                                className={`h-1 flex-1 rounded-full transition-colors ${
                                  newPw.length >= n * 3
                                    ? newPw.length >= 12 ? 'bg-emerald-500'
                                      : newPw.length >= 8  ? 'bg-amber-400'
                                      : 'bg-red-400'
                                    : 'bg-slate-100'
                                }`}
                              />
                            ))}
                            <span className="ml-2 text-[10px] font-black text-slate-400">
                              {newPw.length < 8 ? 'Too short' : newPw.length < 12 ? 'Good' : 'Strong'}
                            </span>
                          </div>
                        )}
                      </Field>
                    </div>

                    <div className="mt-6 flex items-center gap-4">
                      <button
                        onClick={changePassword}
                        disabled={pwSaving || !newPw || !oldPw}
                        className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white text-sm font-bold rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 shadow-sm"
                      >
                        {pwSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                        {pwSaving ? 'Updating…' : 'Update Password'}
                      </button>
                      <button
                        onClick={sendPasswordReset}
                        className="text-sm font-bold text-blue-600 hover:underline"
                      >
                        Send reset email instead
                      </button>
                    </div>
                  </Section>

                  <Section title="Active Sessions" description="Devices currently signed in to your account.">
                    {[
                      { device: 'Current Session',     icon: Globe,       location: 'Your current browser', active: true  },
                      { device: 'Mobile Device',        icon: Smartphone,  location: 'Last seen 2 days ago',  active: false },
                    ].map(s => (
                      <div key={s.device} className={`flex items-center justify-between py-4 ${s.device !== 'Mobile Device' ? 'border-b border-slate-100' : ''}`}>
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${s.active ? 'bg-emerald-50' : 'bg-slate-100'}`}>
                            <s.icon className={`w-5 h-5 ${s.active ? 'text-emerald-600' : 'text-slate-400'}`} />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
                              {s.device}
                              {s.active && (
                                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 text-[9px] font-black uppercase tracking-wider rounded-full">
                                  Active Now
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-400 font-medium">{s.location}</p>
                          </div>
                        </div>
                        {!s.active && (
                          <button className="text-xs font-bold text-red-500 hover:underline">Revoke</button>
                        )}
                      </div>
                    ))}
                  </Section>
                </>
              )}

              {/* ══════════════ STORAGE ══════════════ */}
              {activeTab === 'storage' && (
                <Section
                  title="Database Storage"
                  description="Real-time storage usage pulled directly from your Supabase PostgreSQL database."
                >
                  {/* Refresh button */}
                  <div className="flex justify-end mb-6">
                    <button
                      onClick={fetchStorage}
                      disabled={storageLoading}
                      className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors disabled:opacity-50"
                    >
                      <RefreshCw className={`w-4 h-4 ${storageLoading ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                  </div>

                  {storageError && (
                    <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-100 rounded-xl mb-6">
                      <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                      <p className="text-sm font-bold text-red-700">{storageError}</p>
                    </div>
                  )}

                  {storageLoading && !storage && (
                    <div className="flex items-center justify-center py-16">
                      <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                    </div>
                  )}

                  {storage && (
                    <>
                      {/* Gauge */}
                      <div className="flex flex-col items-center mb-8">
                        <div className="relative w-40 h-40">
                          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                            <circle
                              cx="50" cy="50" r="40"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="10"
                              className="text-slate-100"
                            />
                            <circle
                              cx="50" cy="50" r="40"
                              fill="none"
                              strokeWidth="10"
                              strokeLinecap="round"
                              strokeDasharray={`${2 * Math.PI * 40}`}
                              strokeDashoffset={`${2 * Math.PI * 40 * (1 - storage.percentUsed / 100)}`}
                              className={
                                storage.percentUsed >= 90 ? 'stroke-red-500'
                                : storage.percentUsed >= 70 ? 'stroke-amber-400'
                                : 'stroke-blue-600'
                              }
                              style={{ transition: 'stroke-dashoffset 0.8s ease' }}
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-3xl font-black text-slate-900">{storage.percentUsed}%</span>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Used</span>
                          </div>
                        </div>
                        <p className="mt-3 text-sm font-bold text-slate-500">
                          {fmtBytes(storage.usedBytes)} of {fmtBytes(storage.totalBytes)}
                        </p>
                        <span className="mt-1 px-3 py-1 bg-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-wider rounded-full">
                          {storage.plan}
                        </span>
                      </div>

                      {/* Progress bar */}
                      <div className="mb-8">
                        <div className="flex justify-between text-xs font-bold text-slate-500 mb-2">
                          <span>Used: {fmtBytes(storage.usedBytes)}</span>
                          <span>Available: {fmtBytes(storage.availableBytes)}</span>
                        </div>
                        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${
                              storage.percentUsed >= 90 ? 'bg-red-500'
                              : storage.percentUsed >= 70 ? 'bg-amber-400'
                              : 'bg-blue-600'
                            }`}
                            style={{ width: `${storage.percentUsed}%` }}
                          />
                        </div>
                      </div>

                      {/* Stat cards */}
                      <div className="grid grid-cols-3 gap-4 mb-6">
                        {[
                          { label: 'Used',                  value: fmtBytes(storage.usedBytes),             icon: HardDrive,   color: 'bg-blue-50 text-blue-600'     },
                          { label: 'Available',             value: fmtBytes(storage.availableBytes),        icon: CheckCircle2,color: 'bg-emerald-50 text-emerald-600'},
                          { label: 'Avg Article Size',      value: fmtBytes(storage.avgArticleSizeBytes),   icon: Save,        color: 'bg-indigo-50 text-indigo-600'  },
                        ].map(item => (
                          <div key={item.label} className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                            <div className={`w-8 h-8 rounded-lg ${item.color.split(' ')[0]} flex items-center justify-center mb-3`}>
                              <item.icon className={`w-4 h-4 ${item.color.split(' ')[1]}`} />
                            </div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{item.label}</p>
                            <p className="text-sm font-black text-slate-800 mt-0.5">{item.value}</p>
                          </div>
                        ))}
                      </div>

                      {/* Articles estimate */}
                      <div className="p-5 bg-blue-50 border border-blue-100 rounded-xl flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
                          <HardDrive className="w-6 h-6 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-sm font-black text-blue-900">
                            ~{storage.estimatedArticlesRemaining.toLocaleString()} more articles can be created
                          </p>
                          <p className="text-xs text-blue-600 font-medium mt-0.5">
                            Based on average article size of {fmtBytes(storage.avgArticleSizeBytes)} and {fmtBytes(storage.availableBytes)} available.
                          </p>
                        </div>
                      </div>

                      {storage.percentUsed >= 80 && (
                        <div className="mt-4 p-4 bg-amber-50 border border-amber-100 rounded-xl flex items-start gap-3">
                          <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-black text-amber-800">Storage is running low</p>
                            <p className="text-xs text-amber-600 font-medium mt-0.5">
                              Consider upgrading to the Supabase Pro plan (8 GB) or archiving old articles.
                            </p>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </Section>
              )}

              {/* ══════════════ APPEARANCE ══════════════ */}
              {activeTab === 'appearance' && (
                <>
                  <Section title="Language & Region" description="Set your preferred language and timezone.">
                    <div className="space-y-5">
                      <Field label="Language">
                        <div className="relative">
                          <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <select
                            value={language}
                            onChange={e => setLanguage(e.target.value)}
                            className={`${inputCls} pl-11 appearance-none`}
                          >
                            <option value="en">English (US)</option>
                            <option value="en-gb">English (UK)</option>
                            <option value="fr">French</option>
                            <option value="de">German</option>
                            <option value="es">Spanish</option>
                          </select>
                        </div>
                      </Field>

                      <Field label="Timezone">
                        <div className="relative">
                          <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <select
                            value={timezone}
                            onChange={e => setTimezone(e.target.value)}
                            className={`${inputCls} pl-11 appearance-none`}
                          >
                            <option value="UTC">UTC (Coordinated Universal Time)</option>
                            <option value="EST">EST (Eastern Standard Time)</option>
                            <option value="PST">PST (Pacific Standard Time)</option>
                            <option value="IST">IST (India Standard Time)</option>
                            <option value="CET">CET (Central European Time)</option>
                            <option value="AEST">AEST (Australian Eastern Time)</option>
                          </select>
                        </div>
                      </Field>
                    </div>

                    <div className="mt-6">
                      <button
                        onClick={() => toast.success('Preferences saved')}
                        className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white text-sm font-bold rounded-xl hover:bg-blue-700 transition-colors shadow-sm"
                      >
                        <Save className="w-4 h-4" />
                        Save Preferences
                      </button>
                    </div>
                  </Section>

                  <Section title="Theme" description="Choose how the interface looks for you.">
                    <div className="grid grid-cols-3 gap-4">
                      {([
                        {
                          id: 'light' as Theme,
                          label: 'Light',
                          previewBg: '#f8fafc',
                          previewBorder: '#e2e8f0',
                          dotColor: '#1e293b',
                        },
                        {
                          id: 'system' as Theme,
                          label: 'System',
                          previewBg: 'linear-gradient(135deg, #f8fafc 50%, #1e293b 50%)',
                          previewBorder: '#94a3b8',
                          dotColor: '#64748b',
                        },
                        {
                          id: 'dark' as Theme,
                          label: 'Dark',
                          previewBg: '#0f172a',
                          previewBorder: '#334155',
                          dotColor: '#f1f5f9',
                        },
                      ] as const).map(t => {
                        const isActive = theme === t.id;
                        return (
                          <button
                            key={t.id}
                            onClick={() => handleThemeChange(t.id)}
                            className={`p-4 rounded-xl border-2 text-left transition-all hover:border-blue-400 ${
                              isActive
                                ? 'border-blue-500 ring-2 ring-blue-100'
                                : 'border-slate-200'
                            }`}
                          >
                            {/* Preview thumbnail — uses inline styles so it always shows the
                                correct colours regardless of the current active theme. */}
                            <div
                              className="w-full h-16 rounded-lg border mb-3 flex items-center justify-center"
                              style={{ background: t.previewBg, borderColor: t.previewBorder }}
                            >
                              <div
                                className="w-6 h-6 rounded-full opacity-70"
                                style={{ backgroundColor: t.dotColor }}
                              />
                            </div>
                            <p className="text-sm font-black text-slate-700">{t.label}</p>
                            {isActive && (
                              <p className="text-[10px] font-bold text-blue-600 mt-0.5">Currently Active</p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </Section>
                </>
              )}

            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
