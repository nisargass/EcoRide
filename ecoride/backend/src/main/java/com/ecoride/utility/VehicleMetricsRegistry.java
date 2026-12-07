package com.ecoride.utility;

import java.util.Arrays;

/**
 * Demonstrates Java Arrays for representing vehicle mileage categories,
 * emission factors, speed baselines, and fixed-size monthly analytics buckets.
 */
public final class VehicleMetricsRegistry {

    public static final String[] VEHICLE_TYPES = {
            "HATCHBACK", "SEDAN", "SUV", "EV", "TWO_WHEELER"
    };

    // Fuel efficiency in km per litre (or petrol-equivalent km/L for EV lifecycle comparison)
    public static final double[] MILEAGE_KM_PER_LITRE = {
            18.5, 15.8, 12.2, 42.0, 48.0
    };

    // Tailpipe / grid-adjusted CO2 emission factor in kg per litre equivalent
    public static final double[] EMISSION_FACTOR_KG_PER_LITRE = {
            2.31, 2.34, 2.52, 0.78, 2.15
    };

    // Average urban campus-corridor speed in km/h for Duration estimation
    public static final double[] AVERAGE_SPEED_KMH = {
            28.0, 29.0, 27.0, 30.0, 32.0
    };

    private VehicleMetricsRegistry() {}

    public static int indexOfVehicleType(String vehicleType) {
        if (vehicleType == null) {
            return 0;
        }
        String normalized = vehicleType.trim().toUpperCase();
        for (int i = 0; i < VEHICLE_TYPES.length; i++) {
            if (VEHICLE_TYPES[i].equals(normalized)) {
                return i;
            }
        }
        return 0; // Default to HATCHBACK category
    }

    public static double getMileage(String vehicleType) {
        return MILEAGE_KM_PER_LITRE[indexOfVehicleType(vehicleType)];
    }

    public static double getEmissionFactor(String vehicleType) {
        return EMISSION_FACTOR_KG_PER_LITRE[indexOfVehicleType(vehicleType)];
    }

    public static double getAverageSpeedKmh(String vehicleType) {
        return AVERAGE_SPEED_KMH[indexOfVehicleType(vehicleType)];
    }

    /**
     * Array-processing operation: computes weighted average fleet mileage across active vehicle category counts.
     */
    public static double computeWeightedFleetMileage(int[] categoryRideCounts) {
        if (categoryRideCounts == null || categoryRideCounts.length != VEHICLE_TYPES.length) {
            return Arrays.stream(MILEAGE_KM_PER_LITRE).average().orElse(18.5);
        }
        double weightedSum = 0.0;
        int totalRides = 0;
        for (int i = 0; i < VEHICLE_TYPES.length; i++) {
            weightedSum += categoryRideCounts[i] * MILEAGE_KM_PER_LITRE[i];
            totalRides += categoryRideCounts[i];
        }
        return totalRides == 0
                ? Arrays.stream(MILEAGE_KM_PER_LITRE).average().orElse(18.5)
                : Math.round((weightedSum / totalRides) * 100.0) / 100.0;
    }

    /**
     * Array-processing operation: returns vehicle category indices sorted descending by fuel efficiency.
     */
    public static String[] getVehicleTypesSortedByEfficiency() {
        Integer[] indices = new Integer[VEHICLE_TYPES.length];
        for (int i = 0; i < VEHICLE_TYPES.length; i++) {
            indices[i] = i;
        }
        Arrays.sort(indices, (a, b) -> Double.compare(MILEAGE_KM_PER_LITRE[b], MILEAGE_KM_PER_LITRE[a]));
        String[] sorted = new String[VEHICLE_TYPES.length];
        for (int i = 0; i < indices.length; i++) {
            sorted[i] = VEHICLE_TYPES[indices[i]];
        }
        return sorted;
    }

    /**
     * Array-processing operation: allocates a 12-month fixed array and calculates running cumulative savings.
     */
    public static double[] computeCumulativeMonthlyTotals(double[] monthlyValues) {
        double[] cumulative = new double[12];
        double running = 0.0;
        int limit = Math.min(12, monthlyValues == null ? 0 : monthlyValues.length);
        for (int i = 0; i < limit; i++) {
            running += monthlyValues[i];
            cumulative[i] = Math.round(running * 1000.0) / 1000.0;
        }
        return cumulative;
    }
}
