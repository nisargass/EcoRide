package com.ecoride.model;

import java.time.LocalDate;
import java.time.LocalDateTime;

public class Booking {
    private Long bookingId;
    private Long requestId;
    private Long rideId;
    private Long passengerId;
    private String passengerName;
    private int seatsAllocated;
    private double totalFare;
    private String status; // APPROVED, CANCELLED, COMPLETED
    private LocalDateTime allocatedAt;

    public Long getBookingId() { return bookingId; }
    public void setBookingId(Long bookingId) { this.bookingId = bookingId; }

    public Long getRequestId() { return requestId; }
    public void setRequestId(Long requestId) { this.requestId = requestId; }

    public Long getRideId() { return rideId; }
    public void setRideId(Long rideId) { this.rideId = rideId; }

    public Long getPassengerId() { return passengerId; }
    public void setPassengerId(Long passengerId) { this.passengerId = passengerId; }

    public String getPassengerName() { return passengerName; }
    public void setPassengerName(String passengerName) { this.passengerName = passengerName; }

    public int getSeatsAllocated() { return seatsAllocated; }
    public void setSeatsAllocated(int seatsAllocated) { this.seatsAllocated = seatsAllocated; }

    public double getTotalFare() { return totalFare; }
    public void setTotalFare(double totalFare) { this.totalFare = totalFare; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getAllocatedAt() { return allocatedAt; }
    public void setAllocatedAt(LocalDateTime allocatedAt) { this.allocatedAt = allocatedAt; }
}
