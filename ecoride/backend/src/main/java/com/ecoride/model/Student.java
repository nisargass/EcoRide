package com.ecoride.model;

/**
 * Student subclass extending User with USN, semester, and residential zone.
 */
public class Student extends User {
    private String usn;
    private int semester;
    private String residentialZone;

    public Student() {
        super();
        setRole("STUDENT");
    }

    public Student(Long userId, String name, String email, String passwordHash,
                   String phoneNumber, String department, String usn, int semester, String residentialZone) {
        super(userId, name, email, passwordHash, phoneNumber, department, "STUDENT");
        this.usn = usn;
        this.semester = semester;
        this.residentialZone = residentialZone;
    }

    @Override
    public int getMaxMonthlyBookingAllowance() {
        return 45; // Higher daily student commute allowance
    }

    @Override
    public int getPriorityScore() {
        // Senior semester students commuting from distant zones receive balanced priority
        return 55 + Math.min(semester, 8);
    }

    @Override
    public String getRoleSummary() {
        return "Student · USN " + (usn != null ? usn : "Unverified") + " · Sem " + semester + " (" + getDepartment() + ")";
    }

    @Override
    public boolean validateInstitutionalId() {
        return super.validateInstitutionalId()
                && usn != null
                && usn.trim().length() >= 6
                && usn.trim().matches("^[A-Za-z0-9-]+$");
    }

    public String getUsn() { return usn; }
    public void setUsn(String usn) { this.usn = usn; }

    public int getSemester() { return semester; }
    public void setSemester(int semester) { this.semester = semester; }

    public String getResidentialZone() { return residentialZone; }
    public void setResidentialZone(String residentialZone) { this.residentialZone = residentialZone; }
}
