package com.ecoride.interfaces;

import com.ecoride.model.Ride;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Interface defining core carpool ride lifecycle operations.
 */
public interface RideOperations {

    Ride createRide(Long driverId, Ride ride);

    Ride updateRide(Long rideId, Long actorUserId, Ride updatedFields);

    Ride cancelRide(Long rideId, Long actorUserId, boolean isAdmin);

    List<Ride> searchRides(String startLocation,
                           String destination,
                           LocalDate rideDate,
                           LocalTime earliestTime,
                           Integer minSeats,
                           String vehicleType);
}
