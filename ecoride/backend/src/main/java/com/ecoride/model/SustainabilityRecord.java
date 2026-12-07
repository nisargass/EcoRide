package com.ecoride.model;

import java.time.LocalDate;
import java.util.List;

public class SustainabilityRecord {
    private Long recordId;
    private Long rideId;
    private int passengerCount;
    private double distanceKm;
    private double fuelConsumedLitres;
    private double estimatedFuelSavedLitres;
    private double estimatedCo2AvoidedKg;
    private int vehiclesAvoided;
    private double estimatedCostSavings;
    private String calculationBasis;
    private LocalDate recordedDate;

    public Long getRecordId() { return recordId; }
    public void setRecordId(Long recordId) { this.recordId = recordId; }

    public Long getRideId() { return rideId; }
    public void setRideId(Long rideId) { this.rideId = rideId; }

    public int getPassengerCount() { return passengerCount; }
    public void setPassengerCount(int passengerCount) { this.passengerCount = passengerCount; }

    public double getDistanceKm() { return distanceKm; }
    public void setDistanceKm(double distanceKm) { this.distanceKm = distanceKm; }

    public double getFuelConsumedLitres() { return fuelConsumedLitres; }
    public void setFuelConsumedLitres(double fuelConsumedLitres) { this.fuelConsumedLitres = fuelConsumedLitres; }

    public double getEstimatedFuelSavedLitres() { return estimatedFuelSavedLitres; }
    public void setEstimatedFuelSavedLitres(double estimatedFuelSavedLitres) { this.estimatedFuelSavedLitres = estimatedFuelSavedLitres; }

    public double getEstimatedCo2AvoidedKg() { return estimatedCo2AvoidedKg; }
    public void setEstimatedCo2AvoidedKg(double estimatedCo2AvoidedKg) { this.estimatedCo2AvoidedKg = estimatedCo2AvoidedKg; }

    public int getVehiclesAvoided() { return vehiclesAvoided; }
    public void setVehiclesAvoided(int vehiclesAvoided) { this.vehiclesAvoided = vehiclesAvoided; }

    public double getEstimatedCostSavings() { return estimatedCostSavings; }
    public void setEstimatedCostSavings(double estimatedCostSavings) { this.estimatedCostSavings = estimatedCostSavings; }

    public String getCalculationBasis() { return calculationBasis; }
    public void setCalculationBasis(String calculationBasis) { this.calculationBasis = calculationBasis; }

    public LocalDate getRecordedDate() { return recordedDate; }
    public void setRecordedDate(LocalDate recordedDate) { this.recordedDate = recordedDate; }

    public static class MonthlyPoint {
        private String monthLabel;
        private int sharedRides;
        private int individualVehicleTripsAvoided;
        private double estimatedFuelSavedLitres;
        private double estimatedCo2AvoidedKg;
        private double totalDistanceKm;

        public MonthlyPoint(String monthLabel, int sharedRides, int individualVehicleTripsAvoided,
                            double estimatedFuelSavedLitres, double estimatedCo2AvoidedKg, double totalDistanceKm) {
            this.monthLabel = monthLabel;
            this.sharedRides = sharedRides;
            this.individualVehicleTripsAvoided = individualVehicleTripsAvoided;
            this.estimatedFuelSavedLitres = estimatedFuelSavedLitres;
            this.estimatedCo2AvoidedKg = estimatedCo2AvoidedKg;
            this.totalDistanceKm = totalDistanceKm;
        }

        public String getMonthLabel() { return monthLabel; }
        public int getSharedRides() { return sharedRides; }
        public int getIndividualVehicleTripsAvoided() { return individualVehicleTripsAvoided; }
        public double getEstimatedFuelSavedLitres() { return estimatedFuelSavedLitres; }
        public double getEstimatedCo2AvoidedKg() { return estimatedCo2AvoidedKg; }
        public double getTotalDistanceKm() { return totalDistanceKm; }
    }

    public static class DashboardSummary {
        private int totalUsers;
        private int activeRides;
        private int availableSeats;
        private int completedRides;
        private double totalDistanceKm;
        private double estimatedFuelSavedLitres;
        private double estimatedCo2AvoidedKg;
        private double estimatedCostSavings;
        private int individualVehiclesAvoided;
        private int totalPassengersShared;
        private double fleetWeightedMileage;
        private String methodologyNote;
        private List<MonthlyPoint> monthlyTrends;

        public int getTotalUsers() { return totalUsers; }
        public void setTotalUsers(int totalUsers) { this.totalUsers = totalUsers; }
        public int getActiveRides() { return activeRides; }
        public void setActiveRides(int activeRides) { this.activeRides = activeRides; }
        public int getAvailableSeats() { return availableSeats; }
        public void setAvailableSeats(int availableSeats) { this.availableSeats = availableSeats; }
        public int getCompletedRides() { return completedRides; }
        public void setCompletedRides(int completedRides) { this.completedRides = completedRides; }
        public double getTotalDistanceKm() { return totalDistanceKm; }
        public void setTotalDistanceKm(double totalDistanceKm) { this.totalDistanceKm = totalDistanceKm; }
        public double getEstimatedFuelSavedLitres() { return estimatedFuelSavedLitres; }
        public void setEstimatedFuelSavedLitres(double estimatedFuelSavedLitres) { this.estimatedFuelSavedLitres = estimatedFuelSavedLitres; }
        public double getEstimatedCo2AvoidedKg() { return estimatedCo2AvoidedKg; }
        public void setEstimatedCo2AvoidedKg(double estimatedCo2AvoidedKg) { this.estimatedCo2AvoidedKg = estimatedCo2AvoidedKg; }
        public double getEstimatedCostSavings() { return estimatedCostSavings; }
        public void setEstimatedCostSavings(double estimatedCostSavings) { this.estimatedCostSavings = estimatedCostSavings; }
        public int getIndividualVehiclesAvoided() { return individualVehiclesAvoided; }
        public void setIndividualVehiclesAvoided(int individualVehiclesAvoided) { this.individualVehiclesAvoided = individualVehiclesAvoided; }
        public int getTotalPassengersShared() { return totalPassengersShared; }
        public void setTotalPassengersShared(int totalPassengersShared) { this.totalPassengersShared = totalPassengersShared; }
        public double getFleetWeightedMileage() { return fleetWeightedMileage; }
        public void setFleetWeightedMileage(double fleetWeightedMileage) { this.fleetWeightedMileage = fleetWeightedMileage; }
        public String getMethodologyNote() { return methodologyNote; }
        public void setMethodologyNote(String methodologyNote) { this.methodologyNote = methodologyNote; }
        public List<MonthlyPoint> getMonthlyTrends() { return monthlyTrends; }
        public void setMonthlyTrends(List<MonthlyPoint> monthlyTrends) { this.monthlyTrends = monthlyTrends; }
    }
}
