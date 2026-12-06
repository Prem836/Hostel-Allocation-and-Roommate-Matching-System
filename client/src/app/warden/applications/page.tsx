'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import ApplicationsReviewConsole from '@/components/ApplicationsReviewConsole';

export default function WardenApplicationsPage() {
  const { user } = useAuthStore();
  const [cycleId, setCycleId] = useState('');

  const isStaff = Boolean(
    user && ['WARDEN', 'CHIEF_WARDEN', 'HOSTEL_ADMIN', 'SYSADMIN'].includes(user.role)
  );

  const { data: cycles } = useQuery({
    queryKey: ['cycles-all'],
    queryFn: async () => {
      const list = (await api.get('/cycles')).data.data as any[];
      if (list.length > 0 && !cycleId) setCycleId(list[0]._id);
      return list;
    },
    enabled: isStaff,
  });

  if (!user || !isStaff) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white rounded-2xl border border-red-200 shadow-sm text-center">
        <h2 className="text-xl font-bold text-[#1e3831]">Staff Access Required</h2>
        <p className="mt-2 text-sm text-[#3f5c53]">
          Application review and status management are restricted to housing staff and wardens.
        </p>
        <div className="mt-6">
          <Link
            href="/student/status"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#659287] text-white text-sm font-semibold"
          >
            Go to Student Status Tracker
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#B1D3B9]/60 gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#1e3831] bg-[#E6F2DD] px-3 py-1 rounded-full border border-[#B1D3B9]">
            Warden & Admin Portal
          </span>
          <h1 className="text-3xl font-extrabold text-[#1e3831] mt-2">
            Student Applications & Status Desk
          </h1>
        </div>
        <Link
          href="/warden/floor-map"
          className="px-4 py-2 rounded-xl bg-white border border-[#B1D3B9] text-xs font-bold text-[#1e3831] hover:bg-[#E6F2DD]/50 transition self-start sm:self-auto"
        >
          ← Back to Floor Bed Map
        </Link>
      </div>

      {cycleId && (
        <ApplicationsReviewConsole
          cycleId={cycleId}
          onCycleChange={setCycleId}
          cycles={cycles}
        />
      )}
    </div>
  );
}
