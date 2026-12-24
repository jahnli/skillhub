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
        @Column(name = "job_level", columnDefinition = "text") String jobLevel,
        @Column(name = "hire_date", columnDefinition = "text") String hireDate,
        @Column(name = "job_description", columnDefinition = "text") String jobDescription,
        @Column(name = "external_user_id", columnDefinition = "text") String externalUserId,
        @Column(name = "open_id", columnDefinition = "text") String openId,
        @Column(name = "employee_cover_url", columnDefinition = "text") String coverUrl,
        @Column(name = "employee_location", columnDefinition = "text") String location,
        @Column(name = "bio", columnDefinition = "text") String bio,
        @Column(name = "gender", columnDefinition = "text") String gender,
        @Column(name = "birthday", columnDefinition = "text") String birthday,
        @Column(name = "ethnicity", columnDefinition = "text") String ethnicity,
        @Column(name = "oidc_id", columnDefinition = "text") String id,
        @JdbcTypeCode(SqlTypes.JSON) @Column(name = "department_value", columnDefinition = "jsonb") JsonNode departmentValue
) {
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final TypeReference<Map<String, Object>> FIELDS = new TypeReference<>() {};

    CasdoorEmployeeProfile {
        if (departmentValue != null && departmentValue.isNull()) departmentValue = null;
    }

    List<String> departmentPaths() {
        return CasdoorDepartmentPaths.read(departmentValue).stream()
                .filter(path -> !path.isEmpty()).map(path -> String.join(" / ", path)).distinct().toList();
    }

    static CasdoorEmployeeProfile fromFields(Map<String, Object> fields) {
        return MAPPER.convertValue(fields, CasdoorEmployeeProfile.class);
    }

    Map<String, Object> toFields() {
        return MAPPER.convertValue(this, FIELDS);
    }
}
