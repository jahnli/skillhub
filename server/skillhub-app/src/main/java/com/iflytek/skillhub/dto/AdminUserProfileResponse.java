package com.iflytek.skillhub.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.iflytek.skillhub.domain.user.UserAccount;
import java.util.List;
import java.util.Set;

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record AdminUserProfileResponse(
        String company, List<String> departmentPaths, String employeeNumber, String jobTitle,
        String jobDescription, String bio, String gender, String phone, String birthday, String ethnicity,
        String coverUrl, String location, String feishuOpenId) {
    public static AdminUserProfileResponse from(UserAccount account, Set<String> viewerRoles) {
        var profile = account.getCasdoorProfile();
        boolean privileged = viewerRoles.contains("SUPER_ADMIN");
        boolean canViewLocation = privileged || viewerRoles.contains("USER_ADMIN");
        return new AdminUserProfileResponse(account.getCompany(), account.employmentDepartmentPaths(),
                account.getEmployeeNumber(), account.getJobTitle(), (String) profile.get("jobDescription"),
                (String) profile.get("bio"), (String) profile.get("gender"), privileged ? account.getPhone() : null,
                privileged ? (String) profile.get("birthday") : null, privileged ? (String) profile.get("ethnicity") : null,
                (String) profile.get("coverUrl"), canViewLocation ? (String) profile.get("location") : null,
                AvatarContact.feishuOpenId(profile));
    }
}
