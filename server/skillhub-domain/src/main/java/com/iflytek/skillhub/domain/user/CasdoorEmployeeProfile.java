package com.iflytek.skillhub.domain.user;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.util.List;
import java.util.Map;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Dedicated account columns for the optional Casdoor profile attributes. */
@Embeddable
@JsonInclude(JsonInclude.Include.NON_NULL)
record CasdoorEmployeeProfile(
        @Column(name = "casdoor_username", columnDefinition = "text") String username,
        @Column(name = "casdoor_job_level", columnDefinition = "text") String jobLevel,
        @Column(name = "casdoor_hire_date", columnDefinition = "text") String hireDate,
        @Column(name = "casdoor_job_description", columnDefinition = "text") String jobDescription,
        @Column(name = "casdoor_external_user_id", columnDefinition = "text") String externalUserId,
        @Column(name = "casdoor_open_id", columnDefinition = "text") String openId,
        @Column(name = "casdoor_bio", columnDefinition = "text") String bio,
        @Column(name = "casdoor_gender", columnDefinition = "text") String gender,
        @Column(name = "casdoor_birthday", columnDefinition = "text") String birthday,
        @Column(name = "casdoor_ethnicity", columnDefinition = "text") String ethnicity,
        @Column(name = "casdoor_given_name", columnDefinition = "text") String givenName,
        @Column(name = "casdoor_family_name", columnDefinition = "text") String familyName,
        @Column(name = "casdoor_education", columnDefinition = "text") String education,
        @Column(name = "casdoor_language", columnDefinition = "text") String language,
        @Column(name = "casdoor_title", columnDefinition = "text") String title,
        @Column(name = "casdoor_homepage", columnDefinition = "text") String homepage,
        @Column(name = "casdoor_avatar_cover", columnDefinition = "text") String avatarCover,
        @Column(name = "casdoor_signup_application", columnDefinition = "text") String signupApplication,
        @Column(name = "casdoor_register_type", columnDefinition = "text") String registerType,
        @Column(name = "casdoor_register_source", columnDefinition = "text") String registerSource,
        @Column(name = "casdoor_id", columnDefinition = "text") String id,
        @Column(name = "casdoor_type", columnDefinition = "text") String type,
        @Column(name = "casdoor_tag", columnDefinition = "text") String tag,
        @JdbcTypeCode(SqlTypes.ARRAY) @Column(name = "casdoor_groups", columnDefinition = "text array") List<String> groups,
        @JdbcTypeCode(SqlTypes.JSON) @Column(name = "casdoor_department_value", columnDefinition = "jsonb") JsonNode departmentValue
) {
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final TypeReference<Map<String, Object>> FIELDS = new TypeReference<>() {};

    CasdoorEmployeeProfile {
        if (departmentValue != null && departmentValue.isNull()) departmentValue = null;
    }

    static CasdoorEmployeeProfile fromFields(Map<String, Object> fields) {
        return MAPPER.convertValue(fields, CasdoorEmployeeProfile.class);
    }

    Map<String, Object> toFields() {
        return MAPPER.convertValue(this, FIELDS);
    }
}
