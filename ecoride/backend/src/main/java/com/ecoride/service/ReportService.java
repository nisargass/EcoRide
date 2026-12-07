package com.ecoride.service;

import com.ecoride.dao.RideDao;
import com.ecoride.dao.SustainabilityDao;
import com.ecoride.model.Ride;
import com.ecoride.model.SustainabilityRecord;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class ReportService {

    private final RideDao rideDao;
    private final SustainabilityDao sustainabilityDao;

    public ReportService(RideDao rideDao, SustainabilityDao sustainabilityDao) {
        this.rideDao = rideDao;
        this.sustainabilityDao = sustainabilityDao;
    }

    public String generateSustainabilityCsv(Long filterDriverId) {
        Map<Long, Ride> rideById = rideDao.findAll().stream()
                .collect(Collectors.toMap(Ride::getRideId, r -> r));
        List<SustainabilityRecord> records = sustainabilityDao.findAllRecords();

        StringBuilder csv = new StringBuilder();
        csv.append("Record ID,Ride ID,Driver,Route,Date,Passengers,Distance (km),Fuel Consumed (L),Estimated Fuel Saved (L),Estimated CO2 Avoided (kg),Vehicles Avoided,Estimated Cost Savings (INR)\n");

        for (SustainabilityRecord rec : records) {
            Ride ride = rideById.get(rec.getRideId());
            if (ride == null) continue;
            if (filterDriverId != null && !filterDriverId.equals(ride.getDriverId())) continue;

            String route = (ride.getStartLocation() + " to " + ride.getDestination()).replace(",", " ");
            String driver = (ride.getDriverName() != null ? ride.getDriverName() : "Driver").replace(",", " ");
            csv.append(rec.getRecordId()).append(",")
               .append(rec.getRideId()).append(",")
               .append(driver).append(",")
               .append(route).append(",")
               .append(rec.getRecordedDate()).append(",")
               .append(rec.getPassengerCount()).append(",")
               .append(rec.getDistanceKm()).append(",")
               .append(rec.getFuelConsumedLitres()).append(",")
               .append(rec.getEstimatedFuelSavedLitres()).append(",")
               .append(rec.getEstimatedCo2AvoidedKg()).append(",")
               .append(rec.getVehiclesAvoided()).append(",")
               .append(rec.getEstimatedCostSavings()).append("\n");
        }
        return csv.toString();
    }
}
