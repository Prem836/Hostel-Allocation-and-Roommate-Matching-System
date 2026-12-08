'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ClipboardList,
  ListOrdered,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Lock,
  Moon,
  BookOpen,
  Volume2,
  Cigarette,
  ArrowRight,
  Building2,
} from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import ApplicationTimeline from '@/components/ApplicationTimeline';
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  Skeleton,
  Tabs,
  Toast,
} from '@/components/ui';

interface CycleItem {
  _id: string;
  title: string;
  status: string;
}

interface HostelItem {
  _id: string;
  name: string;
  code: string;
  gender: string;
}

interface MyApplication {
  _id: string;
  status: string;
  ineligibilityReasons?: string[];
  submittedAt: string;
}

export default function StudentHubPage() {
  const queryClient = useQueryClient();
  const { user, isHydrated } = useAuthStore();
  const shouldReduceMotion = useReducedMotion();

  const [step, setStep] = useState<'1' | '2' | '3'>('1');
  const [selectedCycleId, setSelectedCycleId] = useState<string>('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [appForm, setAppForm] = useState({
    cgpa: '8.5',
    feeCleared: true,
    disciplinaryHold: false,
    distanceFromCampusKm: '120',
    isAccessibleRequired: false,
  });

  const parsedCgpa = appForm.cgpa.trim() === '' ? NaN : Number(appForm.cgpa);
  const parsedDistance =
    appForm.distanceFromCampusKm.trim() === '' ? NaN : Number(appForm.distanceFromCampusKm);
  const cgpaError =
    appForm.cgpa.trim() !== '' && (Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10)
      ? 'Enter a valid CGPA between 0.00 and 10.00'
      : undefined;
  const distanceError =
    appForm.distanceFromCampusKm.trim() !== '' && (Number.isNaN(parsedDistance) || parsedDistance < 0)
      ? 'Enter a distance of 0 km or more'
      : undefined;

  const [rankedHostelIds, setRankedHostelIds] = useState<string[]>([]);
  const [preferredRoomTypes, setPreferredRoomTypes] = useState<string[]>(['DOUBLE', 'TRIPLE']);
  const [requestedRoommateRegNumber, setRequestedRoommateRegNumber] = useState('');

  const [survey, setSurvey] = useState({
    consentGiven: false,
    sleepSchedule: 0.5,
    studyHabit: 0.5,
    cleanliness: 0.8,
    noiseTolerance: 0.3,
    smokingTolerance: 0.0,
    personalNotes: '',
  });

  const { data: cycles, isLoading: isCyclesLoading } = useQuery<CycleItem[]>({
    queryKey: ['cycles-all'],
    queryFn: async () => {
      const res = await api.get('/cycles');
      const list = res.data.data as CycleItem[];
      if (list.length > 0 && !selectedCycleId) {
        const open = list.find((c) => c.status === 'OPEN') || list[0];
        setSelectedCycleId(open._id);
      }
      return list;
    },
  });

  const { data: hostels, isLoading: isHostelsLoading } = useQuery<HostelItem[]>({
    queryKey: ['hostels-all'],
    queryFn: async () => {
      const res = await api.get('/inventory/hostels');
      return res.data.data as HostelItem[];
    },
  });

  const eligibleHostels = hostels?.filter((h) => {
    if (!user?.gender) return true;
    if (user.gender === 'OTHER') return h.gender === 'COED';
    return h.gender === 'COED' || h.gender === user.gender;
  });

  useEffect(() => {
    if (eligibleHostels && eligibleHostels.length > 0 && rankedHostelIds.length === 0) {
      setRankedHostelIds(eligibleHostels.map((h) => h._id));
    }
  }, [eligibleHostels, rankedHostelIds.length]);

  const { data: myApp } = useQuery<MyApplication | null>({
    queryKey: ['my-application', selectedCycleId, user?._id],
    queryFn: async () => {
      const res = await api.get(`/cycles/${selectedCycleId}/my-application`);
      return res.data.data as MyApplication | null;
    },
    enabled: !!selectedCycleId && !!user && user.role === 'STUDENT',
  });

  const applyMutation = useMutation({
    mutationFn: async () => {
      if (Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
        throw new Error('Please enter a valid CGPA between 0.00 and 10.00');
      }
      if (Number.isNaN(parsedDistance) || parsedDistance < 0) {
        throw new Error('Please enter a valid home distance in km');
      }
      const res = await api.post(`/cycles/${selectedCycleId}/apply`, {
        ...appForm,
        cgpa: parsedCgpa,
        distanceFromCampusKm: parsedDistance,
      });
      return res.data.data;
    },
    onSuccess: () => {
      setBanner({ type: 'success', text: 'Application details recorded. Next, rank your hostel preferences.' });
      queryClient.invalidateQueries({ queryKey: ['my-application'] });
      setStep('2');
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const prefMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/cycles/${selectedCycleId}/preferences`, {
        rankedHostelIds,
        preferredRoomTypes,
        requestedRoommateRegNumber: requestedRoommateRegNumber || undefined,
      });
      return res.data.data;
    },
    onSuccess: () => {
      setBanner({ type: 'success', text: 'Hostel choices saved. Please complete your living habits survey.' });
      setStep('3');
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const surveyMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/cycles/${selectedCycleId}/questionnaire`, survey);
      return res.data.data;
    },
    onSuccess: () => {
      setBanner({
        type: 'success',
        text: 'Your living habit preferences have been safely recorded for roommate compatibility matching.',
      });
    },
    onError: (err) => setBanner({ type: 'error', text: getErrorMessage(err) }),
  });

  const moveHostel = (idx: number, dir: -1 | 1) => {
    const next = [...rankedHostelIds];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setRankedHostelIds(next);
  };

  const toggleRoomType = (rt: string) => {
    setPreferredRoomTypes((prev) =>
      prev.includes(rt) ? (prev.length > 1 ? prev.filter((x) => x !== rt) : prev) : [...prev, rt]
    );
  };

  if (!isHydrated) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-10 space-y-6">
        <Skeleton className="h-12 w-72 rounded-xl" />
        <Skeleton className="h-64 w-full rounded-glass" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16">
        <Card className="p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-surface-elevated/80 border border-border/20 text-text flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-text">Student Sign-In Required</h1>
          <p className="text-sm text-muted">
            Please log in with your student credentials to submit your hostel application and preference rankings.
          </p>
          <div className="pt-2">
            <Link
              href="/auth"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-pill bg-primary text-primary-text border border-border/25 text-sm font-bold shadow-pill-soft hover:opacity-90 transition"
            >
              Sign In with Campus ID <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge variant="primary">Hostel Application Portal</Badge>
          <h1 className="text-3xl font-extrabold text-text mt-2 tracking-tight">
            Room Allotment &amp; Preferences
          </h1>
        </div>

        <div className="min-w-[250px]">
          {isCyclesLoading ? (
            <Skeleton className="h-11 w-full rounded-xl" />
          ) : (
            <Select
              label="Current Allotment Window"
              value={selectedCycleId}
              onChange={(e) => setSelectedCycleId(e.target.value)}
            >
              {cycles?.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title} ({c.status})
                </option>
              ))}
            </Select>
          )}
        </div>
      </div>

      {/* Step Switcher Tabs */}
      <Tabs
        layoutId="student-apply-step"
        fullWidth
        value={step}
        onChange={setStep}
        options={[
          { value: '1', label: '1. Basic Details', icon: <ClipboardList className="w-4 h-4" /> },
          { value: '2', label: '2. Hostel Choices', icon: <ListOrdered className="w-4 h-4" /> },
          { value: '3', label: '3. Living Habits', icon: <Sparkles className="w-4 h-4" /> },
        ]}
      />

      <Toast
        message={banner?.text ?? null}
        type={banner?.type === 'success' ? 'success' : 'error'}
        onDismiss={() => setBanner(null)}
      />

      {/* Application Timeline Progress Stepper */}
      <div>
        <ApplicationTimeline
          application={myApp}
          cycle={cycles?.find((c) => c._id === selectedCycleId) || cycles?.[0]}
        />
        {myApp && (
          <div className="mt-3 flex justify-end">
            <Link
              href="/student/status"
              className="text-xs font-bold text-cyan hover:underline transition inline-flex items-center gap-1"
            >
              View full status history, reasons &amp; withdrawal options
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </div>

      {/* Step Panels */}
      {step === '1' && (
        <motion.div
          key="step-1"
          initial={shouldReduceMotion ? undefined : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <Card className="p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-text">Academic &amp; Distance Eligibility</h2>
              <p className="text-xs text-muted mt-1">
                Provide your current academic standing and permanent residence distance to evaluate allotment priority.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Cumulative GPA (0.00 – 10.00)"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                max="10"
                placeholder="e.g. 8.50"
                error={cgpaError}
                value={appForm.cgpa}
                onChange={(e) => setAppForm({ ...appForm, cgpa: e.target.value })}
              />
              <Input
                label="Permanent Home Distance (km)"
                type="number"
                inputMode="numeric"
                min="0"
                placeholder="e.g. 120"
                error={distanceError}
                value={appForm.distanceFromCampusKm}
                onChange={(e) =>
                  setAppForm({
                    ...appForm,
                    distanceFromCampusKm: e.target.value,
                  })
                }
              />
            </div>

            <div className="space-y-3 pt-1">
              <label className="flex items-center gap-2.5 text-sm text-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={appForm.feeCleared}
                  onChange={(e) => setAppForm({ ...appForm, feeCleared: e.target.checked })}
                  className="accent-cyan w-4 h-4 rounded"
                />
                All college tuition and hostel dues are cleared up to date
              </label>
              <label className="flex items-center gap-2.5 text-sm text-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={appForm.isAccessibleRequired}
                  onChange={(e) =>
                    setAppForm({ ...appForm, isAccessibleRequired: e.target.checked })
                  }
                  className="accent-cyan w-4 h-4 rounded"
                />
                Medical disability or wheelchair accessibility requested (ground floor allotment)
              </label>
            </div>

            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => applyMutation.mutate()}
              disabled={
                !selectedCycleId ||
                appForm.cgpa.trim() === '' ||
                appForm.distanceFromCampusKm.trim() === '' ||
                Boolean(cgpaError) ||
                Boolean(distanceError)
              }
              loading={applyMutation.isPending}
              className="w-full"
            >
              {applyMutation.isPending
                ? 'Verifying & Saving...'
                : 'Save & Continue to Hostel Preferences'}
            </Button>
          </Card>
        </motion.div>
      )}

      {step === '2' && (
        <motion.div
          key="step-2"
          initial={shouldReduceMotion ? undefined : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <Card className="p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl font-bold text-text">Rank Your Preferred Hostels</h2>
              <p className="text-xs text-muted mt-1">
                Select your preferred hostels from the campus directory and arrange them in order of priority.
              </p>
            </div>

            {isHostelsLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : !hostels || hostels.length === 0 ? (
              <div className="p-5 rounded-2xl bg-surface/55 border border-border/20 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-text">
                  <Building2 className="w-4 h-4 text-cyan" />
                  No Hostels Registered in Database
                </div>
                <p className="text-xs text-muted">
                  The campus inventory currently has no active hostels. Initialize the standard campus residences automatically.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={async () => {
                    await api.post('/inventory/seed');
                    queryClient.invalidateQueries({ queryKey: ['hostels-all'] });
                  }}
                >
                  Initialize Campus Residences
                </Button>
              </div>
            ) : !eligibleHostels || eligibleHostels.length === 0 ? (
              <div className="p-5 rounded-2xl bg-warning/10 border border-warning/30 space-y-2 text-xs text-text">
                <p className="font-bold">No Gender-Eligible Hostels Found</p>
                <p className="text-muted">
                  No active hostels currently match your profile gender policy ({user.gender}). Contact Student Housing Administration.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Your Ranked Choices ({rankedHostelIds.length})
                  </p>
                  {rankedHostelIds.map((hId, idx) => {
                    const h = eligibleHostels.find((x) => x._id === hId);
                    return (
                      <div
                        key={hId}
                        className="p-3.5 rounded-2xl border border-border/15 bg-surface/55 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-pill-active text-pill-active-text border border-border/25 text-xs font-bold flex items-center justify-center shrink-0">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-text truncate">{h?.name || hId}</p>
                            <p className="text-[11px] text-muted">
                              {h?.code} · {h?.gender} Hostel
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveHostel(idx, -1)}
                            aria-label="Move hostel preference higher"
                            className="p-1.5 rounded-lg text-muted hover:text-text hover:bg-surface-elevated/60 border border-transparent hover:border-border/20 transition"
                          >
                            <ArrowUp className="w-4 h-4 text-text" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveHostel(idx, 1)}
                            aria-label="Move hostel preference lower"
                            className="p-1.5 rounded-lg text-muted hover:text-text hover:bg-surface-elevated/60 border border-transparent hover:border-border/20 transition"
                          >
                            <ArrowDown className="w-4 h-4 text-text" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setRankedHostelIds((prev) => prev.filter((id) => id !== hId))
                            }
                            className="px-2 py-1 text-[11px] font-bold text-danger hover:bg-danger/15 rounded-lg ml-1 transition"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {eligibleHostels.some((h) => !rankedHostelIds.includes(h._id)) && (
                  <div className="space-y-2 pt-3 border-t border-border/10">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">
                      Available Eligible Hostels to Add
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {eligibleHostels
                        .filter((h) => !rankedHostelIds.includes(h._id))
                        .map((h) => (
                          <Button
                            key={h._id}
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setRankedHostelIds((prev) => [...prev, h._id])}
                          >
                            + {h.name} ({h.code})
                          </Button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-2">
                Room Sharing Type Preference
              </label>
              <div className="flex flex-wrap gap-2">
                {['SINGLE', 'DOUBLE', 'TRIPLE', 'DORMITORY'].map((rt) => {
                  const selected = preferredRoomTypes.includes(rt);
                  return (
                    <button
                      key={rt}
                      type="button"
                      onClick={() => toggleRoomType(rt)}
                      className={`px-4 py-2 rounded-pill text-xs font-bold border transition ${
                        selected
                          ? 'bg-pill-active text-pill-active-text border-border/35 shadow-sm'
                          : 'bg-surface/45 border-border/20 text-text hover:border-border/35'
                      }`}
                    >
                      {rt}
                    </button>
                  );
                })}
              </div>
            </div>

            <Input
              label="Requested Roommate Registration ID (Optional)"
              type="text"
              value={requestedRoommateRegNumber}
              onChange={(e) => setRequestedRoommateRegNumber(e.target.value)}
              placeholder="e.g. 2026CSE002"
              hint="If both students list each other as mutual roommate requests, the allotment office prioritizes placing you in the same room."
            />

            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => prefMutation.mutate()}
              disabled={rankedHostelIds.length === 0}
              loading={prefMutation.isPending}
              className="w-full"
            >
              {prefMutation.isPending ? 'Saving choices...' : 'Save Choices & Go to Living Habits'}
            </Button>
          </Card>
        </motion.div>
      )}

      {step === '3' && (
        <motion.div
          key="step-3"
          initial={shouldReduceMotion ? undefined : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <Card className="p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-text">
                Living Habits &amp; Roommate Compatibility
              </h2>
              <p className="text-xs text-muted mt-1">
                Use the sliders or quick segmented presets to help pair you with compatible roommates.
              </p>
            </div>

            {[
              {
                key: 'sleepSchedule' as const,
                label: 'Sleep Routine',
                icon: Moon,
                left: 'Night Owl (Late Sleeper)',
                right: 'Early Riser (Morning Person)',
                segments: [
                  { label: 'Night Owl', val: 0.1 },
                  { label: 'Moderate', val: 0.5 },
                  { label: 'Early Riser', val: 0.9 },
                ],
              },
              {
                key: 'studyHabit' as const,
                label: 'Study Preference',
                icon: BookOpen,
                left: 'Studies in Room',
                right: 'Prefers Library / Reading Room',
                segments: [
                  { label: 'In Room', val: 0.1 },
                  { label: 'Balanced', val: 0.5 },
                  { label: 'Library', val: 0.9 },
                ],
              },
              {
                key: 'cleanliness' as const,
                label: 'Room Tidiness Expectation',
                icon: Sparkles,
                left: 'Casual & Relaxed',
                right: 'Spotless & Highly Organized',
                segments: [
                  { label: 'Relaxed', val: 0.2 },
                  { label: 'Moderate', val: 0.5 },
                  { label: 'Spotless', val: 0.9 },
                ],
              },
              {
                key: 'noiseTolerance' as const,
                label: 'Sound & Music Atmosphere',
                icon: Volume2,
                left: 'Prefers Quiet Study Silence',
                right: 'Enjoys Background Music & Chatting',
                segments: [
                  { label: 'Quiet', val: 0.1 },
                  { label: 'Moderate', val: 0.5 },
                  { label: 'Lively', val: 0.9 },
                ],
              },
              {
                key: 'smokingTolerance' as const,
                label: 'Campus Policy & Fresh Air',
                icon: Cigarette,
                left: 'Strict Smoke-Free Environment',
                right: 'Flexible / Moderate',
                segments: [
                  { label: 'Smoke-Free', val: 0.0 },
                  { label: 'Moderate', val: 0.5 },
                  { label: 'Flexible', val: 1.0 },
                ],
              },
            ].map((trait) => {
              const Icon = trait.icon;
              const val = survey[trait.key];
              const liveText =
                val < 0.4 ? trait.left : val > 0.6 ? trait.right : 'Moderate / Flexible';
              return (
                <div
                  key={trait.key}
                  className="p-4 rounded-2xl bg-surface/55 border border-border/15 space-y-3"
                >
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <span className="text-xs font-bold text-text flex items-center gap-2">
                      <Icon className="w-4 h-4 text-cyan" /> {trait.label}
                    </span>
                    <Badge variant="primary">{liveText}</Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-surface-elevated/60 border border-border/15">
                    {trait.segments.map((seg) => {
                      const active = Math.abs(val - seg.val) < 0.2;
                      return (
                        <button
                          key={seg.label}
                          type="button"
                          onClick={() => setSurvey({ ...survey, [trait.key]: seg.val })}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition ${
                            active
                              ? 'bg-pill-active text-pill-active-text shadow-xs'
                              : 'text-muted hover:text-text'
                          }`}
                        >
                          {seg.label}
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="range"
                    aria-label={trait.label}
                    min="0"
                    max="1"
                    step="0.1"
                    value={val}
                    onChange={(e) =>
                      setSurvey({ ...survey, [trait.key]: parseFloat(e.target.value) })
                    }
                    className="w-full accent-cyan cursor-pointer"
                  />
                </div>
              );
            })}

            <label className="p-4 rounded-2xl bg-surface/55 border border-border/20 flex items-start gap-3 text-xs text-text cursor-pointer">
              <input
                type="checkbox"
                checked={survey.consentGiven}
                onChange={(e) => setSurvey({ ...survey, consentGiven: e.target.checked })}
                className="mt-0.5 accent-cyan w-4 h-4 rounded"
              />
              <span className="leading-relaxed">
                <strong>Confidentiality Declaration:</strong> I authorize the residence life committee to use my lifestyle responses solely to identify compatible roommates. My individual question answers remain confidential.
              </span>
            </label>

            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => surveyMutation.mutate()}
              disabled={!survey.consentGiven}
              loading={surveyMutation.isPending}
              className="w-full"
            >
              {surveyMutation.isPending
                ? 'Saving preferences...'
                : 'Save Living Habits & Complete Form'}
            </Button>
          </Card>
        </motion.div>
      )}
    </main>
  );
}
