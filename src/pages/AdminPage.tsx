import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { RideItem, UserProfile } from '../types';
import StatusIndicator from '../components/StatusIndicator';

interface AdminPageProps {
  onRefreshSummary: () => void;
}

export default function AdminPage({ onRefreshSummary }: AdminPageProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [rides, setRides] = useState<RideItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [u, r] = await Promise.all([
        apiRequest<UserProfile[]>('/admin/users'),
        apiRequest<RideItem[]>('/admin/rides'),
      ]);
      setUsers(u);
      setRides(r);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const toggleUser = async (target: UserProfile) => {
    await apiRequest(`/admin/users/${target.userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !target.active }),
    });
    setFeedback(`Updated account status for ${target.name}.`);
    await loadAdminData();
    onRefreshSummary();
  };

  const cancelRide = async (rideId: number) => {
    await apiRequest(`/rides/${rideId}/cancel`, { method: 'POST' });
    setFeedback(`Ride #${rideId} cancelled by administrator.`);
    await loadAdminData();
    onRefreshSummary();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2E7E3] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#113C2A]">Campus Mobility Admin Console</h1>
          <p className="mt-1 text-sm text-[#54645B]">
            Manage student and faculty accounts, oversee active carpools, and export campus-wide sustainability reports.
          </p>
        </div>
        <a
          href="/api/analytics/reports/csv"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#113C2A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B7A4B] whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export Campus CSV</span>
        </a>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="h-56 animate-pulse rounded-xl bg-white border border-[#E2E7E3]" />
      ) : (
        <>
          <section className="rounded-xl border border-[#E2E7E3] bg-white p-6">
            <h2 className="font-display text-lg font-semibold text-[#113C2A]">Registered Campus Accounts ({users.length})</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E7E3] text-xs text-[#54645B]">
                    <th className="py-2.5 pr-4">Name</th>
                    <th className="py-2.5 pr-4">Email</th>
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 pr-4">Department</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2EF]">
                  {users.map((u) => (
                    <tr key={u.userId}>
                      <td className="py-3 pr-4 font-medium text-[#113C2A]">{u.name}</td>
                      <td className="py-3 pr-4 text-xs text-[#54645B]">{u.email}</td>
                      <td className="py-3 pr-4 text-xs text-[#54645B]">{u.role}</td>
                      <td className="py-3 pr-4 text-xs text-[#54645B]">{u.department}</td>
                      <td className="py-3 pr-4">
                        <span className={`text-xs font-semibold ${u.active ? 'text-[#1B7A4B]' : 'text-red-700'}`}>
                          {u.active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {u.role !== 'ADMIN' && (
                          <button
                            onClick={() => toggleUser(u)}
                            className="rounded-lg border border-[#E2E7E3] px-3 py-1 text-xs font-semibold text-[#113C2A] hover:bg-[#F6F7F5]"
                          >
                            {u.active ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border border-[#E2E7E3] bg-white p-6">
            <h2 className="font-display text-lg font-semibold text-[#113C2A]">All Scheduled &amp; Historical Rides ({rides.length})</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E7E3] text-xs text-[#54645B]">
                    <th className="py-2.5 pr-4">Route</th>
                    <th className="py-2.5 pr-4">Driver</th>
                    <th className="py-2.5 pr-4">Schedule</th>
                    <th className="py-2.5 pr-4 text-right">Seats</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2EF]">
                  {rides.map((r) => (
                    <tr key={r.rideId}>
                      <td className="py-3 pr-4 font-medium text-[#113C2A]">
                        {r.startLocation} → {r.destination}
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#54645B]">{r.driverName}</td>
                      <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                        {r.rideDate} {r.departureTime}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums">
                        {r.availableSeats}/{r.totalCapacity}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusIndicator status={r.status} />
                      </td>
                      <td className="py-3 text-right">
                        {r.status === 'ACTIVE' && (
                          <button
                            onClick={() => cancelRide(r.rideId)}
                            className="text-xs font-semibold text-red-700 hover:underline"
                          >
                            Cancel Ride
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
