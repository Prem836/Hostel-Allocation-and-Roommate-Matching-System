'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Building2,
  ClipboardList,
  FileCheck2,
  LayoutGrid,
  BarChart2,
  LogOut,
  LogIn,
  Bell,
  Menu,
  X,
  Home,
  TrendingUp,
  ChevronDown,
  Users,
  Sun,
  Moon,
  Check,
  CheckCheck,
  type LucideIcon,
} from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/components/ThemeProvider';
import { api } from '@/lib/api';

interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  sentAt: string;
}

const STAFF_ROLES = ['WARDEN', 'CHIEF_WARDEN', 'HOSTEL_ADMIN', 'SYSADMIN'];

const NAV_LINKS: {
  href: string;
  label: string;
  icon: LucideIcon;
  audience: 'all' | 'student' | 'staff';
}[] = [
  { href: '/', label: 'Home', icon: Home, audience: 'all' },
  { href: '/student/apply', label: 'Room Application', icon: ClipboardList, audience: 'student' },
  { href: '/student/status', label: 'Application Status', icon: TrendingUp, audience: 'student' },
  { href: '/student/result', label: 'Allotment Letter', icon: FileCheck2, audience: 'student' },
  { href: '/inventory', label: 'Hostel Directory', icon: Building2, audience: 'all' },
  { href: '/warden/floor-map', label: 'Warden Desk', icon: LayoutGrid, audience: 'staff' },
  { href: '/warden/applications', label: 'Applications', icon: Users, audience: 'staff' },
  { href: '/admin/analytics', label: 'Occupancy Reports', icon: BarChart2, audience: 'staff' },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useTheme();
  const shouldReduceMotion = useReducedMotion();

  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(true);
  const controlsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const updateVisibility = () => {
      setIsTabVisible(document.visibilityState === 'visible');
    };
    updateVisibility();
    document.addEventListener('visibilitychange', updateVisibility);
    return () => document.removeEventListener('visibilitychange', updateVisibility);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (controlsRef.current && !controlsRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const { data: notifications } = useQuery<NotificationItem[]>({
    queryKey: ['my-notifications', user?._id],
    queryFn: async () => {
      const res = await api.get('/publication/notifications');
      return res.data.data as NotificationItem[];
    },
    enabled: !!user,
    refetchInterval: isTabVisible ? 30_000 : false,
  });

  const markReadMutation = useMutation({
    mutationFn: (notificationId: string) =>
      api.patch(`/publication/notifications/${notificationId}/read`),
    onSuccess: (_data, notificationId) => {
      queryClient.setQueryData<NotificationItem[]>(
        ['my-notifications', user?._id],
        (prev) => (prev ? prev.filter((item) => item._id !== notificationId) : [])
      );
      queryClient.invalidateQueries({ queryKey: ['my-notifications', user?._id] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.patch('/publication/notifications/read-all'),
    onSuccess: () => {
      queryClient.setQueryData<NotificationItem[]>(['my-notifications', user?._id], []);
      queryClient.invalidateQueries({ queryKey: ['my-notifications', user?._id] });
    },
  });

  const handleLogout = async () => {
    setProfileOpen(false);
    setNotifOpen(false);
    await logout();
    router.push('/auth');
  };

  const isStaff = Boolean(user && STAFF_ROLES.includes(user.role));
  const visibleLinks = NAV_LINKS.filter((item) => {
    if (item.audience === 'staff') return isStaff;
    if (item.audience === 'student') return !isStaff;
    return true;
  });

  const notifCount = notifications?.length || 0;

  return (
    <header className="no-print sticky top-0 z-40 w-full bg-gradient-to-b from-background/95 via-background/75 to-transparent">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-2 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Minimal architectural emblem + Portal title */}
        <Link href="/" className="flex items-center gap-2 group min-w-0 shrink">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-surface/50 border border-border/20 text-text flex items-center justify-center shrink-0 group-hover:border-border/40 transition">
            <Building2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-text leading-none tracking-tight truncate">
              <span className="hidden sm:inline">Campus Residence Portal</span>
              <span className="sm:hidden">Campus Residence</span>
            </p>
            <p className="text-[10px] font-medium text-muted mt-1 hidden xl:block whitespace-nowrap">
              Hostel Allotment &amp; Roommate Matching
            </p>
          </div>
        </Link>

        {/* Center: Floating glass-pill navigation (single backdrop-blur container) */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-0.5 glass-pill p-1 min-w-0"
        >
          {visibleLinks.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative px-2.5 xl:px-3 py-1.5 rounded-pill text-[11px] xl:text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active ? 'text-pill-active-text' : 'text-text/80 hover:text-text'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={shouldReduceMotion ? undefined : 'nav-pill'}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-pill-active border border-border/25 rounded-pill shadow-sm"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10 shrink-0" />
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right: Theme toggle, Bell count badge, Avatar dropdown */}
        <div ref={controlsRef} className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-1.5 sm:p-2 rounded-full bg-surface/40 border border-border/20 text-text hover:bg-surface/65 hover:border-border/35 transition shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-warning" />
            ) : (
              <Moon className="w-4 h-4 text-text" />
            )}
          </button>

          {user ? (
            <>
              {/* Notification Bell with numeric count badge */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setProfileOpen(false);
                  }}
                  aria-label={`Open notifications${notifCount > 0 ? `, ${notifCount} unread` : ''}`}
                  aria-expanded={notifOpen}
                  className="p-1.5 sm:p-2 rounded-full bg-surface/40 border border-border/20 text-text hover:bg-surface/65 hover:border-border/35 relative transition shrink-0"
                >
                  <Bell className="w-4 h-4" />
                  {notifCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-sm">
                      {notifCount > 9 ? '9+' : notifCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={shouldReduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.96 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] glass-strong p-4 z-50 shadow-2xl"
                    >
                      <div className="flex items-center justify-between gap-2 mb-3 border-b border-border/15 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-text">
                            Campus Notices
                          </span>
                          <span className="text-[11px] font-semibold text-cyan">
                            ({notifCount})
                          </span>
                        </div>
                        {notifCount > 0 && (
                          <button
                            type="button"
                            onClick={() => markAllReadMutation.mutate()}
                            disabled={markAllReadMutation.isPending}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-cyan hover:bg-surface/65 transition disabled:opacity-50"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {notifications && notifications.length > 0 ? (
                          notifications.map((n) => (
                            <div
                              key={n._id}
                              className="p-2.5 rounded-xl bg-surface/55 border border-border/15 text-xs flex items-start justify-between gap-2"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold text-text">{n.title}</p>
                                <p className="text-muted mt-0.5 leading-snug">{n.message}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => markReadMutation.mutate(n._id)}
                                disabled={markReadMutation.isPending}
                                aria-label="Mark notification as read"
                                title="Mark as read"
                                className="p-1.5 rounded-lg text-muted hover:text-success hover:bg-success/15 border border-transparent hover:border-success/30 transition shrink-0 disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-muted text-center py-5">
                            No notifications right now.
                          </p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Avatar + Name + Role Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  aria-label="Open account menu"
                  aria-expanded={profileOpen}
                  className="flex items-center gap-2 p-0.5 sm:pl-1.5 sm:pr-2.5 sm:py-1 rounded-full hover:bg-surface/45 border border-transparent hover:border-border/20 transition shrink-0"
                >
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-pill-active text-pill-active-text border border-border/25 text-xs font-bold flex items-center justify-center shrink-0">
                    {user.fullName.charAt(0).toUpperCase()}
                  </div>
                  <div className="hidden sm:block text-left leading-tight">
                    <p className="text-xs font-bold text-text whitespace-nowrap max-w-[115px] truncate">
                      {user.fullName}
                    </p>
                    <p className="text-[10px] font-medium text-muted capitalize whitespace-nowrap">
                      {user.role.replace(/_/g, ' ').toLowerCase()}
                    </p>
                  </div>
                  <ChevronDown
                    className={`hidden sm:block w-3.5 h-3.5 text-muted transition-transform ${
                      profileOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={shouldReduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.96 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 mt-2 w-60 glass-strong p-3 z-50 shadow-2xl space-y-2"
                    >
                      <div className="px-2 py-2 border-b border-border/15">
                        <p className="text-xs font-bold text-text truncate">{user.fullName}</p>
                        <p className="text-[11px] text-muted truncate">{user.email}</p>
                        <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-pill text-[10px] font-bold bg-surface-elevated/80 text-text border border-border/20 capitalize">
                            {user.role.replace(/_/g, ' ').toLowerCase()}
                          </span>
                          {user.registrationNumber && (
                            <span className="text-[10px] font-mono text-muted">
                              {user.registrationNumber}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-danger hover:bg-danger/15 border border-transparent hover:border-danger/30 transition"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          ) : (
            <Link
              href="/auth"
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-pill bg-primary text-primary-text border border-border/25 text-xs font-bold flex items-center gap-1.5 shadow-pill-soft hover:opacity-90 transition whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign In</span>
              <span className="sm:hidden">Login</span>
            </Link>
          )}

          {/* Mobile Hamburger Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden p-1.5 sm:p-2 rounded-full bg-surface/45 border border-border/25 text-text hover:bg-surface/70 transition shrink-0"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Glass Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            aria-label="Mobile navigation"
            initial={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden mx-4 mt-1 overflow-hidden glass-strong px-3 py-3 space-y-1 shadow-2xl"
          >
            {visibleLinks.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                    active
                      ? 'bg-pill-active text-pill-active-text border border-border/25'
                      : 'text-muted hover:text-text hover:bg-surface/45'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
