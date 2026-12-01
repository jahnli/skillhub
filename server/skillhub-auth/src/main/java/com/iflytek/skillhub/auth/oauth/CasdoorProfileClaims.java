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

    public static void applyTo(UserAccount user, Map<String, Object> claims) {
        Map<?, ?> properties = claims.get("properties") instanceof Map<?, ?> nested ? nested : Map.of();
        String displayName = text(claims, "displayName", "name");
        if (displayName != null) user.setDisplayName(displayName);
        String avatar = text(claims, "avatar", "picture", "avatar_url");
        if (avatar != null) user.setAvatarUrl(avatar);
        user.updateEmployeeProfile(text(claims, "affiliation"), text(properties, "department"),
                text(properties, "job_number"), text(properties, "job_type"), text(claims, "phone", "phone_number"));

        Map<String, Object> fields = new LinkedHashMap<>();
        // OIDC name is the display name. Raw Casdoor objects instead carry displayName and name.
        String username = text(claims, "preferred_username");
        if (username == null && text(claims, "displayName") != null) username = text(claims, "name");
        fields.put("username", username);
        // The directory address is for self-profile display; account email requires verification.
        fields.put("companyEmail", text(claims, "email"));
        fields.put("departmentValue", departmentValue(properties.get("department_value")));
        fields.put("jobLevel", text(properties, "job_level"));
        fields.put("hireDate", text(properties, "job_date"));
        fields.put("jobDescription", text(properties, "job_description"));
        fields.put("ethnicity", text(properties, "ethnicity"));
        fields.put("externalUserId", externalId(properties, claims, "user_id", "userId"));
        fields.put("openId", externalId(properties, claims, "open_id", "openId"));
        fields.put("birthday", text(claims, "birthday", "birthdate"));
        fields.put("givenName", text(claims, "firstName", "given_name"));
        fields.put("familyName", text(claims, "lastName", "family_name"));
        fields.put("language", text(claims, "language", "locale"));
        fields.put("homepage", text(claims, "homepage", "website"));
        for (String key : List.of("bio", "gender", "education", "title", "avatarCover", "signupApplication",
                "registerType", "registerSource", "id", "type", "tag")) {
            fields.put(key, text(claims, key));
        }
        if (claims.get("groups") instanceof List<?> groups && groups.stream().allMatch(String.class::isInstance)) {
            fields.put("groups", List.copyOf(groups));
        }
        fields.values().removeIf(java.util.Objects::isNull);
        user.updateCasdoorProfile(fields);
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
