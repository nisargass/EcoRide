import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { AnalyticsSummary, PageRoute, RideHistoryItem, RideItem, RideRequestItem, UserProfile } from '../types';
import { MonthlyCarbonChart } from '../components/AnalyticsCharts';
import StatusIndicator from '../components/StatusIndicator';

interface DashboardPageProps {
  user: UserProfile;
  summary: AnalyticsSummary | null;
  onRefreshSummary: () => void;
  onNavigate: (page: PageRoute) => void;
  onOpenRideDetails: (rideId: number) => void;
}

export default function DashboardPage({
  user,
  summary,
  onRefreshSummary,
  onNavigate,
  onOpenRideDetails,
}: DashboardPageProps) {
  const [myPublished, setMyPublished] = useState<RideItem[]>([]);
  const [myRequests, setMyRequests] = useState<RideRequestItem[]>([]);
  const [myHistory, setMyHistory] = useState<RideHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<RideItem[]>('/rides/my-published'),
      apiRequest<{ requests: RideRequestItem[]; history: RideHistoryItem[] }>('/bookings/my'),
    ])
      .then(([published, bookingData]) => {
        if (!active) return;
        setMyPublished(published);
        setMyRequests(bookingData.requests || []);
        setMyHistory(bookingData.history || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isFaculty = user.role === 'FACULTY';

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2E7E3] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#54645B]">{user.roleSummary}</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#113C2A] sm:text-3xl">
            {isFaculty ? `Faculty Commute Overview · ${user.name}` : `Welcome back, ${user.name}`}
          </h1>
          <p className="mt-1 text-sm text-[#54645B]">
            Monthly booking allowance: <span className="font-mono font-semibold tabular-nums">{user.maxMonthlyAllowance}</span> rides · Allocation priority weight:{' '}
            <span className="font-mono font-semibold tabular-nums">{user.priorityScore}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('find-ride')}
            className="rounded-lg border border-[#E2E7E3] bg-white px-4 py-2 text-sm font-semibold text-[#113C2A] hover:bg-[#F6F7F5] whitespace-nowrap"
          >
            Find a Ride
          </button>
          <button
            onClick={() => onNavigate('offer-ride')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#113C2A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1B7A4B] whitespace-nowrap"
          >
            <span>Offer a Ride</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 8 Core Campus Metrics */}
      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#E2E7E3] bg-white p-5">
            <div className="text-xs font-medium text-[#54645B]">Total Registered Users</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#113C2A] tabular-nums">{summary.totalUsers}</div>
          </div>
          <div className="rounded-xl border border-[#E2E7E3] bg-white p-5">
            <div className="text-xs font-medium text-[#54645B]">Total Active Rides</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#113C2A] tabular-nums">{summary.activeRides}</div>
          </div>
          <div className="rounded-xl border border-[#E2E7E3] bg-white p-5">
            <div className="text-xs font-medium text-[#54645B]">Available Seats Now</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#1B7A4B] tabular-nums">{summary.availableSeats}</div>
          </div>
          <div className="rounded-xl border border-[#E2E7E3] bg-white p-5">
            <div className="text-xs font-medium text-[#54645B]">Total Completed Rides</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#113C2A] tabular-nums">{summary.completedRides}</div>
          </div>
          <div className="rounded-xl border border-[#E2E7E3] bg-white p-5">
            <div className="text-xs font-medium text-[#54645B]">Measured Shared Distance</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#113C2A] tabular-nums">{summary.totalDistanceKm} km</div>
          </div>
          <div className="rounded-xl border border-[#E2E7E3] bg-white p-5">
            <div className="text-xs font-medium text-[#54645B]">Estimated Fuel Saved</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#1B7A4B] tabular-nums">{summary.estimatedFuelSavedLitres} L</div>
          </div>
          <div className="rounded-xl border border-[#E2E7E3] bg-white p-5">
            <div className="text-xs font-medium text-[#54645B]">Estimated CO2 Avoided</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#1B7A4B] tabular-nums">{summary.estimatedCo2AvoidedKg} kg</div>
          </div>
          <div className="rounded-xl border border-[#E2E7E3] bg-white p-5">
            <div className="text-xs font-medium text-[#54645B]">Your Recent Activity</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#113C2A] tabular-nums">
              {myPublished.length + myRequests.length}
            </div>
            <div className="mt-0.5 text-xs text-[#54645B]">
              {myPublished.length} offered · {myRequests.length} requests
            </div>
          </div>
        </div>
      )}

      {/* Chart + Recent Activity Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-[#113C2A]">
                Monthly Estimated CO2 Emission Reduction
              </h2>
              <p className="text-xs text-[#54645B]">Modeled comparison against single-occupancy campus trips</p>
            </div>
            <button
              onClick={() => {
                onRefreshSummary();
                onNavigate('analytics');
              }}
              className="text-xs font-semibold text-[#1B7A4B] hover:underline"
            >
              Full Analytics
            </button>
          </div>
          {summary ? (
            <MonthlyCarbonChart summary={summary} />
          ) : (
            <div className="h-64 animate-pulse rounded-lg bg-[#F2F5F3]" />
          )}
        </div>

        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#113C2A]">Recent Ride Activity</h2>
            <button onClick={() => onNavigate('history')} className="text-xs font-semibold text-[#1B7A4B] hover:underline">
              View All
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-12 animate-pulse rounded-lg bg-[#F2F5F3]" />
              <div className="h-12 animate-pulse rounded-lg bg-[#F2F5F3]" />
            </div>
          ) : myHistory.length === 0 && myRequests.length === 0 && myPublished.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#DCE2DD] p-6 text-center">
              <p className="text-sm text-[#54645B]">No ride activity recorded yet.</p>
              <button
                onClick={() => onNavigate('find-ride')}
                className="mt-3 rounded-lg bg-[#113C2A] px-4 py-2 text-xs font-semibold text-white"
              >
                Browse Active Rides
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF2EF]">
              {myPublished.slice(0, 3).map((ride) => (
                <div key={`pub-${ride.rideId}`} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <button
                      onClick={() => onOpenRideDetails(ride.rideId)}
                      className="block truncate text-left text-sm font-semibold text-[#1B241F] hover:text-[#1B7A4B]"
                    >
                      {ride.startLocation} → {ride.destination}
                    </button>
                    <div className="text-xs text-[#54645B]">
                      Offering · {ride.rideDate} · {ride.availableSeats}/{ride.totalCapacity} seats left
                    </div>
                  </div>
                  <StatusIndicator status={ride.status} />
                </div>
              ))}
              {myRequests.slice(0, 3).map((req) => (
                <div key={`req-${req.request_id}`} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <button
                      onClick={() => onOpenRideDetails(req.ride_id)}
                      className="block truncate text-left text-sm font-semibold text-[#1B241F] hover:text-[#1B7A4B]"
                    >
                      {req.start_location} → {req.destination}
                    </button>
                    <div className="text-xs text-[#54645B]">
                      Passenger Request · {req.ride_date} · {req.seats_requested} seat(s)
                    </div>
                  </div>
                  <StatusIndicator status={req.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {isFaculty && (
        <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-base font-semibold text-[#113C2A]">
                Faculty Office Corridor &amp; Sustainability Stewardship
              </h2>
              <p className="mt-1 text-sm text-[#54645B]">
                Office Block: {user.officeBlock || 'Academic Block'} · As a faculty member, you can adjust campus baseline fuel assumptions and export department reports in Analytics.
              </p>
            </div>
            <button
              onClick={() => onNavigate('analytics')}
              className="rounded-lg border border-[#E2E7E3] px-4 py-2 text-sm font-semibold text-[#113C2A] hover:bg-[#F6F7F5] whitespace-nowrap"
            >
              Configure Assumptions
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
