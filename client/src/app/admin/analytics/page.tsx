'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  ClipboardList,
  Sliders,
  Users,
} from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api';
import ApplicationsReviewConsole from '@/components/ApplicationsReviewConsole';
import {
  Badge,
  Card,
  EmptyState,
  Select,
  Skeleton,
  StatCard,
  StatCardSkeleton,
  Tabs,
  Toast,
} from '@/components/ui';

interface CycleRef {
  _id: string;
  title: string;
  status: string;
  academicYear: string;
}

interface OccupancyHostel {
  hostelId: string;
  name: string;
  code: string;
  gender: string;
  totalBeds: number;
  occupiedBeds: number;
  vacantBeds: number;
  maintenanceBeds: number;
  occupancyPercent: number;
}

interface CycleMetrics {
  totalAssigned: number;
  waitlistCount: number;
  averageCompatibilityScore: number;
  preferenceSatisfaction?: {
    firstChoicePercent?: number;
    secondChoicePercent?: number;
  };
  overrides?: {
    count?: number;
    overrideRatePercent?: number;
  };
}

export default function AnalyticsPage() {
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<'analytics' | 'applications'>('analytics');
  const [selectedCycleId, setSelectedCycleId] = useState('');

  const { data: cycles } = useQuery({
    queryKey: ['cycles-all'],
    queryFn: async () => {
      const list = (await api.get('/cycles')).data.data as CycleRef[];
      if (list.length > 0 && !selectedCycleId) setSelectedCycleId(list[0]._id);
      return list;
    },
  });

  const {
    data: occupancy,
    isLoading: occupancyLoading,
    isError: occupancyError,
    error: occupancyErrorObj,
  } = useQuery({
    queryKey: ['analytics-occupancy'],
    queryFn: async () => (await api.get('/publication/analytics/occupancy')).data.data as OccupancyHostel[],
  });

  const {
    data: cycleMetrics,
    isLoading: metricsLoading,
  } = useQuery({
    queryKey: ['analytics-cycle', selectedCycleId],
    queryFn: async () => (await api.get(`/publication/analytics/cycles/${selectedCycleId}`)).data.data as CycleMetrics,
    enabled: !!selectedCycleId,
    retry: false,
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-border/15 pb-6">
        <div className="space-y-2">
          <Badge variant="primary" dot>
            Campus Overview
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-text">
            Hostel Occupancy & Satisfaction Reports
          </h1>
          <p className="text-sm text-muted max-w-2xl">
            Live bed utilization, placement preference satisfaction, compatibility averages, and cycle status analytics.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
          <Tabs
            layoutId="analytics-main-tabs"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              {
                value: 'analytics',
                label: 'Occupancy & Reports',
                icon: <BarChart3 className="w-3.5 h-3.5" />,
              },
              {
                value: 'applications',
                label: 'Applications & Statuses',
                icon: <ClipboardList className="w-3.5 h-3.5" />,
              },
            ]}
          />

          {activeTab === 'analytics' && (
            <div className="min-w-[220px]">
              <Select
                aria-label="Select Allocation Cycle"
                value={selectedCycleId}
                onChange={(e) => setSelectedCycleId(e.target.value)}
                className="!py-2 !text-xs font-semibold"
              >
                {cycles?.map((c) => (
                  <option key={c._id} value={c._id} className="bg-surface text-text">
                    {c.title} ({c.status})
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </div>

      {activeTab === 'applications' ? (
        <ApplicationsReviewConsole
          cycleId={selectedCycleId}
          onCycleChange={setSelectedCycleId}
          cycles={cycles}
        />
      ) : (
        <div className="space-y-6">
          {occupancyError && (
            <Toast
              type="error"
              message={`Unable to load analytics report: ${getErrorMessage(occupancyErrorObj)}`}
            />
          )}

          {/* KPI Metric Cards */}
          {metricsLoading && selectedCycleId ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Confirmed Placements"
                value={cycleMetrics?.totalAssigned ?? 0}
                sub={`${cycleMetrics?.waitlistCount ?? 0} currently on waiting list`}
                icon={<Users className="w-4 h-4" />}
                delay={0}
              />
              <StatCard
                label="1st Choice Satisfaction"
                value={cycleMetrics?.preferenceSatisfaction?.firstChoicePercent ?? 0}
                suffix="%"
                sub={`+${cycleMetrics?.preferenceSatisfaction?.secondChoicePercent ?? 0}% received 2nd choice`}
                icon={<CheckCircle2 className="w-4 h-4" />}
                delay={0.05}
              />
              <StatCard
                label="Average Compatibility"
                value={cycleMetrics?.averageCompatibilityScore ?? 0}
                suffix="%"
                sub="Living habit match score"
                icon={<Sliders className="w-4 h-4" />}
                delay={0.1}
              />
              <StatCard
                label="Warden Adjustments"
                value={cycleMetrics?.overrides?.count ?? 0}
                sub={`${cycleMetrics?.overrides?.overrideRatePercent ?? 0}% accommodation adjustments`}
                icon={<AlertTriangle className="w-4 h-4" />}
                delay={0.15}
              />
            </div>
          )}

          {/* Residential Building Occupancy Bars */}
          <Card strong className="p-6 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <h2 className="text-base font-bold text-text flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-surface-elevated/80 border border-border/20 text-text flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </span>
                Residential Building Occupancy Overview
              </h2>
              {occupancy && occupancy.length > 0 && (
                <div className="flex items-center gap-3 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan" /> Occupied
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-warning" /> Maintenance
                  </span>
                </div>
              )}
            </div>

            {occupancyLoading ? (
              <div className="space-y-5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <div className="flex justify-between">
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-4 w-36" />
                    </div>
                    <Skeleton className="h-3 w-full rounded-full" />
                  </div>
                ))}
              </div>
            ) : occupancy && occupancy.length > 0 ? (
              <div className="space-y-5">
                {occupancy.map((h, idx) => {
                  const total = Math.max(h.totalBeds || h.occupiedBeds + h.vacantBeds + h.maintenanceBeds, 1);
                  const maintPct = (h.maintenanceBeds / total) * 100;
                  const occPct = Math.min(100, h.occupancyPercent ?? 0);
                  return (
                    <div key={h.hostelId || h.code || idx} className="space-y-2">
                      <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                        <span className="font-bold text-text flex items-center gap-2">
                          {h.name}
                          <Badge variant="neutral">{h.code}</Badge>
                        </span>
                        <span className="text-muted flex flex-wrap items-center gap-3">
                          <span>
                            Occupied: <strong className="text-text">{h.occupiedBeds}</strong>
                          </span>
                          <span>
                            Vacant: <strong className="text-success">{h.vacantBeds}</strong>
                          </span>
                          <span>
                            Maintenance: <strong className="text-warning">{h.maintenanceBeds}</strong>
                          </span>
                          <Badge variant={occPct >= 90 ? 'accent' : 'primary'}>
                            {occPct}%
                          </Badge>
                        </span>
                      </div>

                      <div className="h-3 w-full rounded-full bg-surface-elevated/80 border border-border/15 overflow-hidden flex">
                        <motion.div
                          initial={shouldReduceMotion ? undefined : { width: 0 }}
                          whileInView={{ width: `${occPct}%` }}
                          viewport={{ once: true }}
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.6,
                            delay: shouldReduceMotion ? 0 : idx * 0.05,
                            ease: 'easeOut',
                          }}
                          className="h-full bg-cyan rounded-l-full"
                          style={
                            shouldReduceMotion
                              ? { width: `${occPct}%` }
                              : undefined
                          }
                        />
                        {maintPct > 0 && (
                          <div
                            className="h-full bg-warning"
                            style={{ width: `${Math.min(100 - occPct, maintPct)}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={<Building2 className="w-6 h-6" />}
                title="No Building Occupancy Data Yet"
                description="Residential occupancy bars appear once hostels, rooms, and bed assignments are recorded."
              />
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
