package com.ecoride.service;

import com.ecoride.dao.BookingDao;
import com.ecoride.dao.RideDao;
import com.ecoride.dao.SustainabilityDao;
import com.ecoride.dao.UserDao;
import com.ecoride.exception.InsufficientSeatsException;
import com.ecoride.exception.InvalidRideException;
import com.ecoride.exception.UnauthorizedRideOperationException;
import com.ecoride.interfaces.SustainabilityCalculator;
import com.ecoride.model.Booking;
import com.ecoride.model.Ride;
import com.ecoride.model.RideRequest;
import com.ecoride.model.SustainabilityRecord;
import com.ecoride.model.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.PriorityQueue;
import java.util.Set;

/**
 * Coordinates seat requests, PriorityQueue request ordering, concurrency-safe allocation,
 * and ride completion sustainability recording.
 */
@Service
public class BookingService {

    private final BookingDao bookingDao;
    private final RideDao rideDao;
    private final UserDao userDao;
    private final SustainabilityDao sustainabilityDao;
    private final SustainabilityCalculator sustainabilityCalculator;
    private final SustainabilityServiceImpl sustainabilityServiceImpl;

    public BookingService(BookingDao bookingDao, RideDao rideDao, UserDao userDao,
                          SustainabilityDao sustainabilityDao,
                          SustainabilityCalculator sustainabilityCalculator,
                          SustainabilityServiceImpl sustainabilityServiceImpl) {
        this.bookingDao = bookingDao;
        this.rideDao = rideDao;
        this.userDao = userDao;
        this.sustainabilityDao = sustainabilityDao;
        this.sustainabilityCalculator = sustainabilityCalculator;
        this.sustainabilityServiceImpl = sustainabilityServiceImpl;
    }

    public RideRequest requestSeat(Long rideId, Long passengerId, int seatsRequested, String pickupNote) {
        if (seatsRequested < 1 || seatsRequested > 4) {
            throw new InvalidRideException("Seats requested must be between 1 and 4.");
        }
        Ride ride = rideDao.findById(rideId);
        if (!"ACTIVE".equals(ride.getStatus())) {
            throw new InvalidRideException("This ride is no longer active.");
        }
        if (ride.getDriverId().equals(passengerId)) {
            throw new InvalidRideException("You cannot book a seat on your own ride.");
        }
        LocalDateTime departure = LocalDateTime.of(ride.getRideDate(), ride.getDepartureTime());
        if (departure.isBefore(LocalDateTime.now())) {
            throw new InvalidRideException("Cannot request seats on a ride scheduled in the past.");
        }
        if (ride.getAvailableSeats() < seatsRequested) {
            throw new InsufficientSeatsException("Not enough seats available on this ride.");
        }

        User passenger = userDao.findById(passengerId);
        // Polymorphic priority score from Student/Faculty subclass
        int priorityScore = passenger.getPriorityScore();
        return bookingDao.createRequest(rideId, passengerId, seatsRequested, pickupNote, priorityScore);
    }

    /**
     * Uses PriorityQueue to sort pending requests by role priority score (descending) and request timestamp (ascending).
     */
    public List<RideRequest> getPrioritizedRequestsForRide(Long rideId, Long actorUserId, boolean isAdmin) {
        Ride ride = rideDao.findById(rideId);
        if (!isAdmin && !ride.getDriverId().equals(actorUserId)) {
            throw new UnauthorizedRideOperationException("Only the ride owner can view passenger requests.");
        }
        List<RideRequest> raw = bookingDao.findRequestsForRide(rideId);
        PriorityQueue<RideRequest> queue = new PriorityQueue<>(
                Comparator.comparingInt(RideRequest::getPriorityScore).reversed()
                        .thenComparing(RideRequest::getRequestedAt, Comparator.nullsLast(Comparator.naturalOrder()))
        );
        queue.addAll(raw);
        List<RideRequest> ordered = new ArrayList<>();
        while (!queue.isEmpty()) {
            ordered.add(queue.poll());
        }
        return ordered;
    }

    public Booking approveRequest(Long requestId, Long driverId) {
        return bookingDao.approveRequestWithLock(requestId, driverId);
    }

    public void rejectRequest(Long requestId, Long driverId) {
        bookingDao.rejectRequest(requestId, driverId);
    }

    public void cancelBooking(Long bookingId, Long passengerId) {
        bookingDao.cancelBookingByPassenger(bookingId, passengerId);
    }

    @Transactional
    public SustainabilityRecord completeRide(Long rideId, Long actorUserId, boolean isAdmin) {
        Ride ride = rideDao.findById(rideId);
        if (!isAdmin && !ride.getDriverId().equals(actorUserId)) {
            throw new UnauthorizedRideOperationException("Only the driver or admin can mark a ride completed.");
        }
        if (!"ACTIVE".equals(ride.getStatus())) {
            throw new InvalidRideException("Only active rides can be marked completed.");
        }

        List<Booking> bookings = bookingDao.findApprovedBookingsByRide(rideId);
        // HashSet tracks unique passenger IDs participating in this shared ride
        Set<Long> uniquePassengers = new HashSet<>();
        int totalSeatsFilled = 0;
        for (Booking b : bookings) {
            uniquePassengers.add(b.getPassengerId());
            totalSeatsFilled += b.getSeatsAllocated();
        }
        int totalOccupants = 1 + Math.max(uniquePassengers.size(), totalSeatsFilled);

        double fuelConsumed = sustainabilityCalculator.calculateFuelConsumption(ride.getDistanceKm(), ride.getVehicleType());
        double fuelSaved = sustainabilityCalculator.calculateFuelSavings(ride.getDistanceKm(), totalOccupants, ride.getVehicleType());
        double co2Saved = sustainabilityCalculator.calculateCarbonSavings(fuelSaved, ride.getVehicleType());
        int vehiclesAvoided = Math.max(0, totalOccupants - 1);
        double costSavings = sustainabilityServiceImpl.calculateEstimatedCostSavings(fuelSaved);

        rideDao.updateStatus(rideId, "COMPLETED");

        SustainabilityRecord rec = new SustainabilityRecord();
        rec.setRideId(rideId);
        rec.setPassengerCount(uniquePassengers.size());
        rec.setDistanceKm(ride.getDistanceKm());
        rec.setFuelConsumedLitres(fuelConsumed);
        rec.setEstimatedFuelSavedLitres(fuelSaved);
        rec.setEstimatedCo2AvoidedKg(co2Saved);
        rec.setVehiclesAvoided(vehiclesAvoided);
        rec.setEstimatedCostSavings(costSavings);
        rec.setCalculationBasis("MODELED_BASELINE");
        rec.setRecordedDate(ride.getRideDate());
        sustainabilityDao.upsertRecord(rec);

        sustainabilityDao.insertHistory(rideId, ride.getDriverId(), "DRIVER", "COMPLETED",
                ride.getDistanceKm(), fuelConsumed, co2Saved);
        for (Long pid : uniquePassengers) {
            sustainabilityDao.insertHistory(rideId, pid, "PASSENGER", "COMPLETED",
                    ride.getDistanceKm(), fuelConsumed, co2Saved);
        }

        return rec;
    }
}
