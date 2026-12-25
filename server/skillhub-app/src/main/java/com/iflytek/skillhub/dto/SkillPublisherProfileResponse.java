package com.iflytek.skillhub.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.iflytek.skillhub.auth.rbac.PlatformRoleDefaults;
import com.iflytek.skillhub.domain.user.UserAccount;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Directory allowlist shared by publisher and liker cards for authenticated skill viewers. */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record SkillPublisherProfileResponse(
        String displayName, String avatarUrl, String email, String company,
        String department, List<String> departmentPaths, String employeeNumber,
        String jobTitle, String jobLevel, String hireDate, String jobDescription,
        String bio, String gender, String phone, String birthday, String ethnicity,
        String username, List<String> platformRoles, String feishuOpenId) {
    public static SkillPublisherProfileResponse fromAccount(UserAccount account, String username,
            Set<String> roles, boolean superAdminViewer) {
        var profile = account.getCasdoorProfile();
        return new SkillPublisherProfileResponse(account.getDisplayName(), account.getAvatarUrl(),
                account.getEmail(), account.getCompany(), account.getDepartment(),
                account.employmentDepartmentPaths(), account.getEmployeeNumber(), account.getJobTitle(),
                account.getJobLevel(), superAdminViewer ? account.getHireDate() : null, text(profile, "jobDescription"),
                text(profile, "bio"), text(profile, "gender"), superAdminViewer ? account.getPhone() : null,
                superAdminViewer ? text(profile, "birthday") : null, text(profile, "ethnicity"), username,
                PlatformRoleDefaults.withDefaultUserRole(roles).stream().sorted().toList(),
                AvatarContact.feishuOpenId(profile));
    }

    private static String text(Map<String, Object> profile, String field) {
        return profile.get(field) instanceof String value ? value : null;
    }
}
