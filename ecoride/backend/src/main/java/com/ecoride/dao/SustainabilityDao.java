package com.ecoride.dao;

import com.ecoride.model.SustainabilityRecord;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

@Repository
public class SustainabilityDao {

    private final JdbcTemplate jdbcTemplate;

    public SustainabilityDao(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void upsertRecord(SustainabilityRecord rec) {
        String sql = """
                INSERT INTO sustainability_records (
                    ride_id, passenger_count, distance_km, fuel_consumed_litres,
                    estimated_fuel_saved_litres, estimated_co2_avoided_kg, vehicles_avoided,
                    estimated_cost_savings, calculation_basis, recorded_date
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    passenger_count = VALUES(passenger_count),
                    fuel_consumed_litres = VALUES(fuel_consumed_litres),
                    estimated_fuel_saved_litres = VALUES(estimated_fuel_saved_litres),
                    estimated_co2_avoided_kg = VALUES(estimated_co2_avoided_kg),
                    vehicles_avoided = VALUES(vehicles_avoided),
                    estimated_cost_savings = VALUES(estimated_cost_savings)
                """;
        jdbcTemplate.update(sql,
                rec.getRideId(),
                rec.getPassengerCount(),
                rec.getDistanceKm(),
                rec.getFuelConsumedLitres(),
                rec.getEstimatedFuelSavedLitres(),
                rec.getEstimatedCo2AvoidedKg(),
                rec.getVehiclesAvoided(),
                rec.getEstimatedCostSavings(),
                rec.getCalculationBasis(),
                Date.valueOf(rec.getRecordedDate()));
    }

    public void insertHistory(Long rideId, Long userId, String role, String status,
                              double distanceKm, double fuelConsumed, double co2Saved) {
        String sql = """
                INSERT INTO ride_history (ride_id, user_id, participation_role, ride_status, distance_km, fuel_consumed_litres, estimated_co2_saved_kg)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """;
        jdbcTemplate.update(sql, rideId, userId, role, status, distanceKm, fuelConsumed, co2Saved);
    }

    public List<SustainabilityRecord> findAllRecords() {
        return jdbcTemplate.query(
                "SELECT * FROM sustainability_records ORDER BY recorded_date DESC",
                (rs, rowNum) -> mapRecord(rs));
    }

    private SustainabilityRecord mapRecord(ResultSet rs) throws SQLException {
        SustainabilityRecord r = new SustainabilityRecord();
        r.setRecordId(rs.getLong("record_id"));
        r.setRideId(rs.getLong("ride_id"));
        r.setPassengerCount(rs.getInt("passenger_count"));
        r.setDistanceKm(rs.getDouble("distance_km"));
        r.setFuelConsumedLitres(rs.getDouble("fuel_consumed_litres"));
        r.setEstimatedFuelSavedLitres(rs.getDouble("estimated_fuel_saved_litres"));
        r.setEstimatedCo2AvoidedKg(rs.getDouble("estimated_co2_avoided_kg"));
        r.setVehiclesAvoided(rs.getInt("vehicles_avoided"));
        r.setEstimatedCostSavings(rs.getDouble("estimated_cost_savings"));
        r.setCalculationBasis(rs.getString("calculation_basis"));
        r.setRecordedDate(rs.getDate("recorded_date").toLocalDate());
        return r;
    }
}
