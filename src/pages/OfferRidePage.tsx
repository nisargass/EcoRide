import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { CAMPUS_PRESETS, formatVehicleLabel, getDefaultFutureDate } from '../lib/campusLocations';
import { RideItem, RideRequestItem, VehicleType } from '../types';
import LeafletRouteMap from '../components/LeafletRouteMap';
import StatusIndicator from '../components/StatusIndicator';

interface OfferRidePageProps {
  onOpenRideDetails: (rideId: number) => void;
  onRefreshSummary: () => void;
}

export default function OfferRidePage({ onOpenRideDetails, onRefreshSummary }: OfferRidePageProps) {
  const [startLocation, setStartLocation] = useState('Indiranagar Metro Gate');
  const [destination, setDestination] = useState('Main Campus East Gate');
  const [startCoords, setStartCoords] = useState({ lat: 12.9784, lng: 77.6408 });
  const [destCoords, setDestCoords] = useState({ lat: 12.9237, lng: 77.4987 });
  const [pickMode, setPickMode] = useState<'start' | 'dest' | null>(null);

  const [rideDate, setRideDate] = useState(getDefaultFutureDate(1));
  const [departureTime, setDepartureTime] = useState('08:30');
  const [vehicleType, setVehicleType] = useState<VehicleType>('EV');
  const [vehicleRegNumber, setVehicleRegNumber] = useState('KA-05-EV-4821');
  const [totalCapacity, setTotalCapacity] = useState('4');
  const [availableSeats, setAvailableSeats] = useState('3');
  const [costPerPassenger, setCostPerPassenger] = useState('45');
  const [instructions, setInstructions] = useState('');

  const [routeEstimate, setRouteEstimate] = useState<{
    distanceKm: number;
    durationMinutes: number;
    distanceSource: 'OSRM_ROUTED' | 'ESTIMATED_FALLBACK';
    estimatedFuelLitres: number;
    estimatedFuelCost: number;
    geometry?: [number, number][];
  } | null>(null);

  const [myPublished, setMyPublished] = useState<RideItem[]>([]);
  const [requestsByRide, setRequestsByRide] = useState<Record<number, RideRequestItem[]>>({});
  const [editingRideId, setEditingRideId] = useState<number | null>(null);
  const [editCost, setEditCost] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editSeats, setEditSeats] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadPublished = useCallback(async () => {
    const list = await apiRequest<RideItem[]>('/rides/my-published');
    setMyPublished(list);
    const reqEntries: Record<number, RideRequestItem[]> = {};
    for (const r of list.filter((x) => x.status === 'ACTIVE')) {
      try {
        reqEntries[r.rideId] = await apiRequest<RideRequestItem[]>(`/bookings/ride/${r.rideId}/requests`);
      } catch {
        reqEntries[r.rideId] = [];
      }
    }
    setRequestsByRide(reqEntries);
  }, []);

  useEffect(() => {
    loadPublished();
  }, [loadPublished]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      startLat: String(startCoords.lat),
      startLng: String(startCoords.lng),
      destLat: String(destCoords.lat),
      destLng: String(destCoords.lng),
      vehicleType,
    });
    apiRequest<typeof routeEstimate>(`/analytics/estimate-route?${qs.toString()}`)
      .then((res) => {
        if (active) setRouteEstimate(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [startCoords, destCoords, vehicleType]);

  const handlePresetStart = (name: string) => {
    setStartLocation(name);
    const match = CAMPUS_PRESETS.find((p) => p.name === name);
    if (match) setStartCoords({ lat: match.lat, lng: match.lng });
  };

  const handlePresetDest = (name: string) => {
    setDestination(name);
    const match = CAMPUS_PRESETS.find((p) => p.name === name);
    if (match) setDestCoords({ lat: match.lat, lng: match.lng });
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      await apiRequest<RideItem>('/rides', {
        method: 'POST',
        body: JSON.stringify({
          startLocation,
          destination,
          startLat: startCoords.lat,
          startLng: startCoords.lng,
          destLat: destCoords.lat,
          destLng: destCoords.lng,
          rideDate,
          departureTime,
          vehicleType,
          vehicleRegNumber,
          totalCapacity: Number(totalCapacity),
          availableSeats: Number(availableSeats),
          costPerPassenger: Number(costPerPassenger),
          instructions,
        }),
      });
      setFeedback({ type: 'ok', text: 'Ride published and now visible in Find a Ride.' });
      await loadPublished();
      onRefreshSummary();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to publish ride.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (requestId: number, action: 'approve' | 'reject') => {
    setFeedback(null);
    try {
      await apiRequest(`/bookings/requests/${requestId}/${action}`, { method: 'POST' });
      setFeedback({
        type: 'ok',
        text: action === 'approve' ? 'Passenger request approved and seat allocated.' : 'Passenger request rejected.',
      });
      await loadPublished();
      onRefreshSummary();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Action failed.' });
    }
  };

  const handleCancelRide = async (rideId: number) => {
    setFeedback(null);
    try {
      await apiRequest(`/rides/${rideId}/cancel`, { method: 'POST' });
      setFeedback({ type: 'ok', text: 'Ride cancelled.' });
      await loadPublished();
      onRefreshSummary();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Cancel failed.' });
    }
  };

  const handleCompleteRide = async (rideId: number) => {
    setFeedback(null);
    try {
      await apiRequest(`/bookings/ride/${rideId}/complete`, { method: 'POST' });
      setFeedback({ type: 'ok', text: 'Ride marked completed and sustainability metrics recorded.' });
      await loadPublished();
      onRefreshSummary();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Completion failed.' });
    }
  };

  const saveEdit = async (rideId: number) => {
    setFeedback(null);
    try {
      await apiRequest(`/rides/${rideId}`, {
        method: 'PUT',
        body: JSON.stringify({
          departureTime: editTime,
          costPerPassenger: Number(editCost),
          availableSeats: Number(editSeats),
          instructions: editNotes,
        }),
      });
      setEditingRideId(null);
      setFeedback({ type: 'ok', text: 'Ride updated.' });
      await loadPublished();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E2E7E3] pb-5">
        <h1 className="font-display text-2xl font-bold text-[#113C2A]">Offer a Ride</h1>
        <p className="mt-1 text-sm text-[#54645B]">
          Publish your campus commute, preview route distance and fuel consumption, and manage passenger approvals.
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Publish Ride Form */}
        <form onSubmit={handlePublish} className="space-y-4 rounded-xl border border-[#E2E7E3] bg-white p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-semibold text-[#113C2A]">Publish Ride Details</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Starting Location</label>
              <input
                required
                value={startLocation}
                onChange={(e) => setStartLocation(e.target.value)}
                list="campus-points"
                onBlur={() => handlePresetStart(startLocation)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Campus Destination</label>
              <input
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                list="campus-points"
                onBlur={() => handlePresetDest(destination)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <datalist id="campus-points">
            {CAMPUS_PRESETS.map((p) => (
              <option key={p.name} value={p.name} />
            ))}
          </datalist>

          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => setPickMode(pickMode === 'start' ? null : 'start')}
              className={`rounded-lg border px-3 py-1.5 font-medium ${
                pickMode === 'start' ? 'border-[#113C2A] bg-[#113C2A] text-white' : 'border-[#E2E7E3] text-[#54645B]'
              }`}
            >
              {pickMode === 'start' ? 'Click Map for Start...' : 'Pick Start on Map'}
            </button>
            <button
              type="button"
              onClick={() => setPickMode(pickMode === 'dest' ? null : 'dest')}
              className={`rounded-lg border px-3 py-1.5 font-medium ${
                pickMode === 'dest' ? 'border-[#113C2A] bg-[#113C2A] text-white' : 'border-[#E2E7E3] text-[#54645B]'
              }`}
            >
              {pickMode === 'dest' ? 'Click Map for Destination...' : 'Pick Destination on Map'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Date of Travel</label>
              <input
                type="date"
                required
                value={rideDate}
                onChange={(e) => setRideDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Departure Time</label>
              <input
                type="time"
                required
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Vehicle Type</label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] bg-white px-3 py-2 text-sm"
              >
                <option value="EV">Electric Vehicle (42 km/L eq.)</option>
                <option value="HATCHBACK">Hatchback (18.5 km/L)</option>
                <option value="SEDAN">Sedan (15.8 km/L)</option>
                <option value="SUV">SUV (12.2 km/L)</option>
                <option value="TWO_WHEELER">Two-Wheeler (48 km/L)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Vehicle Registration No.</label>
              <input
                required
                value={vehicleRegNumber}
                onChange={(e) => setVehicleRegNumber(e.target.value)}
                placeholder="KA-05-EV-4821"
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Total Capacity</label>
              <input
                type="number"
                min={1}
                max={7}
                required
                value={totalCapacity}
                onChange={(e) => setTotalCapacity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Available Seats</label>
              <input
                type="number"
                min={1}
                max={Number(totalCapacity) || 7}
                required
                value={availableSeats}
                onChange={(e) => setAvailableSeats(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#54645B]">Cost / Seat (₹)</label>
              <input
                type="number"
                min={0}
                required
                value={costPerPassenger}
                onChange={(e) => setCostPerPassenger(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#54645B]">Pickup Notes (Optional)</label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Meeting landmark or timing buffer..."
              className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#113C2A] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1B7A4B] disabled:opacity-60"
          >
            {submitting ? 'Publishing Ride...' : 'Publish Ride'}
          </button>
        </form>

        {/* Live Map + Distance & Fuel Preview */}
        <div className="space-y-4 lg:col-span-6">
          <LeafletRouteMap
            pickMode={pickMode}
            customStart={{ lat: startCoords.lat, lng: startCoords.lng, label: startLocation }}
            customDest={{ lat: destCoords.lat, lng: destCoords.lng, label: destination }}
            routeGeometry={routeEstimate?.geometry}
            heightClass="h-80"
            onMapClick={(lat, lng) => {
              if (pickMode === 'start') {
                setStartCoords({ lat, lng });
                setPickMode(null);
              } else if (pickMode === 'dest') {
                setDestCoords({ lat, lng });
                setPickMode(null);
              }
            }}
          />

          {routeEstimate && (
            <div className="rounded-xl border border-[#E2E7E3] bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-[#113C2A]">Route &amp; Fuel Estimate</h3>
                <span className="text-xs font-medium text-[#54645B]">
                  {routeEstimate.distanceSource === 'OSRM_ROUTED'
                    ? 'OSRM Routed Distance'
                    : 'Estimated Fallback Distance (Haversine)'}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-4 border-t border-[#EEF2EF] pt-4">
                <div>
                  <div className="text-xs text-[#54645B]">Distance / Time</div>
                  <div className="mt-1 font-mono text-base font-semibold text-[#113C2A] tabular-nums">
                    {routeEstimate.distanceKm} km · {routeEstimate.durationMinutes} min
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#54645B]">Est. Fuel Consumed</div>
                  <div className="mt-1 font-mono text-base font-semibold text-[#113C2A] tabular-nums">
                    {routeEstimate.estimatedFuelLitres} L
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#54645B]">Est. Trip Fuel Cost</div>
                  <div className="mt-1 font-mono text-base font-semibold text-[#1B7A4B] tabular-nums">
                    ₹{routeEstimate.estimatedFuelCost}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Published Rides & Incoming Requests */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-[#113C2A]">Your Published Rides &amp; Seat Approvals</h2>
        {myPublished.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DCE2DD] bg-white p-8 text-center text-sm text-[#54645B]">
            You have not published any rides yet.
          </div>
        ) : (
          <div className="space-y-4">
            {myPublished.map((ride) => {
              const reqs = requestsByRide[ride.rideId] || [];
              const isEditing = editingRideId === ride.rideId;
              return (
                <div key={ride.rideId} className="rounded-xl border border-[#E2E7E3] bg-white p-6">
                  <div className="flex flex-col justify-between gap-4 border-b border-[#EEF2EF] pb-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => onOpenRideDetails(ride.rideId)}
                          className="font-display text-base font-bold text-[#113C2A] hover:underline"
                        >
                          {ride.startLocation} → {ride.destination}
                        </button>
                        <StatusIndicator status={ride.status} />
                      </div>
                      <div className="mt-1 text-xs text-[#54645B]">
                        {ride.rideDate} at {ride.departureTime} · {formatVehicleLabel(ride.vehicleType)} ({ride.vehicleRegNumber}) ·{' '}
                        <span className="font-mono font-semibold tabular-nums">
                          {ride.availableSeats}/{ride.totalCapacity} seats left
                        </span>{' '}
                        · ₹{ride.costPerPassenger}/seat
                      </div>
                    </div>

                    {ride.status === 'ACTIVE' && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => {
                            setEditingRideId(isEditing ? null : ride.rideId);
                            setEditTime(ride.departureTime);
                            setEditCost(String(ride.costPerPassenger));
                            setEditSeats(String(ride.availableSeats));
                            setEditNotes(ride.instructions || '');
                          }}
                          className="rounded-lg border border-[#E2E7E3] px-3 py-1.5 text-xs font-semibold text-[#113C2A]"
                        >
                          {isEditing ? 'Close Edit' : 'Edit'}
                        </button>
                        <button
                          onClick={() => handleCompleteRide(ride.rideId)}
                          className="rounded-lg bg-[#1B7A4B] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Complete Ride
                        </button>
                        <button
                          onClick={() => handleCancelRide(ride.rideId)}
                          className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>

                  {isEditing && (
                    <div className="mt-4 grid grid-cols-1 gap-3 border-b border-[#EEF2EF] pb-4 sm:grid-cols-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#54645B]">Departure Time</label>
                        <input
                          type="time"
                          value={editTime}
                          onChange={(e) => setEditTime(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#54645B]">Available Seats</label>
                        <input
                          type="number"
                          min={0}
                          max={ride.totalCapacity}
                          value={editSeats}
                          onChange={(e) => setEditSeats(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#54645B]">Cost / Seat (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={editCost}
                          onChange={(e) => setEditCost(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div className="flex items-end gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(ride.rideId)}
                          className="w-full rounded-lg bg-[#113C2A] py-2 text-xs font-semibold text-white"
                        >
                          Save Changes
                        </button>
                      </div>
                      <div className="sm:col-span-4">
                        <label className="block text-xs font-semibold text-[#54645B]">Instructions</label>
                        <input
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#E2E7E3] px-3 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  {ride.status === 'ACTIVE' && (
                    <div className="mt-4">
                      <div className="text-xs font-semibold text-[#54645B]">
                        Passenger Seat Requests ({reqs.length})
                      </div>
                      {reqs.length === 0 ? (
                        <p className="mt-2 text-xs text-[#728078]">No passenger requests for this ride yet.</p>
                      ) : (
                        <div className="mt-2 divide-y divide-[#EEF2EF]">
                          {reqs.map((req) => (
                            <div key={req.request_id} className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center">
                              <div>
                                <div className="text-sm font-medium text-[#1B241F]">
                                  {req.passenger_name} · {req.passenger_department} ({req.seats_requested} seat)
                                </div>
                                <div className="text-xs text-[#54645B]">
                                  Priority score: <span className="font-mono">{req.priority_score}</span>
                                  {req.pickup_note ? ` · Note: ${req.pickup_note}` : ''}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <StatusIndicator status={req.status} />
                                {req.status === 'PENDING' && (
                                  <>
                                    <button
                                      onClick={() => handleDecision(req.request_id, 'approve')}
                                      className="rounded-lg bg-[#113C2A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1B7A4B]"
                                    >
                                      Approve
                                    </button>
                                    <button
                                      onClick={() => handleDecision(req.request_id, 'reject')}
                                      className="rounded-lg border border-[#E2E7E3] px-3 py-1.5 text-xs font-semibold text-[#54645B] hover:bg-red-50 hover:text-red-700"
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
