package com.ecoride.controller;

import com.ecoride.analytics.ConcurrentAnalyticsEngine;
import com.ecoride.interfaces.SustainabilityCalculator;
import com.ecoride.model.SustainabilityRecord.DashboardSummary;
import com.ecoride.service.ReportService;
import com.ecoride.service.SustainabilityServiceImpl;
import com.ecoride.utility.GeoDistanceHelper;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {

    private final ConcurrentAnalyticsEngine analyticsEngine;
    private final SustainabilityCalculator sustainabilityCalculator;
    private final SustainabilityServiceImpl sustainabilityServiceImpl;
    private final GeoDistanceHelper geoDistanceHelper;
    private final ReportService reportService;

    public AnalyticsController(ConcurrentAnalyticsEngine analyticsEngine,
                               SustainabilityCalculator sustainabilityCalculator,
                               SustainabilityServiceImpl sustainabilityServiceImpl,
                               GeoDistanceHelper geoDistanceHelper,
                               ReportService reportService) {
        this.analyticsEngine = analyticsEngine;
        this.sustainabilityCalculator = sustainabilityCalculator;
        this.sustainabilityServiceImpl = sustainabilityServiceImpl;
        this.geoDistanceHelper = geoDistanceHelper;
        this.reportService = reportService;
    }

    @GetMapping("/summary")
    public ResponseEntity<DashboardSummary> getSummary() {
        return ResponseEntity.ok(analyticsEngine.computeDashboardSummary());
    }

    @GetMapping("/vehicles")
    public ResponseEntity<Map<String, Object>> getVehicleBreakdown() {
        return ResponseEntity.ok(analyticsEngine.getVehicleCategoryStats());
    }

    @GetMapping("/estimate-route")
    public ResponseEntity<Map<String, Object>> estimateRoute(
            @RequestParam double startLat,
            @RequestParam double startLng,
            @RequestParam double destLat,
            @RequestParam double destLng,
            @RequestParam(defaultValue = "HATCHBACK") String vehicleType) {
        GeoDistanceHelper.DistanceResult route = geoDistanceHelper.calculateDistance(
                startLat, startLng, destLat, destLng, vehicleType);
        double fuelConsumed = sustainabilityCalculator.calculateFuelConsumption(route.distanceKm(), vehicleType);
        double fuelCost = Math.round((fuelConsumed * sustainabilityServiceImpl.getFuelPricePerLitre()) * 100.0) / 100.0;
        return ResponseEntity.ok(Map.of(
                "distanceKm", route.distanceKm(),
                "durationMinutes", route.durationMinutes(),
                "distanceSource", route.source(),
                "estimatedFuelLitres", fuelConsumed,
                "estimatedFuelCost", fuelCost
        ));
    }

    @GetMapping("/reports/csv")
    public ResponseEntity<String> exportCsv(@RequestParam(required = false) Long driverId) {
        String csv = reportService.generateSustainabilityCsv(driverId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=ecoride-sustainability-report.csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }
}
