'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import ApplicationsReviewConsole, { type CycleRef } from '@/components/ApplicationsReviewConsole';
import { Badge, Card, Skeleton } from '@/components/ui';

export default function WardenApplicationsPage() {
  const { user, isHydrated } = useAuthStore();
  const [cycleId, setCycleId] = useState('');

  const isStaff = Boolean(
    user && ['WARDEN', 'CHIEF_WARDEN', 'HOSTEL_ADMIN', 'SYSADMIN'].includes(user.role)
  );

  const { data: cycles, isLoading } = useQuery<CycleRef[]>({
    queryKey: ['cycles-all'],
    queryFn: async () => {
      const list = (await api.get('/cycles')).data.data as CycleRef[];
      if (list.length > 0 && !cycleId) setCycleId(list[0]._id);
      return list;
    },
    enabled: isStaff,
  });

  if (!isHydrated) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <Skeleton className="h-12 w-72 rounded-xl" />
        <Skeleton className="h-64 w-full rounded-glass" />
      </main>
    );
  }

  if (!user || !isStaff) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16">
        <Card className="p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-danger/15 border border-danger/30 text-danger flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold text-text">Staff Access Required</h2>
          <p className="text-sm text-muted">
            Application review and status management are restricted to housing staff and wardens.
          </p>
          <div className="pt-2">
            <Link
              href="/student/status"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-pill bg-primary text-primary-text border border-border/25 text-sm font-bold shadow-pill-soft hover:opacity-90 transition"
            >
              Go to Student Status Tracker
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 border-b border-border/15 gap-3">
        <div>
          <Badge variant="primary">Warden &amp; Admin Portal</Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-text mt-2 tracking-tight">
            Student Applications &amp; Status Desk
          </h1>
        </div>
        <Link
          href="/warden/floor-map"
          className="px-4 py-2 rounded-pill glass-pill text-xs font-bold text-text hover:border-border/35 transition inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-text" />
          Back to Floor Bed Map
        </Link>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-glass" />
      ) : (
        cycleId && (
          <ApplicationsReviewConsole
            cycleId={cycleId}
            onCycleChange={setCycleId}
            cycles={cycles}
          />
        )
      )}
    </main>
  );
}
