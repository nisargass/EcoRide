package com.ecoride.dao;

import com.ecoride.exception.UserNotFoundException;
import com.ecoride.model.Faculty;
import com.ecoride.model.Student;
import com.ecoride.model.User;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
public class UserDao {

    private final JdbcTemplate jdbcTemplate;

    public UserDao(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional
    public User createUser(User user) {
        String insertUserSql = """
                INSERT INTO users (name, email, password_hash, phone_number, department, role, active)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """;
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(insertUserSql, Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, user.getName());
            ps.setString(2, user.getEmail().toLowerCase().trim());
            ps.setString(3, user.getPasswordHash());
            ps.setString(4, user.getPhoneNumber());
            ps.setString(5, user.getDepartment());
            ps.setString(6, user.getRole());
            ps.setBoolean(7, user.isActive());
            return ps;
        }, keyHolder);

        Number generatedId = keyHolder.getKey();
        if (generatedId == null) {
            throw new IllegalStateException("Failed to retrieve generated user_id.");
        }
        user.setUserId(generatedId.longValue());

        if (user instanceof Student student) {
            jdbcTemplate.update(
                    "INSERT INTO student_details (user_id, usn, semester, residential_zone) VALUES (?, ?, ?, ?)",
                    student.getUserId(), student.getUsn(), student.getSemester(),
                    student.getResidentialZone() != null ? student.getResidentialZone() : "Campus Zone");
        } else if (user instanceof Faculty faculty) {
            jdbcTemplate.update(
                    "INSERT INTO faculty_details (user_id, faculty_id, designation, office_block) VALUES (?, ?, ?, ?)",
                    faculty.getUserId(), faculty.getFacultyId(),
                    faculty.getDesignation() != null ? faculty.getDesignation() : "Faculty Member",
                    faculty.getOfficeBlock() != null ? faculty.getOfficeBlock() : "Main Academic Block");
        }
        return findById(user.getUserId());
    }

    public Optional<User> findByEmail(String email) {
        String sql = baseUserSelect() + " WHERE LOWER(u.email) = LOWER(?)";
        List<User> list = jdbcTemplate.query(sql, (rs, rowNum) -> mapUserRow(rs), email);
        return list.stream().findFirst();
    }

    public User findById(Long userId) {
        String sql = baseUserSelect() + " WHERE u.user_id = ?";
        List<User> list = jdbcTemplate.query(sql, (rs, rowNum) -> mapUserRow(rs), userId);
        return list.stream().findFirst()
                .orElseThrow(() -> new UserNotFoundException("User not found with id: " + userId));
    }

    public List<User> findAll() {
        String sql = baseUserSelect() + " ORDER BY u.created_at DESC";
        return jdbcTemplate.query(sql, (rs, rowNum) -> mapUserRow(rs));
    }

    /**
     * Populates a HashMap<Long, User> for O(1) user lookup during ride enrichment.
     */
    public Map<Long, User> findAllAsMap() {
        Map<Long, User> map = new HashMap<>();
        for (User u : findAll()) {
            map.put(u.getUserId(), u);
        }
        return map;
    }

    @Transactional
    public User updateProfile(Long userId, String name, String phoneNumber, String department,
                              String usnOrFacultyId, String zoneOrOffice, String designation, Integer semester) {
        int updated = jdbcTemplate.update(
                "UPDATE users SET name = ?, phone_number = ?, department = ? WHERE user_id = ?",
                name, phoneNumber, department, userId);
        if (updated == 0) {
            throw new UserNotFoundException("User not found with id: " + userId);
        }
        User current = findById(userId);
        if (current instanceof Student) {
            jdbcTemplate.update(
                    "UPDATE student_details SET usn = COALESCE(?, usn), semester = COALESCE(?, semester), residential_zone = COALESCE(?, residential_zone) WHERE user_id = ?",
                    usnOrFacultyId, semester, zoneOrOffice, userId);
        } else if (current instanceof Faculty) {
            jdbcTemplate.update(
                    "UPDATE faculty_details SET faculty_id = COALESCE(?, faculty_id), designation = COALESCE(?, designation), office_block = COALESCE(?, office_block) WHERE user_id = ?",
                    usnOrFacultyId, designation, zoneOrOffice, userId);
        }
        return findById(userId);
    }

    public int countUsers() {
        Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM users WHERE active = TRUE", Integer.class);
        return count != null ? count : 0;
    }

    public void setUserActiveStatus(Long userId, boolean active) {
        int rows = jdbcTemplate.update("UPDATE users SET active = ? WHERE user_id = ?", active, userId);
        if (rows == 0) {
            throw new UserNotFoundException("User not found with id: " + userId);
        }
    }

    private String baseUserSelect() {
        return """
                SELECT u.user_id, u.name, u.email, u.password_hash, u.phone_number, u.department, u.role, u.active, u.created_at,
                       s.usn, s.semester, s.residential_zone,
                       f.faculty_id, f.designation, f.office_block
                FROM users u
                LEFT JOIN student_details s ON u.user_id = s.user_id
                LEFT JOIN faculty_details f ON u.user_id = f.user_id
                """;
    }

    private User mapUserRow(ResultSet rs) throws SQLException {
        String role = rs.getString("role");
        User user;
        if ("STUDENT".equalsIgnoreCase(role)) {
            Student st = new Student();
            st.setUsn(rs.getString("usn"));
            st.setSemester(rs.getInt("semester"));
            st.setResidentialZone(rs.getString("residential_zone"));
            user = st;
        } else if ("FACULTY".equalsIgnoreCase(role)) {
            Faculty fac = new Faculty();
            fac.setFacultyId(rs.getString("faculty_id"));
            fac.setDesignation(rs.getString("designation"));
            fac.setOfficeBlock(rs.getString("office_block"));
            user = fac;
        } else {
            user = new User();
        }
        user.setUserId(rs.getLong("user_id"));
        user.setName(rs.getString("name"));
        user.setEmail(rs.getString("email"));
        user.setPasswordHash(rs.getString("password_hash"));
        user.setPhoneNumber(rs.getString("phone_number"));
        user.setDepartment(rs.getString("department"));
        user.setRole(role);
        user.setActive(rs.getBoolean("active"));
        if (rs.getTimestamp("created_at") != null) {
            user.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
        }
        return user;
    }
}
