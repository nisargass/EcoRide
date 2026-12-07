package com.ecoride.javafx.service;

import com.ecoride.javafx.model.RideRow;
import com.ecoride.javafx.model.UserRow;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * REST client connecting the JavaFX desktop admin module to the Spring Boot API.
 */
public class ApiClientService {

    private final String baseUrl;
    private final HttpClient httpClient;
    private final ObjectMapper mapper = new ObjectMapper();
    private String bearerToken;

    public ApiClientService(String baseUrl) {
        this.baseUrl = baseUrl;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    }

    public String loginAdmin(String email, String password) throws Exception {
        String json = mapper.writeValueAsString(Map.of("email", email, "password", password));
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/api/auth/login"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode root = mapper.readTree(resp.body());
        if (resp.statusCode() >= 400) {
            throw new IllegalStateException(root.path("error").asText("Login failed"));
        }
        String role = root.path("user").path("role").asText("");
        if (!"ADMIN".equalsIgnoreCase(role)) {
            throw new IllegalStateException("Administrator privileges required for desktop console.");
        }
        this.bearerToken = root.path("token").asText();
        return root.path("user").path("name").asText("Admin");
    }

    public List<UserRow> fetchUsers() throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/api/admin/users"))
                .header("Authorization", "Bearer " + bearerToken)
                .GET().build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode arr = mapper.readTree(resp.body());
        List<UserRow> rows = new ArrayList<>();
        for (JsonNode n : arr) {
            UserRow u = new UserRow();
            u.setUserId(n.path("userId").asLong());
            u.setName(n.path("name").asText());
            u.setEmail(n.path("email").asText());
            u.setRole(n.path("role").asText());
            u.setDepartment(n.path("department").asText());
            u.setActive(n.path("active").asBoolean(true));
            rows.add(u);
        }
        return rows;
    }

    public void setUserActive(Long userId, boolean active) throws Exception {
        String body = mapper.writeValueAsString(Map.of("active", active));
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/api/admin/users/" + userId + "/status"))
                .header("Authorization", "Bearer " + bearerToken)
                .header("Content-Type", "application/json")
                .method("PATCH", HttpRequest.BodyPublishers.ofString(body))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() >= 400) {
            throw new IllegalStateException("Unable to update user status: " + resp.body());
        }
    }

    public List<RideRow> fetchAllRides() throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/api/admin/rides"))
                .header("Authorization", "Bearer " + bearerToken)
                .GET().build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode arr = mapper.readTree(resp.body());
        List<RideRow> rows = new ArrayList<>();
        for (JsonNode n : arr) {
            RideRow r = new RideRow();
            r.setRideId(n.path("rideId").asLong());
            r.setDriverName(n.path("driverName").asText());
            r.setStartLocation(n.path("startLocation").asText());
            r.setDestination(n.path("destination").asText());
            r.setRideDate(n.path("rideDate").asText());
            r.setDepartureTime(n.path("departureTime").asText());
            r.setAvailableSeats(n.path("availableSeats").asInt());
            r.setTotalCapacity(n.path("totalCapacity").asInt());
            r.setStatus(n.path("status").asText());
            rows.add(r);
        }
        return rows;
    }

    public void cancelRide(Long rideId) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/api/rides/" + rideId + "/cancel"))
                .header("Authorization", "Bearer " + bearerToken)
                .POST(HttpRequest.BodyPublishers.noBody())
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() >= 400) {
            throw new IllegalStateException("Failed cancelling ride: " + resp.body());
        }
    }

    public JsonNode fetchAnalyticsSummary() throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/api/analytics/summary"))
                .GET().build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        return mapper.readTree(resp.body());
    }

    public String downloadCsvReport() throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/api/analytics/reports/csv"))
                .GET().build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        return resp.body();
    }
}
