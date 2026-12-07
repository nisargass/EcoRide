package com.ecoride.service;

import com.ecoride.dao.UserDao;
import com.ecoride.exception.UnauthorizedRideOperationException;
import com.ecoride.model.Faculty;
import com.ecoride.model.Student;
import com.ecoride.model.User;
import com.ecoride.utility.AuthTokenManager;
import com.ecoride.utility.PasswordHasher;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Demonstrates Runtime Polymorphism: holds Student or Faculty instances
 * behind parent User references and invokes overridden validation and role summary methods.
 */
@Service
public class AuthService {

    private final UserDao userDao;
    private final PasswordHasher passwordHasher;
    private final AuthTokenManager tokenManager;

    public AuthService(UserDao userDao, PasswordHasher passwordHasher, AuthTokenManager tokenManager) {
        this.userDao = userDao;
        this.passwordHasher = passwordHasher;
        this.tokenManager = tokenManager;
    }

    public Map<String, Object> register(String name, String email, String rawPassword, String phoneNumber,
                                        String department, String role, String institutionalId,
                                        Integer semester, String zoneOrOffice, String designation) {
        if (userDao.findByEmail(email).isPresent()) {
            throw new IllegalArgumentException("An account with this college email already exists.");
        }

        String hash = passwordHasher.hash(rawPassword);
        User newUser; // Parent reference for runtime polymorphism

        if ("FACULTY".equalsIgnoreCase(role)) {
            newUser = new Faculty(null, name, email, hash, phoneNumber, department,
                    institutionalId, designation, zoneOrOffice);
        } else {
            int sem = semester != null && semester > 0 ? semester : 1;
            newUser = new Student(null, name, email, hash, phoneNumber, department,
                    institutionalId, sem, zoneOrOffice);
        }

        // Polymorphic dispatch: validates USN for Student or Faculty ID for Faculty
        if (!newUser.validateInstitutionalId()) {
            throw new IllegalArgumentException("Invalid institutional identifier or college email format.");
        }

        User saved = userDao.createUser(newUser);
        String token = tokenManager.issueToken(saved);
        return buildAuthPayload(saved, token);
    }

    public Map<String, Object> login(String email, String rawPassword) {
        User user = userDao.findByEmail(email)
                .orElseThrow(() -> new UnauthorizedRideOperationException("Invalid email or password."));
        if (!user.isActive()) {
            throw new UnauthorizedRideOperationException("This account has been deactivated by campus administration.");
        }
        if (!passwordHasher.matches(rawPassword, user.getPasswordHash())) {
            throw new UnauthorizedRideOperationException("Invalid email or password.");
        }
        String token = tokenManager.issueToken(user);
        return buildAuthPayload(user, token);
    }

    public User getProfile(Long userId) {
        return userDao.findById(userId);
    }

    public Map<String, Object> updateProfile(Long userId, String name, String phoneNumber, String department,
                                             String institutionalId, String zoneOrOffice,
                                             String designation, Integer semester) {
        User updated = userDao.updateProfile(userId, name, phoneNumber, department,
                institutionalId, zoneOrOffice, designation, semester);
        return toSafeUserMap(updated);
    }

    public Map<String, Object> buildAuthPayload(User user, String token) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("token", token);
        payload.put("user", toSafeUserMap(user));
        return payload;
    }

    public Map<String, Object> toSafeUserMap(User user) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("userId", user.getUserId());
        dto.put("name", user.getName());
        dto.put("email", user.getEmail());
        dto.put("phoneNumber", user.getPhoneNumber());
        dto.put("department", user.getDepartment());
        dto.put("role", user.getRole());
        dto.put("active", user.isActive());
        // Runtime polymorphism invocations
        dto.put("roleSummary", user.getRoleSummary());
        dto.put("priorityScore", user.getPriorityScore());
        dto.put("maxMonthlyAllowance", user.getMaxMonthlyBookingAllowance());

        if (user instanceof Student st) {
            dto.put("usn", st.getUsn());
            dto.put("semester", st.getSemester());
            dto.put("residentialZone", st.getResidentialZone());
        } else if (user instanceof Faculty fac) {
            dto.put("facultyId", fac.getFacultyId());
            dto.put("designation", fac.getDesignation());
            dto.put("officeBlock", fac.getOfficeBlock());
        }
        return dto;
    }
}
