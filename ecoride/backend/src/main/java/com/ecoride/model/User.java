package com.ecoride.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.LocalDateTime;

/**
 * Parent class representing a campus community user.
 * Demonstrates Inheritance and Runtime Polymorphism with Student and Faculty subclasses.
 */
public class User {
    private Long userId;
    private String name;
    private String email;

    @JsonIgnore
    private String passwordHash;

    private String phoneNumber;
    private String department;
    private String role; // STUDENT, FACULTY, ADMIN
    private boolean active = true;
    private LocalDateTime createdAt;

    public User() {}

    public User(Long userId, String name, String email, String passwordHash,
                String phoneNumber, String department, String role) {
        this.userId = userId;
        this.name = name;
        this.email = email;
        this.passwordHash = passwordHash;
        this.phoneNumber = phoneNumber;
        this.department = department;
        this.role = role;
        this.createdAt = LocalDateTime.now();
    }

    /**
     * Overridden by Student and Faculty to enforce role-specific booking quotas.
     */
    public int getMaxMonthlyBookingAllowance() {
        return 30;
    }

    /**
     * Overridden by Student and Faculty to assign priority weights in PriorityQueue seat allocation.
     */
    public int getPriorityScore() {
        return 50;
    }

    /**
     * Overridden by subclasses to return formatted role identity details.
     */
    public String getRoleSummary() {
        return "Campus Member (" + department + ")";
    }

    /**
     * Overridden by subclasses to validate institutional identifiers (USN / Faculty ID).
     */
    public boolean validateInstitutionalId() {
        return email != null && email.contains("@");
    }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public String getPhoneNumber() { return phoneNumber; }
    public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; }

    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
