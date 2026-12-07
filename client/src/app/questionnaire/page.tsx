'use client';

import React, { useState } from 'react';
import { Sparkles, CheckCircle2, Moon, BookOpen, Volume2, Cigarette } from 'lucide-react';
import { Badge, Button, Card, Toast } from '@/components/ui';

interface TraitOption {
  label: string;
  value: number;
}

interface TraitQuestion {
  key: 'sleep' | 'study' | 'cleanliness' | 'noise' | 'smoking';
  title: string;
  icon: React.ReactNode;
  value: number;
  setValue: (v: number) => void;
  step: number;
  liveLabel: (val: number) => string;
  segments: TraitOption[];
}

export default function QuestionnairePage() {
  const [consent, setConsent] = useState(false);
  const [sleep, setSleep] = useState(0.5);
  const [study, setStudy] = useState(0.5);
  const [cleanliness, setCleanliness] = useState(0.7);
  const [noise, setNoise] = useState(0.3);
  const [smoking, setSmoking] = useState(0.0);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) return;
    setSubmitted(true);
  };

  const traits: TraitQuestion[] = [
    {
      key: 'sleep',
      title: 'Sleep Routine',
      icon: <Moon className="w-4 h-4 text-cyan" />,
      value: sleep,
      setValue: setSleep,
      step: 0.1,
      liveLabel: (v) =>
        v < 0.4
          ? 'Night Owl (Late Sleeper)'
          : v > 0.6
          ? 'Early Riser (Morning Person)'
          : 'Flexible / Moderate',
      segments: [
        { label: 'Night Owl', value: 0.1 },
        { label: 'Flexible', value: 0.5 },
        { label: 'Early Bird', value: 0.9 },
      ],
    },
    {
      key: 'study',
      title: 'Study Location',
      icon: <BookOpen className="w-4 h-4 text-cyan" />,
      value: study,
      setValue: setStudy,
      step: 0.1,
      liveLabel: (v) =>
        v < 0.4 ? 'In the Room' : v > 0.6 ? 'Library / Reading Hall' : 'Mixed Study Locations',
      segments: [
        { label: 'In Room', value: 0.1 },
        { label: 'Mixed', value: 0.5 },
        { label: 'Library', value: 0.9 },
      ],
    },
    {
      key: 'cleanliness',
      title: 'Room Tidiness',
      icon: <Sparkles className="w-4 h-4 text-cyan" />,
      value: cleanliness,
      setValue: setCleanliness,
      step: 0.1,
      liveLabel: (v) =>
        v < 0.4
          ? 'Casual / Relaxed'
          : v > 0.6
          ? 'Very Tidy / Organized'
          : 'Moderate Cleanliness',
      segments: [
        { label: 'Relaxed', value: 0.2 },
        { label: 'Moderate', value: 0.5 },
        { label: 'Spotless', value: 0.9 },
      ],
    },
    {
      key: 'noise',
      title: 'Noise Tolerance',
      icon: <Volume2 className="w-4 h-4 text-cyan" />,
      value: noise,
      setValue: setNoise,
      step: 0.1,
      liveLabel: (v) =>
        v < 0.4
          ? 'Quiet Silence Preferred'
          : v > 0.6
          ? 'Music & Chatting Welcomed'
          : 'Moderate Sound Tolerance',
      segments: [
        { label: 'Pin-Drop Quiet', value: 0.1 },
        { label: 'Moderate', value: 0.5 },
        { label: 'Social / Music', value: 0.9 },
      ],
    },
    {
      key: 'smoking',
      title: 'Smoking & Environment',
      icon: <Cigarette className="w-4 h-4 text-cyan" />,
      value: smoking,
      setValue: setSmoking,
      step: 0.5,
      liveLabel: (v) =>
        v === 0 ? 'Strictly Non-Smoking Roommate Only' : v === 0.5 ? 'Occasional Tolerance' : 'Flexible',
      segments: [
        { label: 'Strictly Smoke-Free', value: 0 },
        { label: 'Neutral', value: 0.5 },
        { label: 'Flexible', value: 1 },
      ],
    },
  ];

  return (
    <main className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <div className="text-center space-y-2">
        <Badge variant="primary">Student Living Harmony</Badge>
        <h1 className="text-3xl font-extrabold text-text tracking-tight">
          Roommate Compatibility Preferences
        </h1>
        <p className="text-muted text-sm max-w-xl mx-auto">
          Select quick presets or drag each slider to help the housing engine pair you with compatible roommates.
        </p>
      </div>

      {submitted ? (
        <Card className="p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-success/15 border border-success/35 text-success flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-text">Preferences Recorded Successfully</h2>
          <p className="text-sm text-muted max-w-md mx-auto">
            Your daily living routine preferences will be considered during room assignments for this semester.
          </p>
          <div className="pt-2">
            <Button variant="secondary" onClick={() => setSubmitted(false)}>
              Adjust Responses
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="p-6 sm:p-8">
          <Toast
            message={
              !consent
                ? null
                : null
            }
          />
          <form onSubmit={handleSubmit} className="space-y-5">
            {traits.map((t) => (
              <div
                key={t.key}
                className="p-4 rounded-2xl bg-surface/55 border border-border/15 space-y-3"
              >
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <span className="text-sm font-bold text-text flex items-center gap-2">
                    {t.icon}
                    {t.title}
                  </span>
                  <Badge variant="primary">{t.liveLabel(t.value)}</Badge>
                </div>

                {/* Segmented Quick-Pick Buttons */}
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-surface-elevated/60 border border-border/10">
                  {t.segments.map((seg) => {
                    const active = Math.abs(t.value - seg.value) < 0.2;
                    return (
                      <button
                        key={seg.label}
                        type="button"
                        onClick={() => t.setValue(seg.value)}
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
                  aria-label={t.title}
                  min="0"
                  max="1"
                  step={t.step}
                  value={t.value}
                  onChange={(e) => t.setValue(parseFloat(e.target.value))}
                  className="w-full accent-cyan cursor-pointer"
                />
              </div>
            ))}

            <label className="p-4 rounded-2xl bg-surface/55 border border-border/20 flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                id="consent"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-cyan w-4 h-4 rounded cursor-pointer"
              />
              <span className="text-xs text-text leading-relaxed">
                <strong>Confidentiality Declaration:</strong> I authorize the campus residence committee to use these lifestyle responses strictly for roommate pairing. Individual responses remain encrypted and confidential.
              </span>
            </label>

            <Button type="submit" variant="primary" size="lg" disabled={!consent} className="w-full">
              Save Living Habits
            </Button>
          </form>
        </Card>
      )}
    </main>
  );
}
