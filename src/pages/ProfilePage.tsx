import { useState } from 'react';
import { apiRequest } from '../lib/api';
import { UserProfile } from '../types';

interface ProfilePageProps {
  user: UserProfile;
  onUserUpdated: (updated: UserProfile) => void;
}

export default function ProfilePage({ user, onUserUpdated }: ProfilePageProps) {
  const [name, setName] = useState(user.name);
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber);
  const [department, setDepartment] = useState(user.department);
  const [institutionalId, setInstitutionalId] = useState(user.usn || user.facultyId || '');
  const [semester, setSemester] = useState(String(user.semester || 1));
  const [designation, setDesignation] = useState(user.designation || '');
  const [zoneOrOffice, setZoneOrOffice] = useState(user.residentialZone || user.officeBlock || '');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const updated = await apiRequest<UserProfile>('/auth/me', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          phoneNumber,
          department,
          institutionalId,
          semester: user.role === 'STUDENT' ? Number(semester) : undefined,
          designation: user.role === 'FACULTY' ? designation : undefined,
          zoneOrOffice,
        }),
      });
      onUserUpdated(updated);
      setFeedback({ type: 'ok', text: 'Profile updated successfully.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save profile.' });
    } finally {
      setSaving(false);
    }
  };

  const avatarSrc =
    user.role === 'FACULTY'
      ? '/src/assets/images/avatar_faculty_commuter_1796614171027.jpg'
      : '/src/assets/images/avatar_student_commuter_1796614171196.jpg';

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E7E3] pb-5">
        <h1 className="font-display text-2xl font-bold text-[#113C2A]">Profile &amp; Campus Identity</h1>
        <p className="mt-1 text-sm text-[#54645B]">{user.roleSummary}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6 lg:col-span-4">
          <div className="flex items-center gap-4">
            <img
              src={avatarSrc}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-full object-cover border border-[#E2E7E3]"
            />
            <div>
              <div className="font-display text-lg font-bold text-[#113C2A]">{user.name}</div>
              <div className="text-xs text-[#54645B]">{user.email}</div>
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-[#EEF2EF] pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-[#54645B]">Role</span>
              <span className="font-semibold text-[#113C2A]">{user.role}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#54645B]">Monthly Allowance</span>
              <span className="font-mono font-semibold text-[#113C2A] tabular-nums">{user.maxMonthlyAllowance} rides</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#54645B]">Allocation Priority</span>
              <span className="font-mono font-semibold text-[#1B7A4B] tabular-nums">{user.priorityScore}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-[#E2E7E3] bg-white p-6 lg:col-span-8">
          <h2 className="font-display text-base font-semibold text-[#113C2A]">Edit Campus Profile</h2>

          {feedback && (
            <div
              className={`rounded-lg border px-4 py-3 text-sm ${
                feedback.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Phone Number</label>
              <input
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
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
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
              />
            </div>
            {user.role !== 'ADMIN' && (
              <div>
                <label className="block text-xs font-semibold text-[#54645B]">
                  {user.role === 'FACULTY' ? 'Faculty ID' : 'USN'}
                </label>
                <input
                  value={institutionalId}
                  onChange={(e) => setInstitutionalId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          {user.role === 'STUDENT' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#54645B]">Semester</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#54645B]">Residential Zone</label>
                <input
                  value={zoneOrOffice}
                  onChange={(e) => setZoneOrOffice(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          {user.role === 'FACULTY' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#54645B]">Designation</label>
                <input
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#54645B]">Office Block</label>
                <input
                  value={zoneOrOffice}
                  onChange={(e) => setZoneOrOffice(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#113C2A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1B7A4B] disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}
