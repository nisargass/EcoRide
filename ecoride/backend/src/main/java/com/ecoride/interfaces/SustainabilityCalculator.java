package com.ecoride.interfaces;

/**
 * Interface defining fuel and carbon impact calculation contracts.
 */
public interface SustainabilityCalculator {

    double calculateFuelConsumption(double distanceKm, String vehicleType);

    double calculateFuelSavings(double distanceKm, int totalOccupants, String vehicleType);

    double calculateCarbonSavings(double fuelSavedLitres, String vehicleType);
}
