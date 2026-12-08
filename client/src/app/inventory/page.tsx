'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import {
  BedDouble,
  Building2,
  CalendarClock,
  Edit3,
  Layers,
  Plus,
  Wrench,
} from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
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
  StatCardSkeleton,
  Tabs,
  Toast,
} from '@/components/ui';

interface HostelItem {
  _id: string;
  name: string;
  code: string;
  gender: 'MALE' | 'FEMALE' | 'COED' | string;
  totalCapacity: number;
  isActive: boolean;
}

interface BlockItem {
  _id: string;
  name: string;
  code: string;
}

interface InventoryStats {
  totalHostels: number;
  totalRooms: number;
  totalBeds: number;
  vacantBeds: number;
  occupiedBeds: number;
  maintenanceBeds: number;
}

interface CycleItem {
  _id: string;
  title: string;
  academicYear: string;
  semester: number | string;
  status: string;
  windowStart?: string;
  windowEnd?: string;
  randomSeed?: number;
}

type BadgeVariant = 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'neutral';

const GENDER_BADGE: Record<string, BadgeVariant> = {
  MALE: 'primary',
  FEMALE: 'accent',
  COED: 'success',
};

const CYCLE_BADGE: Record<string, BadgeVariant> = {
  DRAFT: 'neutral',
  OPEN: 'success',
  CLOSED: 'warning',
  PROCESSING: 'primary',
  REVIEW: 'warning',
  PUBLISHED: 'accent',
};

const CYCLE_STATUS_OPTIONS = ['DRAFT', 'OPEN', 'CLOSED', 'PROCESSING', 'REVIEW', 'PUBLISHED'] as const;

