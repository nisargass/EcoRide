import { useState } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import { PageRoute, UserProfile } from '../types';

interface AuthPagesProps {
  mode: 'login' | 'register';
  onSuccess: (user: UserProfile) => void;
  onNavigate: (page: PageRoute) => void;
}

export default function AuthPages({ mode, onSuccess, onNavigate }: AuthPagesProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [role, setRole] = useState<'STUDENT' | 'FACULTY'>('STUDENT');
  const [institutionalId, setInstitutionalId] = useState('');
  const [semester, setSemester] = useState('6');
  const [zoneOrOffice, setZoneOrOffice] = useState('');
  const [designation, setDesignation] = useState('Assistant Professor');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          password,
          phoneNumber,
          department,
          role,
          institutionalId,
          semester: role === 'STUDENT' ? Number(semester) : undefined,
          zoneOrOffice: zoneOrOffice || (role === 'STUDENT' ? 'Indiranagar' : 'Academic Block A'),
          designation: role === 'FACULTY' ? designation : undefined,
        }),
      });
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Campus@2026');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-[#1B241F]">
      <header className="border-b border-[#E2E7E3] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <button
            onClick={() => onNavigate('landing')}
            className="font-display text-xl font-bold tracking-tight text-[#113C2A] whitespace-nowrap"
          >
            EcoRide
          </button>
          <div className="flex items-center gap-4 text-sm">
            <button onClick={() => onNavigate('landing')} className="text-[#54645B] hover:text-[#113C2A]">
              Back to Home
            </button>
            <button
              onClick={() => onNavigate(mode === 'login' ? 'register' : 'login')}
              className="rounded-lg border border-[#E2E7E3] px-4 py-2 font-semibold text-[#113C2A] hover:bg-[#F6F7F5]"
            >
              {mode === 'login' ? 'Create Account' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-6 py-12">
        <div className="rounded-2xl border border-[#E2E7E3] bg-white p-8">
          <h1 className="font-display text-2xl font-bold text-[#113C2A]">
            {mode === 'login' ? 'Sign in to EcoRide' : 'Create your campus carpool account'}
          </h1>
          <p className="mt-1.5 text-sm text-[#54645B]">
            {mode === 'login'
              ? 'Access your Student, Faculty, or Campus Administrator workspace.'
              : 'Register with your university email and USN or Faculty ID.'}
          </p>

          {error && (
            <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <>
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-semibold text-[#54645B]">
                    College Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@campus.edu"
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7E3] px-3.5 py-2.5 text-sm focus:border-[#113C2A] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="block text-xs font-semibold text-[#54645B]">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7E3] px-3.5 py-2.5 text-sm focus:border-[#113C2A] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#113C2A] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1B7A4B] disabled:opacity-60"
                >
                  {submitting ? 'Signing in...' : 'Sign In'}
                </button>
              </form>

              <div className="mt-8 border-t border-[#E2E7E3] pt-5">
                <div className="text-xs font-semibold text-[#54645B]">Quick-fill sample campus accounts</div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemo('aarav.k@campus.edu')}
                    className="rounded-lg border border-[#E2E7E3] px-3 py-1.5 text-xs font-medium text-[#113C2A] hover:bg-[#F6F7F5]"
                  >
                    Student (Aarav)
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo('meera.d@campus.edu')}
                    className="rounded-lg border border-[#E2E7E3] px-3 py-1.5 text-xs font-medium text-[#113C2A] hover:bg-[#F6F7F5]"
                  >
                    Faculty (Dr. Meera)
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo('admin@campus.edu')}
                    className="rounded-lg border border-[#E2E7E3] px-3 py-1.5 text-xs font-medium text-[#113C2A] hover:bg-[#F6F7F5]"
                  >
                    Admin Console
                  </button>
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleRegister} className="mt-6 space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F2F5F3] p-1">
                <button
                  type="button"
                  onClick={() => setRole('STUDENT')}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                    role === 'STUDENT' ? 'bg-white text-[#113C2A] shadow-sm' : 'text-[#54645B]'
                  }`}
                >
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => setRole('FACULTY')}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                    role === 'FACULTY' ? 'bg-white text-[#113C2A] shadow-sm' : 'text-[#54645B]'
                  }`}
                >
                  Faculty
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#54645B]">Full Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7E3] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#54645B]">College Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@campus.edu"
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7E3] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#54645B]">
                    {role === 'STUDENT' ? 'USN' : 'Faculty ID'}
                  </label>
                  <input
                    required
                    value={institutionalId}
                    onChange={(e) => setInstitutionalId(e.target.value)}
                    placeholder={role === 'STUDENT' ? '1RV24CS025' : 'FAC-CSE-312'}
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7E3] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#54645B]">Phone Number</label>
                  <input
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+91-98450-00000"
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7E3] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#54645B]">Department</label>
                  <input
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7E3] px-3.5 py-2.5 text-sm"
                  />
                </div>
                {role === 'STUDENT' ? (
                  <div>
                    <label className="block text-xs font-semibold text-[#54645B]">Semester</label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#E2E7E3] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-[#54645B]">Designation</label>
                    <input
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#E2E7E3] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#54645B]">
                    {role === 'STUDENT' ? 'Residential Zone' : 'Office Block'}
                  </label>
                  <input
                    value={zoneOrOffice}
                    onChange={(e) => setZoneOrOffice(e.target.value)}
                    placeholder={role === 'STUDENT' ? 'Indiranagar' : 'Engineering Block C'}
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7E3] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#54645B]">Password (min 6 chars)</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7E3] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#113C2A] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1B7A4B] disabled:opacity-60"
              >
                {submitting ? 'Creating account...' : 'Create Campus Account'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
