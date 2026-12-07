import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { BookingItem, RideItem, RideRequestItem } from '../types';
import StatusIndicator from '../components/StatusIndicator';

interface BookingsPageProps {
  onOpenRideDetails: (rideId: number) => void;
  onRefreshSummary: () => void;
}

export default function BookingsPage({ onOpenRideDetails, onRefreshSummary }: BookingsPageProps) {
  const [requests, setRequests] = useState<RideRequestItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [incomingByRide, setIncomingByRide] = useState<Array<{ ride: RideItem; requests: RideRequestItem[] }>>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [myData, published] = await Promise.all([
        apiRequest<{ requests: RideRequestItem[]; bookings: BookingItem[] }>('/bookings/my'),
        apiRequest<RideItem[]>('/rides/my-published'),
      ]);
      setRequests(myData.requests || []);
      setBookings(myData.bookings || []);

      const driverBundles: Array<{ ride: RideItem; requests: RideRequestItem[] }> = [];
      for (const ride of published.filter((r) => r.status === 'ACTIVE')) {
        const reqs = await apiRequest<RideRequestItem[]>(`/bookings/ride/${ride.rideId}/requests`);
        if (reqs.length > 0) driverBundles.push({ ride, requests: reqs });
      }
      setIncomingByRide(driverBundles);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCancelBooking = async (bookingId: number) => {
    setFeedback(null);
    try {
      await apiRequest(`/bookings/${bookingId}/cancel`, { method: 'POST' });
      setFeedback({ type: 'ok', text: 'Booking cancelled and seat returned to ride availability.' });
      await loadAll();
      onRefreshSummary();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to cancel booking.' });
    }
  };

  const handleDriverAction = async (requestId: number, action: 'approve' | 'reject') => {
    setFeedback(null);
    try {
      await apiRequest(`/bookings/requests/${requestId}/${action}`, { method: 'POST' });
      setFeedback({
        type: 'ok',
        text: action === 'approve' ? 'Seat allocated atomically.' : 'Request rejected.',
      });
      await loadAll();
      onRefreshSummary();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Action failed.' });
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E2E7E3] pb-5">
        <h1 className="font-display text-2xl font-bold text-[#113C2A]">Booking Management</h1>
        <p className="mt-1 text-sm text-[#54645B]">
          Track your passenger seat allocations and resolve incoming ride requests using concurrency-safe seat locks.
        </p>
      </div>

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

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-white border border-[#E2E7E3]" />
      ) : (
        <>
          {/* Incoming Driver Requests */}
          {incomingByRide.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#113C2A]">
                Incoming Requests for Your Published Rides
              </h2>
              {incomingByRide.map(({ ride, requests: reqList }) => (
                <div key={ride.rideId} className="rounded-xl border border-[#E2E7E3] bg-white p-6">
                  <div className="mb-3 flex items-center justify-between border-b border-[#EEF2EF] pb-3">
                    <div className="font-semibold text-[#113C2A]">
                      {ride.startLocation} → {ride.destination} ({ride.rideDate} · {ride.departureTime})
                    </div>
                    <div className="font-mono text-xs text-[#1B7A4B] tabular-nums">
                      {ride.availableSeats} seats remaining
                    </div>
                  </div>
                  <div className="divide-y divide-[#EEF2EF]">
                    {reqList.map((r) => (
                      <div key={r.request_id} className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
                        <div>
                          <div className="text-sm font-medium text-[#1B241F]">
                            {r.passenger_name} · {r.passenger_department} · {r.seats_requested} seat(s)
                          </div>
                          <div className="text-xs text-[#54645B]">
                            Priority weight: <span className="font-mono">{r.priority_score}</span>
                            {r.pickup_note ? ` · ${r.pickup_note}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusIndicator status={r.status} />
                          {r.status === 'PENDING' && (
                            <>
                              <button
                                onClick={() => handleDriverAction(r.request_id, 'approve')}
                                className="rounded-lg bg-[#113C2A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1B7A4B]"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleDriverAction(r.request_id, 'reject')}
                                className="rounded-lg border border-[#E2E7E3] px-3 py-1.5 text-xs font-semibold text-[#54645B]"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* Confirmed Bookings */}
          <section className="rounded-xl border border-[#E2E7E3] bg-white p-6">
            <h2 className="font-display text-lg font-semibold text-[#113C2A]">Confirmed Seat Allocations</h2>
            {bookings.length === 0 ? (
              <p className="mt-3 text-sm text-[#54645B]">No confirmed passenger seat bookings yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E7E3] text-xs text-[#54645B]">
                      <th className="py-2.5 pr-4">Route</th>
                      <th className="py-2.5 pr-4">Driver</th>
                      <th className="py-2.5 pr-4">Schedule</th>
                      <th className="py-2.5 pr-4 text-right">Seats</th>
                      <th className="py-2.5 pr-4 text-right">Fare</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF]">
                    {bookings.map((b) => (
                      <tr key={b.booking_id}>
                        <td className="py-3 pr-4">
                          <button
                            onClick={() => onOpenRideDetails(b.ride_id)}
                            className="font-medium text-[#113C2A] hover:underline"
                          >
                            {b.start_location} → {b.destination}
                          </button>
                        </td>
                        <td className="py-3 pr-4 text-[#54645B]">{b.driver_name}</td>
                        <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                          {b.ride_date} {b.departure_time}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums">{b.seats_allocated}</td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums">₹{b.total_fare}</td>
                        <td className="py-3 pr-4">
                          <StatusIndicator status={b.status} />
                        </td>
                        <td className="py-3 text-right">
                          {b.status === 'APPROVED' && (
                            <button
                              onClick={() => handleCancelBooking(b.booking_id)}
                              className="text-xs font-semibold text-red-700 hover:underline"
                            >
                              Cancel Seat
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* All Passenger Requests */}
          <section className="rounded-xl border border-[#E2E7E3] bg-white p-6">
            <h2 className="font-display text-lg font-semibold text-[#113C2A]">All Seat Requests</h2>
            {requests.length === 0 ? (
              <p className="mt-3 text-sm text-[#54645B]">You have not submitted any ride requests yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E7E3] text-xs text-[#54645B]">
                      <th className="py-2.5 pr-4">Route</th>
                      <th className="py-2.5 pr-4">Driver</th>
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 pr-4 text-right">Seats</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF]">
                    {requests.map((r) => (
                      <tr key={r.request_id}>
                        <td className="py-3 pr-4">
                          <button
                            onClick={() => onOpenRideDetails(r.ride_id)}
                            className="font-medium text-[#113C2A] hover:underline"
                          >
                            {r.start_location} → {r.destination}
                          </button>
                        </td>
                        <td className="py-3 pr-4 text-[#54645B]">{r.driver_name}</td>
                        <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                          {r.ride_date} {r.departure_time}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.seats_requested}</td>
                        <td className="py-3">
                          <StatusIndicator status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
