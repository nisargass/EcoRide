package com.ecoride.service;

import com.ecoride.interfaces.SustainabilityCalculator;
import com.ecoride.utility.VehicleMetricsRegistry;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Implements SustainabilityCalculator using configurable assumptions and
 * VehicleMetricsRegistry array lookups.
 */
@Service
public class SustainabilityServiceImpl implements SustainabilityCalculator {

    private final double fuelPricePerLitre;
    private final double individualVehicleOccupancy;

    public SustainabilityServiceImpl(
            @Value("${ecoride.sustainability.fuel-price-per-litre:102.50}") double fuelPricePerLitre,
            @Value("${ecoride.sustainability.individual-vehicle-occupancy:1.15}") double individualVehicleOccupancy) {
        this.fuelPricePerLitre = fuelPricePerLitre;
        this.individualVehicleOccupancy = individualVehicleOccupancy;
    }

    @Override
    public double calculateFuelConsumption(double distanceKm, String vehicleType) {
        double mileage = VehicleMetricsRegistry.getMileage(vehicleType);
        double consumed = distanceKm / mileage;
        return Math.round(consumed * 1000.0) / 1000.0;
    }

    @Override
    public double calculateFuelSavings(double distanceKm, int totalOccupants, String vehicleType) {
        if (totalOccupants <= 1) {
            return 0.0;
        }
        double singleSharedTripFuel = calculateFuelConsumption(distanceKm, vehicleType);
        // Modeled baseline: average individual commuter trips replaced by sharing
        double baselineIndividualTrips = totalOccupants / individualVehicleOccupancy;
        double baselineFuel = baselineIndividualTrips * calculateFuelConsumption(distanceKm, "HATCHBACK");
        double saved = Math.max(0.0, baselineFuel - singleSharedTripFuel);
        return Math.round(saved * 1000.0) / 1000.0;
    }

    @Override
    public double calculateCarbonSavings(double fuelSavedLitres, String vehicleType) {
        double emissionFactor = VehicleMetricsRegistry.getEmissionFactor("HATCHBACK");
        double co2Avoided = fuelSavedLitres * emissionFactor;
        return Math.round(co2Avoided * 1000.0) / 1000.0;
    }

    public double calculateEstimatedCostSavings(double fuelSavedLitres) {
        return Math.round((fuelSavedLitres * fuelPricePerLitre) * 100.0) / 100.0;
    }

    public double getFuelPricePerLitre() {
        return fuelPricePerLitre;
    }
}
