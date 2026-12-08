package com.iflytek.skillhub.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record AdminUserProfileResponse(
        String company, List<String> departmentPaths, String employeeNumber, String jobTitle,
        String jobDescription, String bio, String gender, String phone, String birthday, String ethnicity,
        String coverUrl, String location) {
}