function toLocalDateTimeInput(dateInput?: string | Date): string {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function InventoryPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const shouldReduceMotion = useReducedMotion();
  const isStaff = ['WARDEN', 'CHIEF_WARDEN', 'HOSTEL_ADMIN', 'SYSADMIN'].includes(user?.role || '');
  const canManageCycles = ['CHIEF_WARDEN', 'HOSTEL_ADMIN', 'SYSADMIN'].includes(user?.role || '');

  const [activeTab, setActiveTab] = useState<'inventory' | 'cycles'>('inventory');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [hostelForm, setHostelForm] = useState({ name: '', code: '', gender: 'MALE' });
  const [blockForm, setBlockForm] = useState({ hostelId: '', name: '', code: '', floorsCount: 3 });
  const [roomForm, setRoomForm] = useState({
    hostelId: '',
    blockId: '',
    roomNumber: '',
    floor: 1,
    roomType: 'DOUBLE',
    capacity: 2,
    isAccessible: false,
  });

  const [cycleForm, setCycleForm] = useState({
    academicYear: '2026-2027',
    semester: 1,
    title: '',
    windowStart: toLocalDateTimeInput(new Date()),
    windowEnd: toLocalDateTimeInput(new Date(Date.now() + 14 * 86400000)),
    randomSeed: 42,
  });

  const [editingCycle, setEditingCycle] = useState<CycleItem | null>(null);
  const [editCycleForm, setEditCycleForm] = useState({
    title: '',
    academicYear: '',
    semester: 1,
    windowStart: '',
    windowEnd: '',
    randomSeed: 42,
    status: 'DRAFT',
  });

  const openEditCycleModal = (cycle: CycleItem) => {
    setEditingCycle(cycle);
    setEditCycleForm({
      title: cycle.title,
      academicYear: cycle.academicYear,
      semester: Number(cycle.semester) || 1,
      windowStart: toLocalDateTimeInput(cycle.windowStart),
      windowEnd: toLocalDateTimeInput(cycle.windowEnd || new Date(Date.now() + 14 * 86400000)),
      randomSeed: cycle.randomSeed ?? 42,
      status: cycle.status,
    });
  };

  const {
    data: hostels,
    isLoading: hostelsLoading,
    isError: hostelsError,
    error: hostelsErrorObj,
  } = useQuery({
    queryKey: ['inventory-hostels'],
    queryFn: async () => (await api.get('/inventory/hostels')).data.data as HostelItem[],
  });

  const { data: blocks } = useQuery({
    queryKey: ['inventory-blocks', roomForm.hostelId],
    queryFn: async () => (await api.get(`/inventory/hostels/${roomForm.hostelId}/blocks`)).data.data as BlockItem[],
    enabled: !!roomForm.hostelId,
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['inventory-stats'],
    queryFn: async () => (await api.get('/inventory/stats')).data.data as InventoryStats,
  });

  const {
    data: cycles,
    isLoading: cyclesLoading,
    isError: cyclesError,
    error: cyclesErrorObj,
  } = useQuery({
    queryKey: ['cycles-all'],
    queryFn: async () => (await api.get('/cycles')).data.data as CycleItem[],
  });

  const maxHostelCapacity = useMemo(() => {
    if (!hostels || hostels.length === 0) return 1;
    return Math.max(...hostels.map((h) => h.totalCapacity || 0), 1);
  }, [hostels]);

  const createHostel = useMutation({
    mutationFn: () => api.post('/inventory/hostels', hostelForm),
    onSuccess: () => {
      setBanner({ type: 'success', msg: 'Hostel created successfully' });
      setHostelForm({ name: '', code: '', gender: 'MALE' });
      queryClient.invalidateQueries({ queryKey: ['inventory-hostels'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-stats'] });
    },
    onError: (err) => setBanner({ type: 'error', msg: getErrorMessage(err) }),
  });

  const createBlock = useMutation({
    mutationFn: () => api.post('/inventory/blocks', blockForm),
    onSuccess: () => {
      setBanner({ type: 'success', msg: 'Block added successfully' });
      setBlockForm((b) => ({ ...b, name: '', code: '' }));
      queryClient.invalidateQueries({ queryKey: ['inventory-blocks'] });
    },
    onError: (err) => setBanner({ type: 'error', msg: getErrorMessage(err) }),
  });

  const createRoom = useMutation({
    mutationFn: () => api.post('/inventory/rooms', roomForm),
    onSuccess: () => {
      setBanner({ type: 'success', msg: 'Room and beds provisioned' });
      setRoomForm((r) => ({ ...r, roomNumber: '' }));
      queryClient.invalidateQueries({ queryKey: ['inventory-stats'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-hostels'] });
    },
    onError: (err) => setBanner({ type: 'error', msg: getErrorMessage(err) }),
  });

  const createCycle = useMutation({
    mutationFn: () =>
      api.post('/cycles', {
        academicYear: cycleForm.academicYear.trim(),
        semester: Number(cycleForm.semester),
        title: cycleForm.title.trim(),
        windowStart: new Date(cycleForm.windowStart).toISOString(),
        windowEnd: new Date(cycleForm.windowEnd).toISOString(),
        randomSeed: Number(cycleForm.randomSeed) || 42,
      }),
    onSuccess: () => {
      setBanner({ type: 'success', msg: 'Allocation cycle created' });
      setCycleForm((c) => ({ ...c, title: '' }));
      queryClient.invalidateQueries({ queryKey: ['cycles-all'] });
    },
    onError: (err) => setBanner({ type: 'error', msg: getErrorMessage(err) }),
  });

  const updateCycle = useMutation({
    mutationFn: () => {
      if (!editingCycle) throw new Error('No cycle selected');
      return api.patch(`/cycles/${editingCycle._id}`, {
        title: editCycleForm.title.trim(),
        academicYear: editCycleForm.academicYear.trim(),
        semester: Number(editCycleForm.semester),
        windowStart: new Date(editCycleForm.windowStart).toISOString(),
        windowEnd: new Date(editCycleForm.windowEnd).toISOString(),
        randomSeed: Number(editCycleForm.randomSeed) || 42,
        status: editCycleForm.status,
      });
    },
    onSuccess: () => {
      setBanner({ type: 'success', msg: 'Allocation cycle updated successfully' });
      setEditingCycle(null);
      queryClient.invalidateQueries({ queryKey: ['cycles-all'] });
    },
    onError: (err) => setBanner({ type: 'error', msg: getErrorMessage(err) }),
  });

  const updateCycleStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/cycles/${id}/status`, { status }),
    onSuccess: () => {
      setBanner({ type: 'success', msg: 'Cycle status updated' });
      queryClient.invalidateQueries({ queryKey: ['cycles-all'] });
    },
    onError: (err) => setBanner({ type: 'error', msg: getErrorMessage(err) }),
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border/15 pb-6">
        <div className="space-y-2">
          <Badge variant="primary" dot>
            {isStaff ? 'Infrastructure Management' : 'Campus Residences'}
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-text">
            Hostel Directory & Allocation Cycles
          </h1>
          <p className="text-sm text-muted max-w-2xl">
            Browse residential capacities across campus halls, inspect active semester windows, and provision hostel blocks or beds.
          </p>
        </div>

        <Tabs
          layoutId="inventory-main-tabs"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            {
              value: 'inventory',
              label: 'Hostels & Rooms',
              icon: <Building2 className="w-3.5 h-3.5" />,
            },
            {
              value: 'cycles',
              label: 'Allocation Cycles',
              icon: <CalendarClock className="w-3.5 h-3.5" />,
            },
          ]}
        />
      </div>

      {banner && (
        <Toast
          type={banner.type}
          message={banner.msg}
          onDismiss={() => setBanner(null)}
        />
      )}

      {/* Capacity Stat Cards */}
      {statsLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Hostels"
            value={stats?.totalHostels ?? 0}
            icon={<Building2 className="w-4 h-4" />}
            delay={0}
          />
          <StatCard
            label="Rooms"
            value={stats?.totalRooms ?? 0}
            icon={<Layers className="w-4 h-4" />}
            delay={0.05}
          />
          <StatCard
            label="Total Beds"
            value={stats?.totalBeds ?? 0}
            sub={`${stats?.occupiedBeds ?? 0} currently occupied`}
            icon={<BedDouble className="w-4 h-4" />}
            delay={0.1}
          />
          <StatCard
            label="Under Maintenance"
            value={stats?.maintenanceBeds ?? 0}
            sub="Temporarily offline"
            icon={<Wrench className="w-4 h-4" />}
            delay={0.15}
          />
        </div>
      )}

      {activeTab === 'inventory' ? (
        <div className="space-y-6">
          {isStaff && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Create Hostel */}
              <Card className="p-6 space-y-4">
                <h2 className="text-sm font-bold text-text flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-surface-elevated/80 border border-border/20 text-text flex items-center justify-center">
                    <Plus className="w-3.5 h-3.5" />
                  </span>
                  Create Hostel
                </h2>
                <Input
                  placeholder="Hostel Name (e.g. Ramanujan Hall)"
                  value={hostelForm.name}
                  onChange={(e) => setHostelForm({ ...hostelForm, name: e.target.value })}
                />
                <Input
                  placeholder="Code (e.g. RH-1)"
                  value={hostelForm.code}
                  onChange={(e) => setHostelForm({ ...hostelForm, code: e.target.value })}
                />
                <Select
                  aria-label="Hostel Gender"
                  value={hostelForm.gender}
                  onChange={(e) => setHostelForm({ ...hostelForm, gender: e.target.value })}
                >
                  <option value="MALE" className="bg-surface text-text">Male Residence</option>
                  <option value="FEMALE" className="bg-surface text-text">Female Residence</option>
                  <option value="COED" className="bg-surface text-text">Co-ed Residence</option>
                </Select>
                <Button
                  type="button"
                  onClick={() => createHostel.mutate()}
                  loading={createHostel.isPending}
                  disabled={!hostelForm.name || !hostelForm.code}
                  className="w-full"
                >
                  Add Hostel
                </Button>
              </Card>

              {/* Create Block */}
              <Card className="p-6 space-y-4">
                <h2 className="text-sm font-bold text-text flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-cyan/15 border border-cyan/30 text-cyan flex items-center justify-center">
                    <Layers className="w-3.5 h-3.5" />
                  </span>
                  Add Wing / Block
                </h2>
                <Select
                  aria-label="Select Hostel for Block"
                  value={blockForm.hostelId}
                  onChange={(e) => setBlockForm({ ...blockForm, hostelId: e.target.value })}
                >
                  <option value="" className="bg-surface text-text">Select Hostel</option>
                  {hostels?.map((h) => (
                    <option key={h._id} value={h._id} className="bg-surface text-text">
                      {h.name} ({h.code})
                    </option>
                  ))}
                </Select>
                <Input
                  placeholder="Block Name (e.g. North Wing)"
                  value={blockForm.name}
                  onChange={(e) => setBlockForm({ ...blockForm, name: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    placeholder="Code (e.g. A)"
                    value={blockForm.code}
                    onChange={(e) => setBlockForm({ ...blockForm, code: e.target.value })}
                  />
                  <Input
                    type="number"
                    min={1}
                    placeholder="Floors"
                    value={blockForm.floorsCount}
                    onChange={(e) => setBlockForm({ ...blockForm, floorsCount: Number(e.target.value) })}
                  />
                </div>
                <Button
                  type="button"
                  onClick={() => createBlock.mutate()}
                  loading={createBlock.isPending}
                  disabled={!blockForm.hostelId || !blockForm.name || !blockForm.code}
                  className="w-full"
                >
                  Add Block
                </Button>
              </Card>

              {/* Create Room */}
              <Card className="p-6 space-y-4">
                <h2 className="text-sm font-bold text-text flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-success/15 border border-success/25 text-success flex items-center justify-center">
                    <BedDouble className="w-3.5 h-3.5" />
                  </span>
                  Provision Room & Beds
                </h2>
                <Select
                  aria-label="Select Hostel for Room"
                  value={roomForm.hostelId}
                  onChange={(e) => setRoomForm({ ...roomForm, hostelId: e.target.value, blockId: '' })}
                >
                  <option value="" className="bg-surface text-text">Select Hostel</option>
                  {hostels?.map((h) => (
                    <option key={h._id} value={h._id} className="bg-surface text-text">
                      {h.name}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Select Block for Room"
                  value={roomForm.blockId}
                  onChange={(e) => setRoomForm({ ...roomForm, blockId: e.target.value })}
                >
                  <option value="" className="bg-surface text-text">Select Block</option>
                  {blocks?.map((b) => (
                    <option key={b._id} value={b._id} className="bg-surface text-text">
                      {b.name} ({b.code})
                    </option>
                  ))}
                </Select>
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    placeholder="Room #"
                    value={roomForm.roomNumber}
                    onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })}
                  />
                  <Input
                    type="number"
                    min={0}
                    placeholder="Floor"
                    value={roomForm.floor}
                    onChange={(e) => setRoomForm({ ...roomForm, floor: Number(e.target.value) })}
                  />
                  <Select
                    aria-label="Room Capacity"
                    value={roomForm.capacity}
                    onChange={(e) => {
                      const cap = Number(e.target.value);
                      setRoomForm({
                        ...roomForm,
                        capacity: cap,
                        roomType: cap === 1 ? 'SINGLE' : cap === 2 ? 'DOUBLE' : 'TRIPLE',
                      });
                    }}
                  >
                    <option value={1} className="bg-surface text-text">1 Bed</option>
                    <option value={2} className="bg-surface text-text">2 Beds</option>
                    <option value={3} className="bg-surface text-text">3 Beds</option>
                  </Select>
                </div>
                <Button
                  type="button"
                  onClick={() => createRoom.mutate()}
                  loading={createRoom.isPending}
                  disabled={!roomForm.blockId || !roomForm.roomNumber}
                  className="w-full"
                >
                  Create Room
                </Button>
              </Card>
            </div>
          )}

          {/* Existing Hostels Grid */}
          <Card strong className="p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div>
                <h2 className="text-base font-bold text-text">Registered Hostels</h2>
                <p className="text-xs text-muted mt-0.5">
                  Campus residence halls with bed capacity distribution and status.
                </p>
              </div>
              {hostels && (
                <Badge variant="primary">{hostels.length} Buildings</Badge>
              )}
            </div>

            {hostelsError ? (
              <EmptyState
                icon={<Building2 className="w-6 h-6" />}
                title="Unable to Load Hostels"
                description={getErrorMessage(hostelsErrorObj)}
              />
            ) : hostelsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="glass-panel rounded-2xl p-5 space-y-3">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-2.5 w-full rounded-full" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                ))}
              </div>
            ) : hostels && hostels.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {hostels.map((h, idx) => {
                  const pctOfCampusMax = Math.round(((h.totalCapacity || 0) / maxHostelCapacity) * 100);
                  return (
                    <motion.div
                      key={h._id}
                      initial={shouldReduceMotion ? undefined : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: shouldReduceMotion ? 0 : idx * 0.04 }}
                    >
                      <div className="p-5 space-y-4 h-full flex flex-col justify-between rounded-2xl bg-surface/50 border border-border/15 hover:border-border/35 transition">
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-text text-base truncate">{h.name}</p>
                              <p className="text-xs font-mono text-muted mt-0.5">{h.code}</p>
                            </div>
                            <Badge variant={GENDER_BADGE[h.gender] || 'neutral'}>
                              {h.gender}
                            </Badge>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted font-medium">Capacity Scale</span>
                              <span className="font-bold text-text">
                                {h.totalCapacity || 0} beds
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-surface-elevated/80 border border-border/15 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-cyan transition-all duration-500"
                                style={{ width: `${Math.max(8, pctOfCampusMax)}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-border/15 flex items-center justify-between text-xs">
                          <span className="text-muted">Residence Status</span>
                          <Badge variant={h.isActive ? 'success' : 'neutral'} dot>
                            {h.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={<Building2 className="w-6 h-6" />}
                title="No Hostels Registered"
                description="Add a campus residence building above to begin provisioning blocks, rooms, and beds."
              />
            )}
          </Card>
        </div>
      ) : (
        <div className={`grid grid-cols-1 ${canManageCycles ? 'lg:grid-cols-3' : ''} gap-6`}>
          {canManageCycles && (
            <Card className="p-6 space-y-4 h-fit">
              <h2 className="text-sm font-bold text-text flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-surface-elevated/80 border border-border/20 text-text flex items-center justify-center">
                  <CalendarClock className="w-3.5 h-3.5" />
                </span>
                New Allocation Cycle
              </h2>
              <Input
                label="Cycle Title"
                placeholder="Title (e.g. Winter 2026 Allotment)"
                value={cycleForm.title}
                onChange={(e) => setCycleForm({ ...cycleForm, title: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Academic Year"
                  placeholder="2026-2027"
                  value={cycleForm.academicYear}
                  onChange={(e) => setCycleForm({ ...cycleForm, academicYear: e.target.value })}
                />
                <Select
                  label="Semester"
                  aria-label="Semester"
                  value={cycleForm.semester}
                  onChange={(e) => setCycleForm({ ...cycleForm, semester: Number(e.target.value) })}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={sem} className="bg-surface text-text">
                      Semester {sem}
                    </option>
                  ))}
                </Select>
              </div>
              <Input
                type="datetime-local"
                label="Window Start"
                value={cycleForm.windowStart}
                onChange={(e) => setCycleForm({ ...cycleForm, windowStart: e.target.value })}
              />
              <Input
                type="datetime-local"
                label="Window End"
                value={cycleForm.windowEnd}
                onChange={(e) => setCycleForm({ ...cycleForm, windowEnd: e.target.value })}
              />
              <Input
                type="number"
                label="Lottery Seed"
                value={cycleForm.randomSeed}
                onChange={(e) => setCycleForm({ ...cycleForm, randomSeed: Number(e.target.value) })}
              />
              <Button
                type="button"
                onClick={() => createCycle.mutate()}
                loading={createCycle.isPending}
                disabled={!cycleForm.title.trim() || !cycleForm.windowStart || !cycleForm.windowEnd}
                className="w-full"
              >
                Create Cycle
              </Button>
            </Card>
          )}

          <Card strong className={`${canManageCycles ? 'lg:col-span-2' : ''} p-6 sm:p-7 space-y-4`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-text">All Allocation Cycles</h2>
              {cycles && <Badge variant="primary">{cycles.length} Cycles</Badge>}
            </div>

            {cyclesError ? (
              <EmptyState
                icon={<CalendarClock className="w-6 h-6" />}
                title="Unable to Load Cycles"
                description={getErrorMessage(cyclesErrorObj)}
              />
            ) : cyclesLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="glass-panel rounded-2xl p-4 space-y-2">
                    <Skeleton className="h-5 w-52" />
                    <Skeleton className="h-4 w-36" />
                  </div>
                ))}
              </div>
            ) : cycles && cycles.length > 0 ? (
              <div className="space-y-3">
                {cycles.map((c) => (
                  <div
                    key={c._id}
                    className="p-4 rounded-2xl bg-surface/50 border border-border/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-border/35 transition"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="font-bold text-text text-sm truncate">{c.title}</p>
                      <p className="text-xs text-muted">
                        {c.academicYear} &middot; Semester {c.semester} &middot; Seed {c.randomSeed ?? 42}
                      </p>
                      {c.windowStart && c.windowEnd && (
                        <p className="text-[11px] text-muted/80">
                          {new Date(c.windowStart).toLocaleDateString()} &ndash;{' '}
                          {new Date(c.windowEnd).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Badge variant={CYCLE_BADGE[c.status] || 'neutral'} dot>
                        {c.status}
                      </Badge>
                      {canManageCycles && c.status === 'DRAFT' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => updateCycleStatus.mutate({ id: c._id, status: 'OPEN' })}
                        >
                          Open Intake
                        </Button>
                      )}
                      {canManageCycles && c.status === 'OPEN' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => updateCycleStatus.mutate({ id: c._id, status: 'CLOSED' })}
                        >
                          Close Intake
                        </Button>
                      )}
                      {canManageCycles && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openEditCycleModal(c)}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<CalendarClock className="w-6 h-6" />}
                title="No Allocation Cycles Created"
                description="Create a semester allocation cycle to open applications and execute room matching."
              />
            )}
          </Card>

          <Modal
            isOpen={Boolean(editingCycle)}
            onClose={() => setEditingCycle(null)}
            title="Edit Allocation Cycle"
            subtitle={editingCycle?.title}
            maxWidthClass="max-w-lg"
          >
            <div className="space-y-4">
              <Input
                label="Cycle Title"
                value={editCycleForm.title}
                onChange={(e) => setEditCycleForm({ ...editCycleForm, title: e.target.value })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="Academic Year"
                  value={editCycleForm.academicYear}
                  onChange={(e) =>
                    setEditCycleForm({ ...editCycleForm, academicYear: e.target.value })
                  }
                />
                <Select
                  label="Semester"
                  value={editCycleForm.semester}
                  onChange={(e) =>
                    setEditCycleForm({ ...editCycleForm, semester: Number(e.target.value) })
                  }
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={sem} className="bg-surface text-text">
                      Semester {sem}
                    </option>
                  ))}
                </Select>
                <Select
                  label="Status"
                  value={editCycleForm.status}
                  onChange={(e) => setEditCycleForm({ ...editCycleForm, status: e.target.value })}
                >
                  {CYCLE_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st} className="bg-surface text-text">
                      {st}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  type="datetime-local"
                  label="Window Start"
                  value={editCycleForm.windowStart}
                  onChange={(e) =>
                    setEditCycleForm({ ...editCycleForm, windowStart: e.target.value })
                  }
                />
                <Input
                  type="datetime-local"
                  label="Window End"
                  value={editCycleForm.windowEnd}
                  onChange={(e) =>
                    setEditCycleForm({ ...editCycleForm, windowEnd: e.target.value })
                  }
                />
              </div>

              <Input
                type="number"
                label="Lottery Seed"
                value={editCycleForm.randomSeed}
                onChange={(e) =>
                  setEditCycleForm({ ...editCycleForm, randomSeed: Number(e.target.value) })
                }
              />

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setEditingCycle(null)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  loading={updateCycle.isPending}
                  disabled={
                    !editCycleForm.title.trim() ||
                    !editCycleForm.windowStart ||
                    !editCycleForm.windowEnd
                  }
                  onClick={() => updateCycle.mutate()}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          </Modal>
        </div>
      )}
    </div>
  );
}
