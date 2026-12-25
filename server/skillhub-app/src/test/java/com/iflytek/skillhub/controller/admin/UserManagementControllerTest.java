package com.iflytek.skillhub.controller.admin;

import com.iflytek.skillhub.TestRedisConfig;
import com.iflytek.skillhub.auth.local.PasswordResetService;
import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.auth.device.DeviceAuthService;
import com.iflytek.skillhub.domain.namespace.NamespaceMemberRepository;
import com.iflytek.skillhub.dto.AdminUserMutationResponse;
import com.iflytek.skillhub.dto.AdminUserSummaryResponse;
import com.iflytek.skillhub.dto.PageResponse;
import com.iflytek.skillhub.service.AdminUserAppService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestRedisConfig.class)
class UserManagementControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private NamespaceMemberRepository namespaceMemberRepository;

    @MockitoBean
    private DeviceAuthService deviceAuthService;

    @MockitoBean
    private AdminUserAppService adminUserAppService;

    @MockitoBean
    private PasswordResetService passwordResetService;

    @Test
    void listUsers_unauthenticated_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/admin/users"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.code").value(401));
    }

    @Test
    void listUsers_withUserAdminRole_returns200() throws Exception {
        PlatformPrincipal principal = new PlatformPrincipal(
            "user-42", "admin", "admin@example.com", "", "github", Set.of("USER_ADMIN")
        );
        var auth = new UsernamePasswordAuthenticationToken(
            principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER_ADMIN"))
        );

        when(adminUserAppService.listUsers(null, null, null, 0, 20, principal.platformRoles()))
                .thenReturn(new PageResponse<>(
                        List.of(new AdminUserSummaryResponse(
                                "user-1",
                                "alice",
                                "/avatars/alice.png",
                                "alice@example.com",
                                "ACTIVE",
                                List.of("AUDITOR"),
                                Instant.parse("2026-03-13T09:00:00Z"),
                                Instant.parse("2026-04-01T10:00:00Z"), "Engineering", "P4", "2025-02-01",
                                new com.iflytek.skillhub.dto.AdminUserProfileResponse("Example Co", List.of("Engineering"),
                                        "001", null, null, null, null, null, null, null, "/covers/alice.png", "Hangzhou", "ou_alice"), 7L, new com.iflytek.skillhub.dto.AdminUserStatisticsResponse(3, 5, 120, Instant.parse("2026-12-01T10:00:00Z"), 2, 4, 6, 8, 1))),
                        1,
                        0,
                        20));

        mockMvc.perform(get("/api/v1/admin/users").with(authentication(auth)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value(0))
            .andExpect(jsonPath("$.data.items").isArray())
            .andExpect(jsonPath("$.data.total").value(1))
            .andExpect(jsonPath("$.data.items[0].skillCount").value(7))
            .andExpect(jsonPath("$.data.items[0].profile.feishuOpenId").value("ou_alice"))
            .andExpect(jsonPath("$.data.items[0].statistics.publishedSkillCount").value(3))
            .andExpect(jsonPath("$.data.items[0].statistics.receivedLikeCount").value(5))
            .andExpect(jsonPath("$.data.items[0].statistics.downloadCount").value(120))
            .andExpect(jsonPath("$.data.items[0].statistics.receivedStarCount").value(2))
            .andExpect(jsonPath("$.data.items[0].statistics.receivedSubscriptionCount").value(4))
            .andExpect(jsonPath("$.data.items[0].statistics.recentVersionCount").value(6))
            .andExpect(jsonPath("$.data.items[0].statistics.createdSuiteCount").value(8))
            .andExpect(jsonPath("$.data.items[0].statistics.pendingReviewCount").value(1))
            .andExpect(jsonPath("$.data.items[0].statistics.lastPublishedAt").value("2026-12-01T10:00:00Z"))
            .andExpect(jsonPath("$.data.items[0].id").value("user-1"))
            .andExpect(jsonPath("$.data.items[0].email").value("alice@example.com"))
            .andExpect(jsonPath("$.data.items[0].avatarUrl").value("/avatars/alice.png"))
            .andExpect(jsonPath("$.data.items[0].profile.location").value("Hangzhou"))
            .andExpect(jsonPath("$.data.items[0].profile.company").value("Example Co"))
            .andExpect(jsonPath("$.data.items[0].profile.coverUrl").value("/covers/alice.png"))
            .andExpect(jsonPath("$.data.items[0].profile.phone").doesNotExist())
            .andExpect(jsonPath("$.data.items[0].department").value("Engineering"))
            .andExpect(jsonPath("$.data.items[0].jobLevel").value("P4"))
            .andExpect(jsonPath("$.data.items[0].hireDate").value("2025-02-01"))
            .andExpect(jsonPath("$.data.items[0].updatedAt").value("2026-04-01T10:00:00Z"))
            .andExpect(jsonPath("$.data.items[0].createdAt").value("2026-03-13T09:00:00Z"))
            .andExpect(jsonPath("$.data.items[0].platformRoles[0]").value("AUDITOR"));
    }

    @Test
    void listUsers_withSuperAdminRole_returns200() throws Exception {
        PlatformPrincipal principal = new PlatformPrincipal(
            "user-99", "superadmin", "super@example.com", "", "github", Set.of("SUPER_ADMIN")
        );
        var auth = new UsernamePasswordAuthenticationToken(
            principal, null, List.of(new SimpleGrantedAuthority("ROLE_SUPER_ADMIN"))
        );

        when(adminUserAppService.listUsers(null, null, "AUDITOR", 0, 20, principal.platformRoles()))
                .thenReturn(new PageResponse<>(List.of(), 0, 0, 20));

        mockMvc.perform(get("/api/v1/admin/users").param("role", "AUDITOR").with(authentication(auth)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value(0))
            .andExpect(jsonPath("$.data.items").isArray());
    }

    @Test
    void profileRequiresUserAdministrationAndUsesTheAuthenticatedViewerRoles() throws Exception {
        var principal = new PlatformPrincipal("admin", "Admin", null, null, "local", Set.of("USER_ADMIN"));
        var auth = new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER_ADMIN")));
        mockMvc.perform(get("/api/v1/admin/users/staff/profile")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/users/staff/profile").with(authentication(
                new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER"))))))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/users/staff/profile").with(authentication(auth))).andExpect(status().isOk());
        verify(adminUserAppService).profile("staff", Set.of("USER_ADMIN"));
    }

    @Test
    void listUsers_withSkillAdminRole_returns403() throws Exception {
        PlatformPrincipal principal = new PlatformPrincipal(
                "user-77", "skilladmin", "skilladmin@example.com", "", "github", Set.of("SKILL_ADMIN")
        );
        var auth = new UsernamePasswordAuthenticationToken(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_SKILL_ADMIN"))
        );

        mockMvc.perform(get("/api/v1/admin/users").with(authentication(auth)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));
    }

    @Test
    void updateUserRole_withUserAdminRole_returns200() throws Exception {
        PlatformPrincipal principal = new PlatformPrincipal(
            "user-42", "admin", "admin@example.com", "", "github", Set.of("USER_ADMIN")
        );
        var auth = new UsernamePasswordAuthenticationToken(
            principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER_ADMIN"))
        );

        String requestBody = "{\"role\":\"MODERATOR\"}";

        when(adminUserAppService.updateUserRole("user-123", "MODERATOR", Set.of("USER_ADMIN")))
                .thenReturn(new AdminUserMutationResponse("user-123", "MODERATOR", "ACTIVE"));

        mockMvc.perform(put("/api/v1/admin/users/user-123/role")
                .with(authentication(auth))
                .with(csrf())
                .contentType(APPLICATION_JSON)
                .content(requestBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value(0))
            .andExpect(jsonPath("$.data.userId").value("user-123"))
            .andExpect(jsonPath("$.data.role").value("MODERATOR"))
            .andExpect(jsonPath("$.data.status").value("ACTIVE"));
    }

    @Test
    void updateUserStatus_withUserAdminRole_returns200() throws Exception {
        PlatformPrincipal principal = new PlatformPrincipal(
            "user-42", "admin", "admin@example.com", "", "github", Set.of("USER_ADMIN")
        );
        var auth = new UsernamePasswordAuthenticationToken(
            principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER_ADMIN"))
        );

        String requestBody = "{\"status\":\"DISABLED\"}";

        when(adminUserAppService.updateUserStatus("user-123", "DISABLED"))
                .thenReturn(new AdminUserMutationResponse("user-123", null, "DISABLED"));

        mockMvc.perform(put("/api/v1/admin/users/user-123/status")
                .with(authentication(auth))
                .with(csrf())
                .contentType(APPLICATION_JSON)
                .content(requestBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value(0))
            .andExpect(jsonPath("$.data.userId").value("user-123"))
            .andExpect(jsonPath("$.data.status").value("DISABLED"));
    }

    @Test
    void approveUser_delegatesToActiveStatusMutation() throws Exception {
        PlatformPrincipal principal = new PlatformPrincipal(
                "user-42", "admin", "admin@example.com", "", "github", Set.of("USER_ADMIN")
        );
        var auth = new UsernamePasswordAuthenticationToken(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER_ADMIN"))
        );

        when(adminUserAppService.updateUserStatus("user-123", "ACTIVE"))
                .thenReturn(new AdminUserMutationResponse("user-123", null, "ACTIVE"));

        mockMvc.perform(post("/api/v1/admin/users/user-123/approve")
                        .with(authentication(auth))
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.userId").value("user-123"))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        verify(adminUserAppService).updateUserStatus("user-123", "ACTIVE");
    }

    @Test
    void disableUser_delegatesToDisabledStatusMutation() throws Exception {
        PlatformPrincipal principal = new PlatformPrincipal(
                "user-42", "admin", "admin@example.com", "", "github", Set.of("USER_ADMIN")
        );
        var auth = new UsernamePasswordAuthenticationToken(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER_ADMIN"))
        );

        when(adminUserAppService.updateUserStatus("user-123", "DISABLED"))
                .thenReturn(new AdminUserMutationResponse("user-123", null, "DISABLED"));

        mockMvc.perform(post("/api/v1/admin/users/user-123/disable")
                        .with(authentication(auth))
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.userId").value("user-123"))
                .andExpect(jsonPath("$.data.status").value("DISABLED"));

        verify(adminUserAppService).updateUserStatus("user-123", "DISABLED");
    }

    @Test
    void enableUser_delegatesToActiveStatusMutation() throws Exception {
        PlatformPrincipal principal = new PlatformPrincipal(
                "user-42", "admin", "admin@example.com", "", "github", Set.of("USER_ADMIN")
        );
        var auth = new UsernamePasswordAuthenticationToken(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER_ADMIN"))
        );

        when(adminUserAppService.updateUserStatus("user-123", "ACTIVE"))
                .thenReturn(new AdminUserMutationResponse("user-123", null, "ACTIVE"));

        mockMvc.perform(post("/api/v1/admin/users/user-123/enable")
                        .with(authentication(auth))
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.userId").value("user-123"))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        verify(adminUserAppService).updateUserStatus("user-123", "ACTIVE");
    }

    @Test
    void triggerPasswordReset_withUserAdminRole_returns200() throws Exception {
        PlatformPrincipal principal = new PlatformPrincipal(
                "user-42", "admin", "admin@example.com", "", "github", Set.of("USER_ADMIN")
        );
        var auth = new UsernamePasswordAuthenticationToken(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER_ADMIN"))
        );

        mockMvc.perform(post("/api/v1/admin/users/user-123/password-reset")
                        .with(authentication(auth))
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0));

        verify(passwordResetService).adminTriggerPasswordReset("user-123", "user-42");
    }
}
