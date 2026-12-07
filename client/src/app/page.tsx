'use client';

import React from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  ClipboardList,
  FileCheck2,
  LayoutGrid,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Users,
  Compass,
  Sparkles,
  Sliders,
  BedDouble,
  AlertTriangle,
  Activity,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { Badge, Card, StatCard, StatCardSkeleton } from '@/components/ui';

interface InventoryStats {
  totalHostels: number;
  totalRooms: number;
  totalBeds: number;
  vacantBeds: number;
  occupiedBeds: number;
  occupancyRatePercent: number;
}

interface CycleSummary {
  _id: string;
  title: string;
  status: string;
}

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Apply',
    desc: 'Submit your academic GPA, campus distance, hostel rankings, and living habits survey in minutes.',
    icon: ClipboardList,
  },
  {
    step: '02',
    title: 'Eligibility',
    desc: 'Automated policy rules verify fee clearance, standing, and distance with transparent status updates.',
    icon: ShieldCheck,
  },
  {
    step: '03',
    title: 'Allocation',
    desc: 'Seeded deterministic matching honors accessibility and gender blocks while pairing compatible roommates.',
    icon: Sliders,
  },
  {
    step: '04',
    title: 'Result',
    desc: 'Once published by wardens, inspect your roommate harmony score and download your verified QR slip.',
    icon: FileCheck2,
  },
];

