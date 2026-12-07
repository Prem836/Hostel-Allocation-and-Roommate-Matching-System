'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Lock,
  Mail,
  User,
  Hash,
  ArrowRight,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import {
  Button,
  Card,
  Input,
  Select,
  Tabs,
  Toast,
  Badge,
} from '@/components/ui';

type GenderOption = 'MALE' | 'FEMALE' | 'OTHER';

export default function AuthPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  const shouldReduceMotion = useReducedMotion();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [loginForm, setLoginForm] = useState({ emailOrReg: '', password: '' });
  const [regForm, setRegForm] = useState({
    registrationNumber: '',
    email: '',
    password: '',
    fullName: '',
    gender: 'MALE' as GenderOption,
    department: 'CSE',
    yearOfStudy: 2,
    isAccessibleNeed: false,
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginForm.emailOrReg.trim() || !loginForm.password) {
      setError('Please enter both your email/registration ID and password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/auth/login', loginForm);
      const { user, token } = res.data.data;
      setAuth(user, token);
      router.push(user.role === 'STUDENT' ? '/student/apply' : '/warden/floor-map');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regForm.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/auth/register', regForm);
      const { user, token } = res.data.data;
      setAuth(user, token);
      router.push(user.role === 'STUDENT' ? '/student/apply' : '/inventory');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-10">
      <motion.div
        initial={shouldReduceMotion ? undefined : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="w-full max-w-lg"
      >
        <Card strong className="overflow-hidden p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <Badge variant="primary">
              <Building2 className="w-3 h-3" /> Campus Residence Auth
            </Badge>
            <span className="text-[11px] font-mono text-muted">HTTPS · JWT Secured</span>
          </div>

          <Tabs
            layoutId="auth-mode-tab"
            fullWidth
            value={mode}
            onChange={(val) => {
              setMode(val);
              setError(null);
            }}
            options={[
              { value: 'login', label: 'Student & Staff Login' },
              { value: 'register', label: 'New Registration' },
            ]}
          />

          <Toast message={error} type="error" onDismiss={() => setError(null)} />

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4" noValidate>
              <div>
                <h1 className="text-2xl font-extrabold text-text tracking-tight">
                  Sign in to your account
                </h1>
                <p className="text-xs text-muted mt-1">
                  Enter your official college email address or student registration number.
                </p>
              </div>

              <Input
                label="Email or Registration ID"
                type="text"
                required
                icon={<Mail className="w-4 h-4" />}
                value={loginForm.emailOrReg}
                onChange={(e) => setLoginForm({ ...loginForm, emailOrReg: e.target.value })}
                placeholder="student@university.edu or 2026CS001"
              />

              <Input
                label="Password"
                type="password"
                required
                icon={<Lock className="w-4 h-4" />}
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                placeholder="Enter your account password"
              />

              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                {loading ? 'Verifying credentials...' : 'Sign In'}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold text-text tracking-tight">
                  Create Your Student Profile
                </h1>
                <p className="text-xs text-muted mt-1">
                  Fill in your academic and residence profile details to get started.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Full Name"
                  type="text"
                  required
                  icon={<User className="w-3.5 h-3.5" />}
                  value={regForm.fullName}
                  onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                  placeholder="e.g. Aarav Sharma"
                />
                <Input
                  label="Registration No."
                  type="text"
                  required
                  icon={<Hash className="w-3.5 h-3.5" />}
                  value={regForm.registrationNumber}
                  onChange={(e) =>
                    setRegForm({ ...regForm, registrationNumber: e.target.value })
                  }
                  placeholder="e.g. 2026CSE001"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Campus Email"
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="student@university.edu"
                />
                <Input
                  label="Password (min 8 chars)"
                  type="password"
                  required
                  minLength={8}
                  error={
                    regForm.password.length > 0 && regForm.password.length < 8
                      ? 'Minimum 8 characters required'
                      : undefined
                  }
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  placeholder="Create a secure password"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Gender"
                  value={regForm.gender}
                  onChange={(e) =>
                    setRegForm({ ...regForm, gender: e.target.value as GenderOption })
                  }
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </Select>

                <Input
                  label="Department"
                  type="text"
                  value={regForm.department}
                  onChange={(e) => setRegForm({ ...regForm, department: e.target.value })}
                  placeholder="e.g. CSE"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs text-muted pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={regForm.isAccessibleNeed}
                  onChange={(e) =>
                    setRegForm({ ...regForm, isAccessibleNeed: e.target.checked })
                  }
                  className="accent-cyan w-4 h-4 rounded"
                />
                <span>Require ground-floor or wheelchair accessible accommodation</span>
              </label>

              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                {loading ? 'Creating student profile...' : 'Complete Registration'}
                {!loading && <CheckCircle2 className="w-4 h-4" />}
              </Button>
            </form>
          )}
        </Card>
      </motion.div>
    </main>
  );
}
