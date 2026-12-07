import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../lib/api';
import { RideHistoryItem, RideItem, RideRequestItem } from '../types';
import StatusIndicator from '../components/StatusIndicator';

interface HistoryPageProps {
  onOpenRideDetails: (rideId: number) => void;
}

export default function HistoryPage({ onOpenRideDetails }: HistoryPageProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [published, setPublished] = useState<RideItem[]>([]);
  const [requests, setRequests] = useState<RideRequestItem[]>([]);
  const [historyRows, setHistoryRows] = useState<RideHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<RideItem[]>('/rides/my-published'),
      apiRequest<{ requests: RideRequestItem[]; history: RideHistoryItem[] }>('/bookings/my'),
    ])
      .then(([pub, bk]) => {
        setPublished(pub);
        setRequests(bk.requests || []);
        setHistoryRows(bk.history || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const combinedRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        rideId: number;
        route: string;
        date: string;
        time: string;
        role: string;
        status: string;
        distanceKm: number;
        fuelConsumed: number | null;
        co2Saved: number | null;
      }
    >();

    for (const h of historyRows) {
      map.set(`h-${h.history_id}`, {
        key: `h-${h.history_id}`,
        rideId: h.ride_id,
        route: `${h.start_location} → ${h.destination}`,
        date: h.ride_date,
        time: h.departure_time,
        role: h.participation_role,
        status: h.ride_status,
        distanceKm: h.distance_km,
        fuelConsumed: h.fuel_consumed_litres,
        co2Saved: h.estimated_co2_saved_kg,
      });
    }

    for (const r of published) {
      if (r.status === 'COMPLETED') continue;
      map.set(`pub-${r.rideId}`, {
        key: `pub-${r.rideId}`,
        rideId: r.rideId,
        route: `${r.startLocation} → ${r.destination}`,
        date: r.rideDate,
        time: r.departureTime,
        role: 'DRIVER',
        status: r.status,
        distanceKm: r.distanceKm,
        fuelConsumed: null,
        co2Saved: null,
      });
    }

    for (const req of requests) {
      if (req.status === 'COMPLETED') continue;
      map.set(`req-${req.request_id}`, {
        key: `req-${req.request_id}`,
        rideId: req.ride_id,
        route: `${req.start_location} → ${req.destination}`,
        date: req.ride_date || '',
        time: req.departure_time || '',
        role: 'PASSENGER',
        status: req.ride_status === 'CANCELLED' ? 'CANCELLED' : req.status === 'CANCELLED' ? 'CANCELLED' : 'ACTIVE',
        distanceKm: req.distance_km || 0,
        fuelConsumed: null,
        co2Saved: null,
      });
    }

    return Array.from(map.values()).filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (dateFilter && item.date !== dateFilter) return false;
      return true;
    });
  }, [historyRows, published, requests, statusFilter, dateFilter]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E7E3] pb-5">
        <h1 className="font-display text-2xl font-bold text-[#113C2A]">Ride History</h1>
        <p className="mt-1 text-sm text-[#54645B]">
          Review upcoming, completed, and cancelled rides along with measured distance and estimated carbon savings.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E7E3] bg-white p-4">
        <div className="flex items-center gap-1 rounded-lg bg-[#F2F5F3] p-1">
          {(['ALL', 'ACTIVE', 'COMPLETED', 'CANCELLED'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === st ? 'bg-white text-[#113C2A] shadow-sm' : 'text-[#54645B] hover:text-[#113C2A]'
              }`}
            >
              {st === 'ALL' ? 'All Rides' : st === 'ACTIVE' ? 'Upcoming' : st === 'COMPLETED' ? 'Completed' : 'Cancelled'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-[#54645B]">Filter Date:</label>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-lg border border-[#E2E7E3] px-3 py-1.5 text-xs"
          />
          {dateFilter && (
            <button onClick={() => setDateFilter('')} className="text-xs font-semibold text-[#1B7A4B]">
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
        {loading ? (
          <div className="h-44 animate-pulse rounded-lg bg-[#F2F5F3]" />
        ) : combinedRows.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#54645B]">No ride history entries match the selected filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E7E3] text-xs text-[#54645B]">
                  <th className="py-2.5 pr-4">Route</th>
                  <th className="py-2.5 pr-4">Date &amp; Time</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5 pr-4 text-right">Distance</th>
                  <th className="py-2.5 pr-4 text-right">Fuel Used</th>
                  <th className="py-2.5 pr-4 text-right">Est. CO2 Saved</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EF]">
                {combinedRows.map((row) => (
                  <tr key={row.key}>
                    <td className="py-3 pr-4">
                      <button
                        onClick={() => onOpenRideDetails(row.rideId)}
                        className="font-medium text-[#113C2A] hover:underline text-left"
                      >
                        {row.route}
                      </button>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                      {row.date} · {row.time}
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#54645B]">{row.role}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">{row.distanceKm} km</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">
                      {row.fuelConsumed !== null ? `${row.fuelConsumed} L` : '—'}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-[#1B7A4B] tabular-nums">
                      {row.co2Saved !== null ? `${row.co2Saved} kg` : '—'}
                    </td>
                    <td className="py-3">
                      <StatusIndicator status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