export default function Home() {
  const { user } = useAuthStore();
  const shouldReduceMotion = useReducedMotion();

  const isStaff = Boolean(
    user && ['WARDEN', 'CHIEF_WARDEN', 'HOSTEL_ADMIN', 'SYSADMIN'].includes(user.role)
  );
  const isStudent = Boolean(user && user.role === 'STUDENT');

  const {
    data: stats,
    isLoading: isStatsLoading,
    isError: isStatsError,
  } = useQuery<InventoryStats>({
    queryKey: ['inventory-stats'],
    queryFn: async () => {
      const res = await api.get('/inventory/stats');
      return res.data.data as InventoryStats;
    },
    retry: 2,
  });

  const {
    data: cycles,
    isLoading: isCyclesLoading,
    isError: isCyclesError,
  } = useQuery<CycleSummary[]>({
    queryKey: ['cycles-list'],
    queryFn: async () => {
      const res = await api.get('/cycles');
      return res.data.data as CycleSummary[];
    },
    retry: 2,
  });

  const activeCycle = cycles?.find((c) => c.status === 'OPEN') || cycles?.[0];

  const portalCards = [
    {
      href: '/student/apply',
      badge: 'Step-by-step',
      title: 'Student Application',
      desc: 'Submit academic standing, rank preferred hostel blocks, and complete your living habits profile.',
      icon: ClipboardList,
    },
    {
      href: '/student/result',
      badge: 'Confirmation',
      title: 'Allotment Letter',
      desc: 'Check your published room and bed number, view roommate harmony, and download your official PDF slip.',
      icon: FileCheck2,
    },
    {
      href: '/inventory',
      badge: 'Directory',
      title: 'Hostels & Room Blocks',
      desc: 'Explore campus residences, capacity metrics, accessible units, and active allotment schedules.',
      icon: Building2,
    },
    isStaff
      ? {
          href: '/warden/floor-map',
          badge: 'Warden Desk',
          title: 'Interactive Bed Layout',
          desc: 'Review draft allocations floor by floor, reassign rooms for medical needs, and finalize results.',
          icon: LayoutGrid,
        }
      : {
          href: '/student/status',
          badge: 'Live Tracker',
          title: 'Application Status',
          desc: 'Track real-time status milestones, review policy notes, and view institutional audit updates.',
          icon: Activity,
        },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-14">
      {/* Hero Section */}
      <motion.section
        initial={shouldReduceMotion ? undefined : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="text-center max-w-3xl mx-auto pt-2"
      >
        <Badge variant="primary" className="mb-5 px-3.5 py-1">
          <Sparkles className="w-3.5 h-3.5 text-cyan" />
          Student Housing & Campus Life Office
        </Badge>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-text leading-[1.1]">
          Fair Room Allotment &amp;{' '}
          <span className="text-text/90 underline decoration-border/35 underline-offset-8">
            Thoughtful Roommate Pairing
          </span>
        </h1>

        <p className="mt-5 text-sm sm:text-lg text-muted leading-relaxed max-w-2xl mx-auto">
          Apply for semester residence allocations, rank preferred hostel halls, complete your encrypted living habits survey, and track live status updates in one frosted glass portal.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
          <Link
            href="/student/apply"
            className="px-6 py-3 rounded-pill bg-primary text-primary-text border border-border/25 text-sm font-bold flex items-center gap-2 shadow-pill-soft hover:opacity-90 transition whitespace-nowrap"
          >
            Get Started
            <ArrowRight className="w-4 h-4" />
          </Link>

          {isStaff ? (
            <Link
              href="/warden/floor-map"
              className="px-6 py-3 rounded-pill glass-pill text-text hover:border-border/35 text-sm font-bold flex items-center gap-2 transition whitespace-nowrap"
            >
              <LayoutGrid className="w-4 h-4 text-text" />
              Warden Review Desk
            </Link>
          ) : isStudent ? (
            <Link
              href="/student/result"
              className="px-6 py-3 rounded-pill glass-pill text-text hover:border-border/35 text-sm font-bold flex items-center gap-2 transition whitespace-nowrap"
            >
              <FileCheck2 className="w-4 h-4 text-text" />
              View Allotment Slip
            </Link>
          ) : (
            <Link
              href="/auth"
              className="px-6 py-3 rounded-pill glass-pill text-text hover:border-border/35 text-sm font-bold flex items-center gap-2 transition whitespace-nowrap"
            >
              <Users className="w-4 h-4 text-text" />
              Student Login
            </Link>
          )}
        </div>
      </motion.section>

      {/* Friendly Server Availability Banner */}
      {(isStatsError || isCyclesError) && (
        <Card className="p-4 border-warning/40 bg-warning/10 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-text">
            <span className="font-bold">Unable to reach server.</span> If the backend service is waking up from free-tier cloud sleep, it may take 30–60 seconds. Please refresh shortly.
          </div>
        </Card>
      )}

      {/* Animated Live Occupancy Strip */}
      <section aria-label="Live campus housing statistics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isStatsLoading || isCyclesLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Campus Hostels"
              value={isStatsError ? 'Unavailable' : (stats?.totalHostels ?? 0)}
              sub={isStatsError ? 'Server unreachable' : 'Active residential blocks'}
              icon={<Building2 className="w-4 h-4" />}
              delay={0}
            />
            <StatCard
              label="Total Bed Capacity"
              value={isStatsError ? 'Unavailable' : (stats?.totalBeds ?? 0)}
              sub={isStatsError ? 'Server unreachable' : `${stats?.vacantBeds ?? 0} currently vacant`}
              icon={<BedDouble className="w-4 h-4" />}
              delay={0.06}
            />
            <StatCard
              label="Overall Occupancy"
              value={isStatsError ? 'Unavailable' : (stats?.occupancyRatePercent ?? 0)}
              suffix={isStatsError ? '' : '%'}
              sub={isStatsError ? 'Server unreachable' : `${stats?.occupiedBeds ?? 0} confirmed residents`}
              icon={<Users className="w-4 h-4" />}
              delay={0.12}
            />
            <StatCard
              label="Application Round"
              value={
                isCyclesError
                  ? 'Unavailable'
                  : activeCycle
                  ? activeCycle.status === 'OPEN'
                    ? 'Open Now'
                    : activeCycle.status
                  : 'Upcoming'
              }
              sub={activeCycle ? activeCycle.title : isCyclesError ? 'Server unreachable' : 'Check back shortly'}
              icon={<Compass className="w-4 h-4" />}
              delay={0.18}
            />
          </>
        )}
      </section>

      {/* How It Works Section */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <Badge variant="accent" className="mb-2">
              Allocation Lifecycle
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-text tracking-tight">
              How Campus Allotment Works
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-muted max-w-md">
            Four transparent, auditable stages from initial submission to confirmed room key handover.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {HOW_IT_WORKS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={shouldReduceMotion ? undefined : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.3, delay: shouldReduceMotion ? 0 : idx * 0.07, ease: 'easeOut' }}
              >
                <Card hoverLift className="h-full p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-surface-elevated/80 border border-border/20 text-text flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono font-extrabold text-cyan">STEP {item.step}</span>
                  </div>
                  <h3 className="text-base font-bold text-text">{item.title}</h3>
                  <p className="text-xs text-muted leading-relaxed">{item.desc}</p>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Portal Quick Access Cards */}
      <section className="space-y-6">
        <div>
          <Badge variant="primary" className="mb-2">
            Campus Portals
          </Badge>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-text tracking-tight">
            Jump Into Your Workspace
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {portalCards.map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.href}
                initial={shouldReduceMotion ? undefined : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-30px' }}
                transition={{ duration: 0.3, delay: shouldReduceMotion ? 0 : i * 0.06 }}
              >
                <Link href={card.href} className="block h-full group">
                  <Card hoverLift className="h-full p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div className="w-10 h-10 rounded-xl bg-surface-elevated/80 text-text border border-border/20 flex items-center justify-center group-hover:bg-primary group-hover:text-primary-text transition-all">
                          <Icon className="w-5 h-5" />
                        </div>
                        <Badge variant="primary">{card.badge}</Badge>
                      </div>
                      <h3 className="text-base font-bold text-text group-hover:text-cyan transition-colors">
                        {card.title}
                      </h3>
                      <p className="text-xs text-muted mt-2 leading-relaxed">{card.desc}</p>
                    </div>
                    <div className="mt-5 flex items-center gap-1.5 text-xs font-bold text-cyan">
                      Open Portal
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </Card>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Institutional Principles Strip */}
      <motion.section
        initial={shouldReduceMotion ? undefined : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.35 }}
      >
        <Card className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-surface-elevated/80 text-text border border-border/20 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-text">Fair, Rule-Based Allotment</h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Allocations strictly follow verified seniority, distance, and accessibility rules with deterministic auditability.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-cyan/15 text-cyan border border-cyan/30 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-text">Harmonious Living Compatibility</h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Roommates are paired using sleep schedules, study habits, and quiet-hour tolerances so every hall feels like home.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-success/15 text-success border border-success/25 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-text">Privacy &amp; Dignity First</h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Survey responses are AES-256-GCM encrypted at rest and never disclosed publicly to other students.
              </p>
            </div>
          </div>
        </Card>
      </motion.section>
    </main>
  );
}
