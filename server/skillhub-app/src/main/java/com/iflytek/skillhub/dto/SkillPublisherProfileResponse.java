package com.iflytek.skillhub.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/** Personal directory fields for an authenticated viewer of the publisher's skill. */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record SkillPublisherProfileResponse(
        String displayName, String avatarUrl, String email, String company,
        String department, List<String> departmentPaths, String employeeNumber,
        String jobTitle, String jobLevel, String hireDate, String jobDescription,
        String bio, String gender, String phone, String birthday, String ethnicity,
        String username, List<String> platformRoles) {
}
