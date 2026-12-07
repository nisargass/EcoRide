package com.ecoride.service;

import com.ecoride.dao.RideDao;
import com.ecoride.dao.UserDao;
import com.ecoride.exception.InvalidRideException;
import com.ecoride.exception.UnauthorizedRideOperationException;
import com.ecoride.interfaces.RideOperations;
import com.ecoride.model.Ride;
import com.ecoride.model.User;
import com.ecoride.utility.GeoDistanceHelper;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Implements RideOperations interface and uses java.time Date-Time API
 * (LocalDate, LocalTime, LocalDateTime, DateTimeFormatter, Duration)
 * alongside Collections (ArrayList, HashMap, Stream API).
 */
@Service
public class RideServiceImpl implements RideOperations {

    private static final DateTimeFormatter SCHEDULE_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm");

    private final RideDao rideDao;
    private final UserDao userDao;
    private final GeoDistanceHelper geoDistanceHelper;

    public RideServiceImpl(RideDao rideDao, UserDao userDao, GeoDistanceHelper geoDistanceHelper) {
        this.rideDao = rideDao;
        this.userDao = userDao;
        this.geoDistanceHelper = geoDistanceHelper;
    }

    @Override
    public Ride createRide(Long driverId, Ride ride) {
        validateScheduleInFuture(ride.getRideDate(), ride.getDepartureTime());
        if (ride.getTotalCapacity() < 1 || ride.getTotalCapacity() > 7) {
            throw new InvalidRideException("Total passenger capacity must be between 1 and 7.");
        }
        if (ride.getAvailableSeats() < 1 || ride.getAvailableSeats() > ride.getTotalCapacity()) {
            throw new InvalidRideException("Available seats must be between 1 and total passenger capacity.");
        }
        if (ride.getCostPerPassenger() < 0) {
            throw new InvalidRideException("Estimated cost per passenger cannot be negative.");
        }

        ride.setDriverId(driverId);
        GeoDistanceHelper.DistanceResult routeInfo = geoDistanceHelper.calculateDistance(
                ride.getStartLat(), ride.getStartLng(),
                ride.getDestLat(), ride.getDestLng(),
                ride.getVehicleType());

        ride.setDistanceKm(routeInfo.distanceKm());
        ride.setDistanceSource(routeInfo.source());
        ride.setEstimatedDurationMinutes(routeInfo.durationMinutes());
        ride.setStatus("ACTIVE");

        return rideDao.insert(ride);
    }

    @Override
    public Ride updateRide(Long rideId, Long actorUserId, Ride updatedFields) {
        Ride existing = rideDao.findById(rideId);
        if (!existing.getDriverId().equals(actorUserId)) {
            throw new UnauthorizedRideOperationException("Only the ride creator can edit this ride.");
        }
        if (!"ACTIVE".equals(existing.getStatus())) {
            throw new InvalidRideException("Only active rides can be edited.");
        }

        LocalDate targetDate = updatedFields.getRideDate() != null ? updatedFields.getRideDate() : existing.getRideDate();
        LocalTime targetTime = updatedFields.getDepartureTime() != null ? updatedFields.getDepartureTime() : existing.getDepartureTime();
        validateScheduleInFuture(targetDate, targetTime);

        existing.setStartLocation(updatedFields.getStartLocation() != null ? updatedFields.getStartLocation() : existing.getStartLocation());
        existing.setDestination(updatedFields.getDestination() != null ? updatedFields.getDestination() : existing.getDestination());
        existing.setRideDate(targetDate);
        existing.setDepartureTime(targetTime);
        existing.setCostPerPassenger(updatedFields.getCostPerPassenger() >= 0 ? updatedFields.getCostPerPassenger() : existing.getCostPerPassenger());
        existing.setInstructions(updatedFields.getInstructions());
        if (updatedFields.getAvailableSeats() >= 0 && updatedFields.getAvailableSeats() <= existing.getTotalCapacity()) {
            existing.setAvailableSeats(updatedFields.getAvailableSeats());
        }
        return rideDao.updateRide(rideId, existing);
    }

    @Override
    public Ride cancelRide(Long rideId, Long actorUserId, boolean isAdmin) {
        Ride existing = rideDao.findById(rideId);
        if (!isAdmin && !existing.getDriverId().equals(actorUserId)) {
            throw new UnauthorizedRideOperationException("You are not authorized to cancel this ride.");
        }
        if ("COMPLETED".equals(existing.getStatus())) {
            throw new InvalidRideException("Completed rides cannot be cancelled.");
        }
        rideDao.updateStatus(rideId, "CANCELLED");
        return rideDao.findById(rideId);
    }

    @Override
    public List<Ride> searchRides(String startLocation, String destination,
                                  LocalDate rideDate, LocalTime earliestTime,
                                  Integer minSeats, String vehicleType) {
        List<Ride> matched = new ArrayList<>(rideDao.searchActiveRides(
                startLocation, destination, rideDate, earliestTime, minSeats, vehicleType));

        LocalDateTime now = LocalDateTime.now();
        Map<Long, User> userLookup = userDao.findAllAsMap();

        // Filter out rides already departed using java.time and enrich driver department via HashMap
        return matched.stream()
                .filter(r -> LocalDateTime.of(r.getRideDate(), r.getDepartureTime()).isAfter(now.minusMinutes(15)))
                .peek(r -> {
                    User driver = userLookup.get(r.getDriverId());
                    if (driver != null) {
                        r.setDriverDepartment(driver.getDepartment());
                    }
                })
                .collect(Collectors.toCollection(ArrayList::new));
    }

    public List<Ride> getUpcomingRides() {
        LocalDateTime now = LocalDateTime.now();
        return rideDao.findAll().stream()
                .filter(r -> "ACTIVE".equals(r.getStatus()))
                .filter(r -> LocalDateTime.of(r.getRideDate(), r.getDepartureTime()).isAfter(now))
                .collect(Collectors.toList());
    }

    public List<Ride> getPastRides() {
        LocalDateTime now = LocalDateTime.now();
        return rideDao.findAll().stream()
                .filter(r -> !"ACTIVE".equals(r.getStatus())
                        || LocalDateTime.of(r.getRideDate(), r.getDepartureTime()).isBefore(now))
                .collect(Collectors.toList());
    }

    public String formatEstimatedArrival(Ride ride) {
        LocalDateTime departure = LocalDateTime.of(ride.getRideDate(), ride.getDepartureTime());
        LocalDateTime arrival = departure.plus(Duration.ofMinutes(ride.getEstimatedDurationMinutes()));
        return departure.format(SCHEDULE_FMT) + " -> " + arrival.toLocalTime().toString();
    }

    private void validateScheduleInFuture(LocalDate rideDate, LocalTime departureTime) {
        if (rideDate == null || departureTime == null) {
            throw new InvalidRideException("Ride date and departure time are required.");
        }
        LocalDateTime scheduled = LocalDateTime.of(rideDate, departureTime);
        if (scheduled.isBefore(LocalDateTime.now())) {
            throw new InvalidRideException("Rides cannot be scheduled or updated to a date/time in the past.");
        }
    }
}
