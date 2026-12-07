'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/authStore';
import {
  Bed,
  Play,
  Send,
  UserPlus,
  Check,
  Search,
  Filter,
  ShieldAlert,
  LayoutGrid,
} from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api';
import ApplicationsReviewConsole, { type CycleRef } from '@/components/ApplicationsReviewConsole';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
  StatCard,
  Tabs,
  Textarea,
  Toast,
} from '@/components/ui';

interface HostelOption {
  _id: string;
  name: string;
  code: string;
}

interface BedMapItem {
  bedId: string;
  bedLabel: string;
  liveStatus?: string;
  draftAssignment?: {
    assignmentId: string;
    studentName: string;
    registrationNumber: string;
    matchScore: number;
    isOverridden?: boolean;
  };
}

interface RoomMapItem {
  roomId: string;
  roomNumber: string;
  roomType: string;
  isAccessible?: boolean;
  beds: BedMapItem[];
}

interface FloorMapResponse {
  summary?: {
    totalRooms: number;
    totalBeds: number;
    draftOccupiedBeds: number;
    vacantDraftBeds: number;
    overriddenCount: number;
  };
  rooms: RoomMapItem[];
}

export default function WardenFloorMapPage() {
  const queryClient = useQueryClient();
  const { user, isHydrated } = useAuthStore();
  const shouldReduceMotion = useReducedMotion();

  const [activeTab, setActiveTab] = useState<'bed-map' | 'applications'>('bed-map');
  const [cycleId, setCycleId] = useState('');
  const [draftId, setDraftId] = useState('');
  const [hostelId, setHostelId] = useState('');
  const [floor, setFloor] = useState(1);

  const [selectedBed, setSelectedBed] = useState<BedMapItem | null>(null);
  const [targetBedId, setTargetBedId] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roomFilter, setRoomFilter] = useState<
    'ALL' | 'VACANT' | 'OCCUPIED' | 'ACCESSIBLE' | 'OVERRIDDEN'
  >('ALL');

  const isStudent = Boolean(user && user.role === 'STUDENT');

  const { data: cycles } = useQuery<CycleRef[]>({
    queryKey: ['cycles-all'],
    queryFn: async () => {
      const list = (await api.get('/cycles')).data.data as CycleRef[];
      if (list.length > 0 && !cycleId) setCycleId(list[0]._id);
      return list;
    },
  });

  const { data: hostels } = useQuery<HostelOption[]>({
    queryKey: ['inventory-hostels'],
    queryFn: async () => {
      const list = (await api.get('/inventory/hostels')).data.data as HostelOption[];
      if (list.length > 0 && !hostelId) setHostelId(list[0]._id);
      return list;
    },
  });

  const { data: floorMap, isFetching } = useQuery<FloorMapResponse>({
    queryKey: ['warden-floor-map', draftId, hostelId, floor],
    queryFn: async () => {
      const res = await api.get(`/warden/drafts/${draftId}/floor-map`, {
        params: { hostelId, floor },
      });
      return res.data.data as FloorMapResponse;
    },
    enabled: !!draftId && !!hostelId,
  });

  const evaluateEligibility = useMutation({
    mutationFn: async () =>
      (await api.post(`/cycles/${cycleId}/evaluate-eligibility`, {})).data.data as {
        evaluated: number;
        eligible: number;
        ineligible: number;
      },
    onSuccess: (d) =>
      setBanner({
        type: 'success',
        text: `Eligibility review completed for ${d.evaluated} applicants (${d.eligible} eligible, ${d.ineligible} requiring review).`,
      }),
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const runAllocation = useMutation({
    mutationFn: async () =>
      (await api.post(`/cycles/${cycleId}/allocate`, { runAsync: false })).data.data as {
        draft: { _id: string };
        assignedCount: number;
        waitlistedCount: number;
      },
    onSuccess: (res) => {
      setDraftId(res.draft._id);
      setBanner({
        type: 'success',
        text: `Allocation draft generated: ${res.assignedCount} students assigned, ${res.waitlistedCount} waitlisted.`,
      });
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const overrideMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post('/warden/overrides', {
          assignmentId: selectedBed?.draftAssignment?.assignmentId,
          targetBedId,
          reason: overrideReason,
        })
      ).data.data,
    onSuccess: () => {
      setBanner({ type: 'success', text: 'Room reassignment saved to official hostel audit register.' });
      setSelectedBed(null);
      setOverrideReason('');
      setTargetBedId('');
      queryClient.invalidateQueries({ queryKey: ['warden-floor-map'] });
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const promoteWaitlist = useMutation({
    mutationFn: async (vacantBedId: string) =>
      (
        await api.post(`/warden/drafts/${draftId}/promote-waitlist`, {
          cycleId,
          targetBedId: vacantBedId,
        })
      ).data.data,
    onSuccess: () => {
      setBanner({ type: 'success', text: 'First waitlisted applicant placed into vacant bed.' });
      queryClient.invalidateQueries({ queryKey: ['warden-floor-map'] });
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const approveDraft = useMutation({
    mutationFn: async () =>
      (await api.patch(`/warden/drafts/${draftId}/review`, { status: 'APPROVED' })).data.data,
    onSuccess: () =>
      setBanner({ type: 'success', text: 'Draft approved by Warden. Ready to publish to students.' }),
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const publishDraft = useMutation({
    mutationFn: async () =>
      (await api.post(`/publication/drafts/${draftId}/publish`, {})).data.data as {
        bedsUpdated: number;
      },
    onSuccess: (res) => {
      setBanner({
        type: 'success',
        text: `Published successfully! ${res.bedsUpdated} beds confirmed and notifications sent to students.`,
      });
      queryClient.invalidateQueries({ queryKey: ['warden-floor-map'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-stats'] });
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const vacantBedsOnFloor: { id: string; label: string }[] = [];
  floorMap?.rooms?.forEach((r) => {
    r.beds.forEach((b) => {
      if (!b.draftAssignment) {
        vacantBedsOnFloor.push({ id: b.bedId, label: `Room ${r.roomNumber} · Bed ${b.bedLabel}` });
      }
    });
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredRooms = (floorMap?.rooms || []).filter((room) => {
    const matchesSearch =
      !normalizedQuery ||
      String(room.roomNumber).toLowerCase().includes(normalizedQuery) ||
      room.beds.some(
        (b) =>
          b.draftAssignment?.studentName?.toLowerCase().includes(normalizedQuery) ||
          b.draftAssignment?.registrationNumber?.toLowerCase().includes(normalizedQuery)
      );

    if (!matchesSearch) return false;
    if (roomFilter === 'VACANT') return room.beds.some((b) => !b.draftAssignment);
    if (roomFilter === 'OCCUPIED') return room.beds.some((b) => !!b.draftAssignment);
    if (roomFilter === 'ACCESSIBLE') return !!room.isAccessible;
    if (roomFilter === 'OVERRIDDEN') return room.beds.some((b) => b.draftAssignment?.isOverridden);
    return true;
  });

  if (!isHydrated) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        <Skeleton className="h-12 w-72 rounded-xl" />
        <Skeleton className="h-64 w-full rounded-glass" />
      </main>
    );
  }

  if (isStudent) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16">
        <Card className="p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-danger/15 border border-danger/30 text-danger flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold text-text">Access Restricted</h2>
          <p className="text-sm text-muted">
            The Warden Review Desk and Bed Map are restricted to residential housing staff and administrators.
          </p>
          <div className="pt-2">
            <Link
              href="/student/apply"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-pill bg-primary text-primary-text border border-border/25 text-sm font-bold shadow-pill-soft hover:opacity-90 transition"
            >
              Go to Student Portal
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 border-b border-border/15 gap-4">
        <div>
          <Badge variant="primary">Warden Desk</Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-text mt-2 tracking-tight">
            Room Allocation &amp; Floor Review
          </h1>
        </div>

        <Tabs
          layoutId="warden-desk-tab"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: 'bed-map', label: 'Bed Map' },
            { value: 'applications', label: 'Applications & Statuses' },
          ]}
        />
      </div>

      {activeTab === 'applications' ? (
        cycleId ? (
          <ApplicationsReviewConsole cycleId={cycleId} onCycleChange={setCycleId} cycles={cycles} />
        ) : (
          <EmptyState
            icon={<LayoutGrid className="w-6 h-6" />}
            title="No Cycle Selected"
            description="Select or create an allocation cycle to review student applications."
          />
        )
      ) : (
        <>
          {/* Sequential Allocation Workflow Action Bar */}
          <Card className="px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Allocation Workflow
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => evaluateEligibility.mutate()}
                disabled={!cycleId}
                loading={evaluateEligibility.isPending}
              >
                1. Check Eligibility
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => runAllocation.mutate()}
                disabled={!cycleId}
                loading={runAllocation.isPending}
              >
                <Play className="w-3.5 h-3.5" /> 2. Generate Draft
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => approveDraft.mutate()}
                disabled={!draftId}
                loading={approveDraft.isPending}
              >
                <Check className="w-3.5 h-3.5 text-success" /> 3. Approve Draft
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => publishDraft.mutate()}
                disabled={!draftId}
                loading={publishDraft.isPending}
              >
                <Send className="w-3.5 h-3.5" /> 4. Publish to Students
              </Button>
            </div>
          </Card>

          {/* Filter Controls */}
          <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Select
              label="Semester Round"
              value={cycleId}
              onChange={(e) => setCycleId(e.target.value)}
            >
              {cycles?.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title} ({c.status})
                </option>
              ))}
            </Select>
            <Input
              label="Active Draft Reference"
              type="text"
              value={draftId}
              onChange={(e) => setDraftId(e.target.value)}
              placeholder="Generated automatically on step 2"
              className="font-mono text-xs"
            />
            <Select
              label="Hostel Residence"
              value={hostelId}
              onChange={(e) => setHostelId(e.target.value)}
            >
              {hostels?.map((h) => (
                <option key={h._id} value={h._id}>
                  {h.name} ({h.code})
                </option>
              ))}
            </Select>
            <Input
              label="Floor Number"
              type="number"
              min={0}
              value={floor}
              onChange={(e) => setFloor(parseInt(e.target.value, 10) || 0)}
            />
          </Card>

          <Toast
            message={banner?.text ?? null}
            type={banner?.type === 'success' ? 'success' : 'error'}
            onDismiss={() => setBanner(null)}
          />

          {/* Summary Strip + Search & Bed Status Filters */}
          {draftId && floorMap && (
            <div className="space-y-4">
              {floorMap.summary && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <StatCard label="Floor Rooms" value={floorMap.summary.totalRooms} />
                  <StatCard label="Total Beds" value={floorMap.summary.totalBeds} />
                  <StatCard label="Draft Occupied" value={floorMap.summary.draftOccupiedBeds} />
                  <StatCard label="Vacant Spaces" value={floorMap.summary.vacantDraftBeds} />
                  <StatCard label="Overrides" value={floorMap.summary.overriddenCount} />
                </div>
              )}

              <Card className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex-1 max-w-md">
                  <Input
                    aria-label="Search room or student"
                    icon={<Search className="w-4 h-4" />}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search room no. (e.g. 101), student name, or reg no..."
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-muted mr-1">
                    <Filter className="w-3 h-3" /> Filter:
                  </span>
                  {(
                    [
                      { key: 'ALL', label: 'Show All' },
                      { key: 'VACANT', label: 'Has Vacant' },
                      { key: 'OCCUPIED', label: 'Occupied' },
                      { key: 'ACCESSIBLE', label: 'Accessible' },
                      { key: 'OVERRIDDEN', label: 'Overridden' },
                    ] as const
                  ).map((pill) => {
                    const active = roomFilter === pill.key;
                    return (
                      <button
                        key={pill.key}
                        type="button"
                        onClick={() => setRoomFilter(pill.key)}
                        className={`px-3 py-1.5 rounded-pill text-[11px] font-bold border transition ${
                          active
                            ? 'bg-pill-active text-pill-active-text border-border/35 shadow-sm'
                            : 'bg-surface/45 border-border/20 text-muted hover:text-text'
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>
              </Card>

              {/* Bed Legend */}
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted px-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-success" /> Vacant Bed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-muted" /> Occupied / Draft Assigned
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-warning" /> Maintenance / Override
                </span>
              </div>
            </div>
          )}

          {/* Floor Bed Grid */}
          {!draftId ? (
            <EmptyState
              icon={<LayoutGrid className="w-6 h-6" />}
              title="No Draft Loaded"
              description="Click 2. Generate Draft above to generate or inspect a proposed room allocation for this semester."
            />
          ) : isFetching ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-44 w-full rounded-glass" />
              ))}
            </div>
          ) : filteredRooms.length === 0 ? (
            <EmptyState
              icon={<Search className="w-6 h-6" />}
              title={`No matching rooms on Floor ${floor}`}
              description="Try adjusting your search query or status filter pills."
              action={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setRoomFilter('ALL');
                  }}
                >
                  Clear Filters
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredRooms.map((room, idx) => (
                <motion.div
                  key={room.roomId}
                  initial={shouldReduceMotion ? undefined : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: shouldReduceMotion ? 0 : idx * 0.03 }}
                >
                  <Card hoverLift className="p-5 h-full space-y-3">
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-base font-extrabold text-text">
                        Room {room.roomNumber}
                      </span>
                      <Badge variant="primary">{room.roomType}</Badge>
                    </div>
                    {room.isAccessible && (
                      <Badge variant="accent">Wheelchair Accessible</Badge>
                    )}

                    <div className="space-y-2 pt-1">
                      {room.beds.map((bed) => {
                        const isAssigned = Boolean(bed.draftAssignment);
                        const isWarn =
                          bed.liveStatus === 'MAINTENANCE' ||
                          Boolean(bed.draftAssignment?.isOverridden);

                        const bedClass = isWarn
                          ? 'border-warning/45 bg-warning/15 hover:border-warning'
                          : isAssigned
                          ? 'border-muted/30 bg-surface-elevated/55 hover:border-primary/50'
                          : 'border-dashed border-success/50 bg-success/10 hover:border-success';

                        return (
                          <div
                            key={bed.bedId}
                            role={isAssigned ? 'button' : undefined}
                            tabIndex={isAssigned ? 0 : undefined}
                            onClick={() => {
                              if (isAssigned) setSelectedBed(bed);
                            }}
                            onKeyDown={(e) => {
                              if (isAssigned && (e.key === 'Enter' || e.key === ' ')) {
                                e.preventDefault();
                                setSelectedBed(bed);
                              }
                            }}
                            className={`p-3 rounded-xl border text-xs transition flex items-center justify-between gap-2 ${bedClass} ${
                              isAssigned ? 'cursor-pointer' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Bed
                                className={`w-4 h-4 shrink-0 ${
                                  isWarn
                                    ? 'text-warning'
                                    : isAssigned
                                    ? 'text-muted'
                                    : 'text-success'
                                }`}
                              />
                              <div className="min-w-0">
                                <span className="font-bold text-text">Bed {bed.bedLabel}</span>
                                {bed.draftAssignment ? (
                                  <p className="text-[11px] text-muted font-medium truncate">
                                    {bed.draftAssignment.studentName}
                                  </p>
                                ) : (
                                  <p className="text-[11px] text-success font-semibold">Vacant</p>
                                )}
                              </div>
                            </div>

                            {bed.draftAssignment ? (
                              <Badge variant={isWarn ? 'warning' : 'neutral'}>
                                {bed.draftAssignment.matchScore}%
                              </Badge>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  promoteWaitlist.mutate(bed.bedId);
                                }}
                                className="text-[10px] font-bold text-success hover:underline flex items-center gap-1 shrink-0"
                              >
                                <UserPlus className="w-3 h-3" /> Assign
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}

          {/* Override Modal */}
          <Modal
            isOpen={Boolean(selectedBed)}
            onClose={() => setSelectedBed(null)}
            title="Room Reassignment / Swap"
            subtitle={
              selectedBed?.draftAssignment
                ? `Reassigning ${selectedBed.draftAssignment.studentName} (${selectedBed.draftAssignment.registrationNumber})`
                : undefined
            }
          >
            <div className="space-y-4">
              <Select
                label="Target Vacant Bed"
                value={targetBedId}
                onChange={(e) => setTargetBedId(e.target.value)}
              >
                <option value="">Select vacant bed on this floor...</option>
                {vacantBedsOnFloor.map((vb) => (
                  <option key={vb.id} value={vb.id}>
                    {vb.label}
                  </option>
                ))}
              </Select>

              <Textarea
                label="Official Justification (min 10 characters)"
                rows={3}
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="e.g. Ground floor accommodation requested for medical recovery..."
              />

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setSelectedBed(null)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={!targetBedId || overrideReason.trim().length < 10}
                  loading={overrideMutation.isPending}
                  onClick={() => overrideMutation.mutate()}
                >
                  Confirm Reassignment
                </Button>
              </div>
            </div>
          </Modal>
        </>
      )}
    </main>
  );
}
