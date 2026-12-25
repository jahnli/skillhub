package com.iflytek.skillhub.auth.oauth;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.iflytek.skillhub.domain.user.UserAccount;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Only employee profile fields released by Casdoor may be copied to the self profile. */
public final class CasdoorProfileClaims {
    private static final ObjectMapper JSON = new ObjectMapper().enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);

    private CasdoorProfileClaims() {}

    /** Pending registrations need their directory evidence when approved without another login. */
    public static void applyPendingDepartment(UserAccount user, Map<String, Object> claims) {
        if (!(claims.get("properties") instanceof Map<?, ?> properties)) return;
        user.updateEmployeeProfile(null, text(properties, "department"), null, null, null);
        Object value = departmentValue(properties.get("department_value"));
        if (value != null) user.updateCasdoorProfile(Map.of("departmentValue", value));
    }

    public static void applyTo(UserAccount user, Map<String, Object> claims) {
        Map<?, ?> properties = claims.get("properties") instanceof Map<?, ?> nested ? nested : Map.of();
        String displayName = text(claims, "displayName", "name");
        if (displayName != null) user.setDisplayName(displayName);
        String avatar = text(claims, "avatar", "picture", "avatar_url");
        if (avatar != null) user.setAvatarUrl(avatar);
        user.updateEmployeeProfile(text(claims, "affiliation"), text(properties, "department"),
                text(properties, "job_number"), text(properties, "job_type"), text(claims, "phone", "phone_number"));

        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("departmentValue", departmentValue(properties.get("department_value")));
        fields.put("jobLevel", text(properties, "job_level"));
        fields.put("hireDate", text(properties, "job_date"));
        fields.put("jobDescription", text(properties, "job_description"));
        fields.put("ethnicity", text(properties, "ethnicity"));
        fields.put("externalUserId", externalId(properties, claims, "user_id", "userId"));
        fields.put("openId", externalId(properties, claims, "open_id", "openId"));
        fields.put("birthday", text(claims, "birthday", "birthdate"));
        fields.put("location", location(claims));
        fields.put("coverUrl", coverUrl(claims));
        fields.put("bio", text(claims, "bio"));
        fields.put("gender", text(claims, "gender"));
        fields.put("id", text(claims, "id"));
        fields.values().removeIf(java.util.Objects::isNull);
        user.updateCasdoorProfile(fields);
    }

    static String coverUrl(Map<String, Object> claims) {
        // Casdoor JWT-Custom can release Properties.coverUrl as a top-level claim.
        String cover = text(claims, "coverUrl");
        return cover == null && claims.get("properties") instanceof Map<?, ?> properties
                ? text(properties, "coverUrl") : cover;
    }

    static String location(Map<String, Object> claims) {
        String location = text(claims, "location");
        if (location == null && claims.get("address") instanceof Map<?, ?> address) {
            return text(address, "locality");
        }
        return location;
    }

    private static String externalId(Map<?, ?> properties, Map<?, ?> claims, String... keys) {
        String id = text(properties, keys);
        return id != null ? id : text(claims, keys);
    }

    private static Object departmentValue(Object value) {
        if (value instanceof String json) {
            try {
                value = JSON.readValue(json, Object.class);
            } catch (JsonProcessingException ignored) {
                // A malformed optional field must not prevent login or erase the previous hierarchy.
                return null;
            }
        }
        return value instanceof Map<?, ?> || value instanceof List<?> ? value : null;
    }

    private static String text(Map<?, ?> source, String... keys) {
        for (String key : keys) {
            if (source.get(key) instanceof String value && !value.isBlank()) return value.strip();
        }
        return null;
    }
}
