package com.iflytek.skillhub.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.auth.repository.UserRoleBindingRepository;
import com.iflytek.skillhub.auth.session.PlatformSessionService;
import com.iflytek.skillhub.domain.user.ProfileChangeRequest;
import com.iflytek.skillhub.domain.audit.AuditLogService;
import com.iflytek.skillhub.domain.namespace.NamespaceMemberRepository;
import com.iflytek.skillhub.domain.user.ProfileChangeRequestRepository;
import com.iflytek.skillhub.domain.user.ProfileChangeStatus;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.security.AuthFailureThrottleService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Integration tests for {@link UserProfileController}.
 * Uses MockMvc with Spring Security context to test the full HTTP flow.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
    "spring.security.oauth2.client.registration.github.client-name=GitHub",
    "spring.security.oauth2.client.registration.gitee.client-id=placeholder",
    "spring.security.oauth2.client.registration.gitee.client-secret=placeholder",
    "spring.security.oauth2.client.registration.gitee.provider=gitee",
    "spring.security.oauth2.client.registration.gitee.authorization-grant-type=authorization_code",
    "spring.security.oauth2.client.registration.gitee.redirect-uri={baseUrl}/login/oauth2/code/{registrationId}",
    "spring.security.oauth2.client.registration.gitee.scope=user_info",
    "spring.security.oauth2.client.registration.gitee.client-name=Gitee",
    "spring.security.oauth2.client.provider.gitee.authorization-uri=https://gitee.com/oauth/authorize",
    "spring.security.oauth2.client.provider.gitee.token-uri=https://gitee.com/oauth/token",
    "spring.security.oauth2.client.provider.gitee.user-info-uri=https://gitee.com/api/v5/user",
    "spring.security.oauth2.client.provider.gitee.user-name-attribute=id",
    "skillhub.profile.moderation.machine-review=false",
    "skillhub.profile.moderation.human-review=false"
})
class UserProfileControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private NamespaceMemberRepository namespaceMemberRepository;

    @MockitoBean
    private AuthFailureThrottleService authFailureThrottleService;

    @MockitoBean
    private UserAccountRepository userAccountRepository;

    @MockitoBean
    private UserRoleBindingRepository userRoleBindingRepository;

    @MockitoBean
    private ProfileChangeRequestRepository changeRequestRepository;

    @MockitoBean
    private PlatformSessionService platformSessionService;

    @MockitoBean
    private AuditLogService auditLogService;
    // -- Helper --

    private PlatformPrincipal testPrincipal() {
        return new PlatformPrincipal(
                "user-1", "OldName", "user@example.com",
                "https://example.com/avatar.png", "github", Set.of("USER"));
    }

    private UsernamePasswordAuthenticationToken testAuth(PlatformPrincipal principal) {
        return new UsernamePasswordAuthenticationToken(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER")));
    }

    // ===== AC-S-001: Unauthorized access to PATCH =====

    @Test
    void removedUpdateProfile_unauthenticated_shouldReturn401() throws Exception {
        mockMvc.perform(patch("/api/v1/user/profile")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\":\"NewName\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void removedUpdateProfile_authenticated_shouldReturn405WithoutChanges() throws Exception {
        mockMvc.perform(patch("/api/v1/user/profile")
                        .with(authentication(testAuth(testPrincipal())))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\":\"NewName\"}"))
                .andExpect(status().isMethodNotAllowed());

        verify(userAccountRepository, never()).save(any(UserAccount.class));
        verifyNoInteractions(changeRequestRepository, auditLogService, platformSessionService);
    }

    @Test
    void openApi_exposesProfileQueryWithoutUpdateContract() throws Exception {
        byte[] bytes = mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        var document = objectMapper.readTree(bytes);
        var profile = document.path("paths").path("/api/v1/user/profile");
        assertThat(profile.has("get")).isTrue();
        assertThat(profile.has("patch")).isFalse();
        var schemas = document.path("components").path("schemas");
        assertThat(schemas.at("/UserProfileResponse/properties/casdoorProfile/additionalProperties").asBoolean()).isTrue();
        assertThat(schemas.at("/UserProfileResponse/properties/preferredLanguage/type").asText()).isEqualTo("string");
        for (String name : List.of("UpdateProfileRequest", "UpdateProfileResponse", "ProfileUpdateStatus")) {
            assertThat(schemas.has(name)).as(name).isFalse();
        }

        // Same optional schema export used by NotificationEmailOpenApiIntegrationTest.
        String output = System.getProperty("skillhub.test.openapi-output");
        if (output != null && !output.isBlank()) {
            Path target = Path.of(output);
            if (target.getParent() != null) {
                Files.createDirectories(target.getParent());
            }
            Files.write(target, bytes);
        }
    }

    // ===== AC-S-002: Unauthorized access to GET =====

    @Test
    void getProfile_unauthenticated_shouldReturn401() throws Exception {
        mockMvc.perform(get("/api/v1/user/profile"))
                .andExpect(status().isUnauthorized());
    }

    // ===== AC-P-006: GET profile with no pending changes =====

    @Test
    void getProfile_noPendingChanges_shouldReturnCurrentValues() throws Exception {
        var principal = testPrincipal();
        var user = new UserAccount("user-1", "CurrentName", "user@example.com", "https://example.com/avatar.png");

        org.springframework.test.util.ReflectionTestUtils.setField(user, "preferredLanguage", "zh-CN");
        user.updateEmployeeProfile("Example", "Research", "00123", "Engineer", "+86-123");
        user.updateCasdoorProfile(Map.of("location", "Beijing", "bio", "Example bio", "jobLevel", "L2", "departmentValue", List.of(Map.of("department_id", "dept"))));
        given(userAccountRepository.findById("user-1")).willReturn(Optional.of(user));
        given(changeRequestRepository.findFirstByUserIdAndStatusInOrderByCreatedAtDesc(
                "user-1",
                List.of(ProfileChangeStatus.PENDING, ProfileChangeStatus.REJECTED)))
                .willReturn(Optional.empty());

        mockMvc.perform(get("/api/v1/user/profile")
                        .with(authentication(testAuth(principal))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.displayName").value("CurrentName"))
                .andExpect(jsonPath("$.data.email").value("user@example.com"))
                .andExpect(jsonPath("$.data.company").value("Example"))
                .andExpect(jsonPath("$.data.department").value("Research"))
                .andExpect(jsonPath("$.data.employeeNumber").value("00123"))
                .andExpect(jsonPath("$.data.jobTitle").value("Engineer"))
                .andExpect(jsonPath("$.data.phone").value("+86-123"))
                .andExpect(jsonPath("$.data.preferredLanguage").value("zh-CN"))
                .andExpect(jsonPath("$.data.casdoorProfile.location").value("Beijing"))
                .andExpect(jsonPath("$.data.casdoorProfile.bio").value("Example bio"))
                .andExpect(jsonPath("$.data.casdoorProfile.jobLevel").value("L2"))
                .andExpect(jsonPath("$.data.casdoorProfile.departmentValue[0].department_id").value("dept"))
                .andExpect(jsonPath("$.data.fieldPolicies.displayName.editable").value(false))
                .andExpect(jsonPath("$.data.fieldPolicies.displayName.requiresReview").value(false))
                .andExpect(jsonPath("$.data.pendingChanges").isEmpty());
    }

    @Test
    void getProfile_pendingChanges_shouldReturnLatestPrivateValues() throws Exception {
        var principal = testPrincipal();
        var user = new UserAccount("user-1", "CurrentName", "user@example.com", "https://example.com/avatar.png");
        var request = new ProfileChangeRequest(
                "user-1",
                "{\"displayName\":\"NewName\",\"avatarUrl\":\"https://example.com/new-avatar.png\"}",
                "{\"displayName\":\"CurrentName\",\"avatarUrl\":\"https://example.com/avatar.png\"}",
                ProfileChangeStatus.PENDING,
                "PASS",
                null
        );

        given(userAccountRepository.findById("user-1")).willReturn(Optional.of(user));
        given(changeRequestRepository.findFirstByUserIdAndStatusInOrderByCreatedAtDesc(
                "user-1",
                List.of(ProfileChangeStatus.PENDING, ProfileChangeStatus.REJECTED)))
                .willReturn(Optional.of(request));

        mockMvc.perform(get("/api/v1/user/profile")
                        .with(authentication(testAuth(principal))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.displayName").value("NewName"))
                .andExpect(jsonPath("$.data.avatarUrl").value("https://example.com/new-avatar.png"))
                .andExpect(jsonPath("$.data.pendingChanges.status").value("PENDING"))
                .andExpect(jsonPath("$.data.pendingChanges.changes.displayName").value("NewName"));
    }

}
