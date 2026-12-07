package com.ecoride.model;

/**
 * Faculty subclass extending User with facultyId, designation, and officeBlock.
 */
public class Faculty extends User {
    private String facultyId;
    private String designation;
    private String officeBlock;

    public Faculty() {
        super();
        setRole("FACULTY");
    }

    public Faculty(Long userId, String name, String email, String passwordHash,
                   String phoneNumber, String department, String facultyId, String designation, String officeBlock) {
        super(userId, name, email, passwordHash, phoneNumber, department, "FACULTY");
        this.facultyId = facultyId;
        this.designation = designation;
        this.officeBlock = officeBlock;
    }

    @Override
    public int getMaxMonthlyBookingAllowance() {
        return 60;
    }

    @Override
    public int getPriorityScore() {
        return 70; // Faculty schedule coordination weight
    }

    @Override
    public String getRoleSummary() {
        return (designation != null ? designation : "Faculty") + " · ID "
                + (facultyId != null ? facultyId : "Pending") + " · " + getDepartment();
    }

    @Override
    public boolean validateInstitutionalId() {
        return super.validateInstitutionalId()
                && facultyId != null
                && facultyId.trim().length() >= 4
                && facultyId.trim().matches("^[A-Za-z0-9-]+$");
    }

    public String getFacultyId() { return facultyId; }
    public void setFacultyId(String facultyId) { this.facultyId = facultyId; }

    public String getDesignation() { return designation; }
    public void setDesignation(String designation) { this.designation = designation; }

    public String getOfficeBlock() { return officeBlock; }
    public void setOfficeBlock(String officeBlock) { this.officeBlock = officeBlock; }
}
