package com.ecoride.analytics;

import com.ecoride.dao.RideDao;
import com.ecoride.dao.SustainabilityDao;
import com.ecoride.dao.UserDao;
import com.ecoride.model.Ride;
import com.ecoride.model.SustainabilityRecord;
import com.ecoride.model.SustainabilityRecord.DashboardSummary;
import com.ecoride.model.SustainabilityRecord.MonthlyPoint;
import com.ecoride.utility.VehicleMetricsRegistry;
import jakarta.annotation.PreDestroy;
import org.springframework.stereotype.Service;

import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/**
 * Demonstrates Java Multithreading using ExecutorService, Callable, Future,
 * and thread-safe ConcurrentHashMap to compute monthly sustainability analytics
 * and fleet category efficiency metrics concurrently.
 */
@Service
public class ConcurrentAnalyticsEngine {

    private final ExecutorService executorService = Executors.newFixedThreadPool(4);
    private final RideDao rideDao;
    private final UserDao userDao;
    private final SustainabilityDao sustainabilityDao;

    public ConcurrentAnalyticsEngine(RideDao rideDao, UserDao userDao, SustainabilityDao sustainabilityDao) {
        this.rideDao = rideDao;
        this.userDao = userDao;
        this.sustainabilityDao = sustainabilityDao;
    }

    public DashboardSummary computeDashboardSummary() {
        List<Ride> allRides = rideDao.findAll();
        List<SustainabilityRecord> records = sustainabilityDao.findAllRecords();
        int totalUsers = userDao.countUsers();

        // Thread-safe map storing monthly computed points concurrently
        Map<YearMonth, MonthlyPoint> monthlyMap = new ConcurrentHashMap<>();
        List<YearMonth> lastSixMonths = new ArrayList<>();
        YearMonth current = YearMonth.now();
        for (int i = 5; i >= 0; i--) {
            lastSixMonths.add(current.minusMonths(i));
        }

        // Submit parallel Callable tasks for each month bucket
        List<Future<MonthlyPoint>> futures = new ArrayList<>();
        for (YearMonth ym : lastSixMonths) {
            Callable<MonthlyPoint> task = () -> computeMonthTask(ym, records);
            futures.add(executorService.submit(task));
        }

        // Submit a parallel Callable for fleet category counts (used with VehicleMetricsRegistry arrays)
        Future<int[]> fleetCategoryFuture = executorService.submit(() -> {
            int[] categoryCounts = new int[VehicleMetricsRegistry.VEHICLE_TYPES.length];
            for (Ride r : allRides) {
                int idx = VehicleMetricsRegistry.indexOfVehicleType(r.getVehicleType());
                categoryCounts[idx]++;
            }
            return categoryCounts;
        });

        List<MonthlyPoint> orderedMonths = new ArrayList<>();
        try {
            for (int i = 0; i < futures.size(); i++) {
                MonthlyPoint mp = futures.get(i).get();
                monthlyMap.put(lastSixMonths.get(i), mp);
                orderedMonths.add(mp);
            }
            int[] categoryCounts = fleetCategoryFuture.get();
            double weightedMileage = VehicleMetricsRegistry.computeWeightedFleetMileage(categoryCounts);

            int activeRides = (int) allRides.stream().filter(r -> "ACTIVE".equals(r.getStatus())).count();
            int availableSeats = allRides.stream().filter(r -> "ACTIVE".equals(r.getStatus())).mapToInt(Ride::getAvailableSeats).sum();
            int completedRides = (int) allRides.stream().filter(r -> "COMPLETED".equals(r.getStatus())).count();

            double totalDistance = records.stream().mapToDouble(SustainabilityRecord::getDistanceKm).sum();
            double fuelSaved = records.stream().mapToDouble(SustainabilityRecord::getEstimatedFuelSavedLitres).sum();
            double co2Avoided = records.stream().mapToDouble(SustainabilityRecord::getEstimatedCo2AvoidedKg).sum();
            double costSavings = records.stream().mapToDouble(SustainabilityRecord::getEstimatedCostSavings).sum();
            int vehiclesAvoided = records.stream().mapToInt(SustainabilityRecord::getVehiclesAvoided).sum();
            int totalPassengers = records.stream().mapToInt(SustainabilityRecord::getPassengerCount).sum();

            DashboardSummary summary = new DashboardSummary();
            summary.setTotalUsers(totalUsers);
            summary.setActiveRides(activeRides);
            summary.setAvailableSeats(availableSeats);
            summary.setCompletedRides(completedRides);
            summary.setTotalDistanceKm(Math.round(totalDistance * 100.0) / 100.0);
            summary.setEstimatedFuelSavedLitres(Math.round(fuelSaved * 100.0) / 100.0);
            summary.setEstimatedCo2AvoidedKg(Math.round(co2Avoided * 100.0) / 100.0);
            summary.setEstimatedCostSavings(Math.round(costSavings * 100.0) / 100.0);
            summary.setIndividualVehiclesAvoided(vehiclesAvoided);
            summary.setTotalPassengersShared(totalPassengers);
            summary.setFleetWeightedMileage(weightedMileage);
            summary.setMethodologyNote("Measured ride distances/seat counts combined with modeled baseline fuel & CO2 estimates.");
            summary.setMonthlyTrends(Collections.unmodifiableList(orderedMonths));
            return summary;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Analytics computation interrupted", e);
        } catch (ExecutionException e) {
            throw new IllegalStateException("Failed computing concurrent analytics", e);
        }
    }

    private MonthlyPoint computeMonthTask(YearMonth ym, List<SustainabilityRecord> allRecords) {
        List<SustainabilityRecord> monthRecords = allRecords.stream()
                .filter(r -> YearMonth.from(r.getRecordedDate()).equals(ym))
                .toList();

        double fuel = monthRecords.stream().mapToDouble(SustainabilityRecord::getEstimatedFuelSavedLitres).sum();
        double co2 = monthRecords.stream().mapToDouble(SustainabilityRecord::getEstimatedCo2AvoidedKg).sum();
        double dist = monthRecords.stream().mapToDouble(SustainabilityRecord::getDistanceKm).sum();
        int avoided = monthRecords.stream().mapToInt(SustainabilityRecord::getVehiclesAvoided).sum();
        String label = ym.getMonth().getDisplayName(TextStyle.SHORT, Locale.ENGLISH) + " " + ym.getYear();

        return new MonthlyPoint(
                label,
                monthRecords.size(),
                avoided,
                Math.round(fuel * 100.0) / 100.0,
                Math.round(co2 * 100.0) / 100.0,
                Math.round(dist * 100.0) / 100.0
        );
    }

    public Map<String, Object> getVehicleCategoryStats() {
        List<Ride> rides = rideDao.findAll();
        Map<String, Integer> counts = new HashMap<>();
        for (String vt : VehicleMetricsRegistry.VEHICLE_TYPES) {
            counts.put(vt, 0);
        }
        for (Ride r : rides) {
            counts.merge(r.getVehicleType(), 1, Integer::sum);
        }
        return Map.of(
                "countsByVehicleType", counts,
                "efficiencyRanking", VehicleMetricsRegistry.getVehicleTypesSortedByEfficiency()
        );
    }

    @PreDestroy
    public void shutdownPool() {
        executorService.shutdown();
    }
}
