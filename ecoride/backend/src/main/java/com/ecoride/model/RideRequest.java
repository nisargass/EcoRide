package com.ecoride.model;

import java.time.LocalDateTime;

public class RideRequest {
    private Long requestId;
    private Long rideId;
    private Long passengerId;
    private String passengerName;
    private String passengerRole;
    private String passengerDepartment;
    private int seatsRequested;
    private String pickupNote;
    private int priorityScore;
    private String status; // PENDING, APPROVED, REJECTED, CANCELLED, COMPLETED
    private LocalDateTime requestedAt;
    private LocalDateTime resolvedAt;

    public Long getRequestId() { return requestId; }
    public void setRequestId(Long requestId) { this.requestId = requestId; }

    public Long getRideId() { return rideId; }
    public void setRideId(Long rideId) { this.rideId = rideId; }

    public Long getPassengerId() { return passengerId; }
    public void setPassengerId(Long passengerId) { this.passengerId = passengerId; }

    public String getPassengerName() { return passengerName; }
    public void setPassengerName(String passengerName) { this.passengerName = passengerName; }

    public String getPassengerRole() { return passengerRole; }
    public void setPassengerRole(String passengerRole) { this.passengerRole = passengerRole; }

    public String getPassengerDepartment() { return passengerDepartment; }
    public void setPassengerDepartment(String passengerDepartment) { this.passengerDepartment = passengerDepartment; }

    public int getSeatsRequested() { return seatsRequested; }
    public void setSeatsRequested(int seatsRequested) { this.seatsRequested = seatsRequested; }

    public String getPickupNote() { return pickupNote; }
    public void setPickupNote(String pickupNote) { this.pickupNote = pickupNote; }

    public int getPriorityScore() { return priorityScore; }
    public void setPriorityScore(int priorityScore) { this.priorityScore = priorityScore; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getRequestedAt() { return requestedAt; }
    public void setRequestedAt(LocalDateTime requestedAt) { this.requestedAt = requestedAt; }

    public LocalDateTime getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(LocalDateTime resolvedAt) { this.resolvedAt = resolvedAt; }
}
