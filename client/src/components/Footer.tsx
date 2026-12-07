'use client';

import React from 'react';
import Link from 'next/link';
import { Building2 } from 'lucide-react';

export function Footer() {
  return (
    <footer className="no-print mt-12 border-t border-border/15 py-7">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-primary text-primary-text border border-border/20 flex items-center justify-center">
            <Building2 className="w-4 h-4" />
          </div>
          <span>
            Campus Residence Portal &middot; Deterministic Hostel Allotment &amp; Roommate Matching
          </span>
        </div>
        <div className="flex items-center gap-5">
          <Link href="/inventory" className="hover:text-text transition">
            Hostel Directory
          </Link>
          <Link href="/student/status" className="hover:text-text transition">
            Application Status
          </Link>
          <Link href="/auth" className="hover:text-text transition">
            Portal Sign In
          </Link>
        </div>
      </div>
    </footer>
  );
}
