import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatVehicleLabel } from '../lib/campusLocations';
import { RideItem, UserProfile } from '../types';
import LeafletRouteMap from '../components/LeafletRouteMap';

interface FindRidePageProps {
  user: UserProfile;
  onOpenRideDetails: (rideId: number) => void;
}

export default function FindRidePage({ user, onOpenRideDetails }: FindRidePageProps) {
  const [startLocation, setStartLocation] = useState('');
  const [destination, setDestination] = useState('');
  const [rideDate, setRideDate] = useState('');
  const [earliestTime, setEarliestTime] = useState('');
  const [minSeats, setMinSeats] = useState('1');
  const [vehicleType, setVehicleType] = useState('ALL');
  const [rides, setRides] = useState<RideItem[]>([]);
  const [selectedRide, setSelectedRide] = useState<RideItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [requestingId, setRequestingId] = useState<number | null>(null);

  const fetchRides = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (startLocation.trim()) qs.set('startLocation', startLocation.trim());
      if (destination.trim()) qs.set('destination', destination.trim());
      if (rideDate) qs.set('rideDate', rideDate);
      if (earliestTime) qs.set('earliestTime', earliestTime);
      if (minSeats) qs.set('minSeats', minSeats);
      if (vehicleType !== 'ALL') qs.set('vehicleType', vehicleType);

      const list = await apiRequest<RideItem[]>(`/rides?${qs.toString()}`);
      setRides(list);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load rides.' });
    } finally {
      setLoading(false);
    }
  }, [startLocation, destination, rideDate, earliestTime, minSeats, vehicleType]);

  useEffect(() => {
    fetchRides();
  }, [fetchRides]);

  const handleRequestJoin = async (ride: RideItem) => {
    setFeedback(null);
    setRequestingId(ride.rideId);
    try {
      await apiRequest('/bookings/request', {
        method: 'POST',
        body: JSON.stringify({
          rideId: ride.rideId,
          seatsRequested: 1,
          pickupNote: `${user.residentialZone || user.officeBlock || 'Main corridor'} pickup`,
        }),
      });
      setFeedback({
        type: 'ok',
        text: `Seat request submitted for ${ride.startLocation} → ${ride.destination}. Track approval status in Bookings.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Could not request seat.' });
    } finally {
      setRequestingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E7E3] pb-5">
        <h1 className="font-display text-2xl font-bold text-[#113C2A]">Find a Ride</h1>
        <p className="mt-1 text-sm text-[#54645B]">
          Filter verified campus commutes by corridor, schedule, vehicle class, and open seats.
        </p>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchRides();
        }}
        className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E7E3] bg-white p-5 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div>
          <label className="block text-xs font-semibold text-[#54645B]">Starting Location</label>
          <input
            value={startLocation}
            onChange={(e) => setStartLocation(e.target.value)}
            placeholder="e.g. Indiranagar"
            className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#54645B]">Destination</label>
          <input
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="e.g. Main Campus"
            className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#54645B]">Travel Date</label>
          <input
            type="date"
            value={rideDate}
            onChange={(e) => setRideDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#54645B]">Earliest Departure</label>
          <input
            type="time"
            value={earliestTime}
            onChange={(e) => setEarliestTime(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#54645B]">Vehicle Type</label>
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">All Vehicles</option>
            <option value="EV">Electric Vehicle</option>
            <option value="HATCHBACK">Hatchback</option>
            <option value="SEDAN">Sedan</option>
            <option value="SUV">SUV</option>
            <option value="TWO_WHEELER">Two-Wheeler</option>
          </select>
        </div>
        <div className="flex items-end gap-2">
          <div className="w-20">
            <label className="block text-xs font-semibold text-[#54645B]">Seats</label>
            <input
              type="number"
              min={1}
              max={6}
              value={minSeats}
              onChange={(e) => setMinSeats(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#113C2A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1B7A4B]"
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
          </button>
        </div>
      </form>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
          role="status"
        >
          {feedback.text}
        </div>
      )}

      {/* Interactive OpenStreetMap View */}
      <LeafletRouteMap
        rides={rides}
        selectedRide={selectedRide}
        onSelectRide={(r) => setSelectedRide(r)}
        heightClass="h-72"
      />

      {/* Ride Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="h-44 animate-pulse rounded-xl bg-white border border-[#E2E7E3]" />
          <div className="h-44 animate-pulse rounded-xl bg-white border border-[#E2E7E3]" />
        </div>
      ) : rides.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#DCE2DD] bg-white p-10 text-center">
          <p className="text-sm font-medium text-[#1B241F]">No active rides match those filters.</p>
          <p className="mt-1 text-xs text-[#54645B]">Clear filters or check back as drivers publish morning routes.</p>
          <button
            onClick={() => {
              setStartLocation('');
              setDestination('');
              setRideDate('');
              setEarliestTime('');
              setVehicleType('ALL');
              setMinSeats('1');
            }}
            className="mt-4 rounded-lg border border-[#E2E7E3] px-4 py-2 text-xs font-semibold text-[#113C2A]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {rides.map((ride) => {
            const isOwnRide = ride.driverId === user.userId;
            return (
              <div
                key={ride.rideId}
                className="flex flex-col justify-between rounded-xl border border-[#E2E7E3] bg-white p-6 transition-colors hover:border-[#1B7A4B]"
              >
                <div>
                  <div className="text-xs text-[#54645B]">
                    <span>{ride.driverName}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{ride.driverRole === 'FACULTY' ? 'Faculty' : 'Student'}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{formatVehicleLabel(ride.vehicleType)}</span>
                  </div>

                  <h3 className="mt-2 font-display text-lg font-bold text-[#113C2A]">
                    {ride.startLocation} → {ride.destination}
                  </h3>

                  <div className="mt-3 grid grid-cols-2 gap-y-2 text-xs text-[#54645B] sm:grid-cols-4">
                    <div>
                      <div className="text-[11px] text-[#728078]">Schedule</div>
                      <div className="font-mono font-medium text-[#1B241F] tabular-nums">
                        {ride.rideDate} · {ride.departureTime}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#728078]">Open Seats</div>
                      <div className="font-mono font-semibold text-[#1B7A4B] tabular-nums">
                        {ride.availableSeats} / {ride.totalCapacity}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#728078]">Est. Cost</div>
                      <div className="font-mono font-semibold text-[#1B241F] tabular-nums">
                        ₹{ride.costPerPassenger}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#728078]">
                        {ride.distanceSource === 'OSRM_ROUTED' ? 'Routed Distance' : 'Est. Distance'}
                      </div>
                      <div className="font-mono font-medium text-[#1B241F] tabular-nums">
                        {ride.distanceKm} km
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#EEF2EF] pt-4">
                  <button
                    onClick={() => onOpenRideDetails(ride.rideId)}
                    className="text-xs font-semibold text-[#113C2A] hover:underline"
                  >
                    View Route &amp; Details
                  </button>
                  <button
                    disabled={isOwnRide || requestingId === ride.rideId || ride.availableSeats < 1}
                    onClick={() => handleRequestJoin(ride)}
                    className="rounded-lg bg-[#113C2A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1B7A4B] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isOwnRide
                      ? 'Your Published Ride'
                      : requestingId === ride.rideId
                      ? 'Requesting...'
                      : 'Request to Join'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
