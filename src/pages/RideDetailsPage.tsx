import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatVehicleLabel, VEHICLE_MILEAGE_LABELS } from '../lib/campusLocations';
import { PageRoute, RideItem, UserProfile } from '../types';
import LeafletRouteMap from '../components/LeafletRouteMap';
import StatusIndicator from '../components/StatusIndicator';

interface RideDetailsPageProps {
  rideId: number | null;
  user: UserProfile;
  onNavigate: (page: PageRoute) => void;
}

export default function RideDetailsPage({ rideId, user, onNavigate }: RideDetailsPageProps) {
  const [ride, setRide] = useState<RideItem | null>(null);
  const [seatsRequested, setSeatsRequested] = useState('1');
  const [pickupNote, setPickupNote] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!rideId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest<RideItem>(`/rides/${rideId}`)
      .then((data) => setRide(data))
      .catch((err) => setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Ride not found.' }))
      .finally(() => setLoading(false));
  }, [rideId]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ride) return;
    setFeedback(null);
    try {
      await apiRequest('/bookings/request', {
        method: 'POST',
        body: JSON.stringify({
          rideId: ride.rideId,
          seatsRequested: Number(seatsRequested),
          pickupNote,
        }),
      });
      setFeedback({ type: 'ok', text: 'Seat request submitted. View status in Bookings.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Request failed.' });
    }
  };

  if (loading) {
    return <div className="h-72 animate-pulse rounded-xl bg-white border border-[#E2E7E3]" />;
  }

  if (!ride) {
    return (
      <div className="rounded-xl border border-[#E2E7E3] bg-white p-8 text-center">
        <p className="text-sm text-[#54645B]">Select a ride from Find a Ride to inspect its route details.</p>
        <button
          onClick={() => onNavigate('find-ride')}
          className="mt-4 rounded-lg bg-[#113C2A] px-4 py-2 text-xs font-semibold text-white"
        >
          Go to Find a Ride
        </button>
      </div>
    );
  }

  const mileage = VEHICLE_MILEAGE_LABELS[ride.vehicleType]?.mileage || 18.5;
  const estFuel = Math.round((ride.distanceKm / mileage) * 1000) / 1000;
  const isDriver = ride.driverId === user.userId;

  return (
    <div className="space-y-6">
      <button
        onClick={() => onNavigate('find-ride')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#54645B] hover:text-[#113C2A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Find a Ride</span>
      </button>

      <div className="flex flex-col justify-between gap-4 border-b border-[#E2E7E3] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-2xl font-bold text-[#113C2A]">
              {ride.startLocation} → {ride.destination}
            </h1>
            <StatusIndicator status={ride.status} />
          </div>
          <p className="mt-1 text-sm text-[#54645B]">
            Driver: {ride.driverName} · {ride.driverRole === 'FACULTY' ? 'Faculty' : 'Student'} ({ride.driverDepartment})
          </p>
        </div>
        <div className="font-mono text-sm font-semibold text-[#113C2A] tabular-nums">
          {ride.rideDate} at {ride.departureTime} · ~{ride.estimatedDurationMinutes} min
        </div>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <LeafletRouteMap selectedRide={ride} heightClass="h-80" />

          <div className="grid grid-cols-2 gap-4 rounded-xl border border-[#E2E7E3] bg-white p-6 sm:grid-cols-4">
            <div>
              <div className="text-xs text-[#54645B]">Vehicle</div>
              <div className="mt-1 text-sm font-semibold text-[#113C2A]">{formatVehicleLabel(ride.vehicleType)}</div>
              <div className="text-xs text-[#54645B] font-mono">{ride.vehicleRegNumber}</div>
            </div>
            <div>
              <div className="text-xs text-[#54645B]">
                {ride.distanceSource === 'OSRM_ROUTED' ? 'Routed Distance' : 'Est. Distance (Fallback)'}
              </div>
              <div className="mt-1 font-mono text-base font-semibold text-[#113C2A] tabular-nums">
                {ride.distanceKm} km
              </div>
            </div>
            <div>
              <div className="text-xs text-[#54645B]">Est. Trip Fuel</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#113C2A] tabular-nums">{estFuel} L</div>
            </div>
            <div>
              <div className="text-xs text-[#54645B]">Fare / Seat</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#1B7A4B] tabular-nums">
                ₹{ride.costPerPassenger}
              </div>
            </div>
          </div>

          {ride.instructions && (
            <div className="rounded-xl border border-[#E2E7E3] bg-white p-5">
              <div className="text-xs font-semibold text-[#54645B]">Driver Notes</div>
              <p className="mt-1 text-sm text-[#1B241F]">{ride.instructions}</p>
            </div>
          )}
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
            <h2 className="font-display text-base font-semibold text-[#113C2A]">
              Seat Availability ({ride.availableSeats} of {ride.totalCapacity} remaining)
            </h2>

            {isDriver ? (
              <div className="mt-4">
                <p className="text-sm text-[#54645B]">You are the driver of this ride.</p>
                <button
                  onClick={() => onNavigate('offer-ride')}
                  className="mt-3 rounded-lg bg-[#113C2A] px-4 py-2 text-xs font-semibold text-white"
                >
                  Manage Requests in Offer a Ride
                </button>
              </div>
            ) : ride.status !== 'ACTIVE' || ride.availableSeats < 1 ? (
              <p className="mt-3 text-sm text-[#54645B]">This ride is not currently accepting new passenger bookings.</p>
            ) : (
              <form onSubmit={handleBook} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#54645B]">Seats Needed</label>
                  <input
                    type="number"
                    min={1}
                    max={Math.min(4, ride.availableSeats)}
                    value={seatsRequested}
                    onChange={(e) => setSeatsRequested(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#54645B]">Pickup Landmark Note</label>
                  <input
                    value={pickupNote}
                    onChange={(e) => setPickupNote(e.target.value)}
                    placeholder="e.g. Opposite metro entrance gate 2"
                    className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#113C2A] py-2.5 text-sm font-semibold text-white hover:bg-[#1B7A4B]"
                >
                  Submit Seat Request (₹{Number(seatsRequested || 1) * ride.costPerPassenger})
                </button>
              </form>
            )}
          </div>

          <div className="rounded-xl border border-[#E2E7E3] bg-white p-6">
            <h2 className="font-display text-base font-semibold text-[#113C2A]">Confirmed Co-Passengers</h2>
            {!ride.approvedPassengers || ride.approvedPassengers.length === 0 ? (
              <p className="mt-2 text-xs text-[#54645B]">No approved co-passengers yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-[#EEF2EF]">
                {ride.approvedPassengers.map((p) => (
                  <div key={p.booking_id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <div className="font-medium text-[#1B241F]">{p.passenger_name}</div>
                      <div className="text-xs text-[#54645B]">{p.passenger_department}</div>
                    </div>
                    <div className="font-mono text-xs text-[#113C2A] tabular-nums">{p.seats_allocated} seat(s)</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
