package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.entity.Role;
import com.iflytek.skillhub.auth.entity.UserRoleBinding;
import com.iflytek.skillhub.auth.repository.RoleRepository;
import com.iflytek.skillhub.auth.repository.UserRoleBindingRepository;
import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import com.iflytek.skillhub.domain.shared.exception.DomainForbiddenException;
import com.iflytek.skillhub.domain.shared.exception.DomainNotFoundException;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.domain.user.UserStatus;
import com.iflytek.skillhub.dto.PageResponse;
import com.iflytek.skillhub.repository.AdminUserSearchRepository;
import com.iflytek.skillhub.repository.AdminUserStatisticsQueryRepository;
import com.iflytek.skillhub.dto.AdminUserStatisticsResponse;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class AdminUserAppServiceTest {

    private final AdminUserSearchRepository adminUserSearchRepository = mock(AdminUserSearchRepository.class);
    private final UserRoleBindingRepository userRoleBindingRepository = mock(UserRoleBindingRepository.class);
    private final RoleRepository roleRepository = mock(RoleRepository.class);
    private final UserAccountRepository userAccountRepository = mock(UserAccountRepository.class);
    private final ApplicationEventPublisher eventPublisher = mock(ApplicationEventPublisher.class);
    private final com.iflytek.skillhub.notification.email.NotificationEmailPolicyProvider emailPolicy = mock(com.iflytek.skillhub.notification.email.NotificationEmailPolicyProvider.class);
    private final com.iflytek.skillhub.notification.email.delivery.NotificationEmailCancellation emailCancellation = mock(com.iflytek.skillhub.notification.email.delivery.NotificationEmailCancellation.class);
    private final com.iflytek.skillhub.domain.skill.handover.SkillHandoverService handoverService =
            mock(com.iflytek.skillhub.domain.skill.handover.SkillHandoverService.class);
    private final AdminUserStatisticsQueryRepository statisticsRepository = mock(AdminUserStatisticsQueryRepository.class);
    private final AdminUserAppService service = new AdminUserAppService(
            adminUserSearchRepository,
            statisticsRepository,
            userAccountRepository,
            userRoleBindingRepository,
            roleRepository,
            eventPublisher, emailPolicy, emailCancellation, mock(com.iflytek.skillhub.notification.email.NotificationEmailAccountLifecycle.class),
            handoverService
    );


    @Test
    void profileProjectsDepartmentPathsAndRestrictsPersonalFieldsToSuperAdmins() {
        var account = user("staff", "Staff", "staff@example.test", UserStatus.ACTIVE);
        account.updateEmployeeProfile("Company", "Research", "007", "Engineer", "555-0100");
        account.updateCasdoorProfile(java.util.Map.of("departmentValue", List.of(java.util.Map.of(
                "department_name", "Research", "department_path_infos", List.of(java.util.Map.of("name", "Platform")))),
                "birthday", "1990-05-06", "ethnicity", "Example", "openId", "open-1", "id", "external-id"));
        when(userAccountRepository.findById("staff")).thenReturn(Optional.of(account));
        var standard = service.profile("staff", Set.of("USER_ADMIN"));
        assertThat(standard.departmentPaths()).containsExactly("Platform / Research");
        assertThat(standard.feishuOpenId()).isNull();
        assertThat(standard.employeeNumber()).isEqualTo("007");
        assertThat(standard).extracting("phone", "birthday", "ethnicity").containsOnlyNulls();
        assertThat(service.profile("staff", Set.of("SUPER_ADMIN"))).extracting("phone", "birthday", "ethnicity")
                .containsExactly("555-0100", "1990-05-06", "Example");
    }

    @Test
    void listUsers_returnsPagedUsersFromRepository() {
        UserAccount user = user("user-1", "alice", "alice@example.com", UserStatus.ACTIVE);
        String department = "Technology / Platform / Knowledge Engineering";
        user.updateEmployeeProfile(null, department, null, null, "555-0111");
        user.setAvatarUrl("/avatars/alice.png");
        user.updateCasdoorProfile(java.util.Map.of("departmentValue", List.of(java.util.Map.of("department_name", "Research")),
                "openId", " ou_alice ", "jobLevel", "P4", "hireDate", "2024-06-01", "coverUrl", "/covers/alice.png", "location", "Hangzhou"));
        PageRequest pageable = PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdAt"));
        when(adminUserSearchRepository.search("ali", UserStatus.ACTIVE, "AUDITOR", pageable))
                .thenReturn(new PageImpl<>(List.of(user), pageable, 1));
        when(userRoleBindingRepository.findByUserIdIn(List.of("user-1")))
                .thenReturn(List.of(new UserRoleBinding("user-1", role("AUDITOR"))));

        var response = service.listUsers("ali", "ACTIVE", "auditor", 0, 20, Set.of("USER_ADMIN"));

        assertThat(response.items().get(0).profile().feishuOpenId()).isEqualTo("ou_alice");
        assertThat(response.items().get(0).profile().phone()).isNull();
        assertThat(response.items().get(0).profile().location()).isEqualTo("Hangzhou");
        assertThat(response.items().get(0).profile().coverUrl()).isEqualTo("/covers/alice.png");
        assertThat(service.listUsers("ali", "ACTIVE", "auditor", 0, 20, Set.of("SUPER_ADMIN")).items().get(0).profile().phone())
                .isEqualTo("555-0111");
        assertThat(response.items().get(0)).extracting("department", "jobLevel", "hireDate", "updatedAt", "avatarUrl")
                .containsExactly(department, "P4", "2024-06-01", user.getUpdatedAt(), "/avatars/alice.png");
        assertThat(response.total()).isEqualTo(1);
        assertThat(response.items()).hasSize(1);
        assertThat(response.items().get(0)).extracting("id", "username", "email", "status")
                .containsExactly("user-1", "alice", "alice@example.com", "ACTIVE");
        assertThat(response.items().get(0)).extracting("platformRoles")
                .isEqualTo(List.of("AUDITOR"));
    }

    @Test
    void listUsers_defaultsToUserRoleWhenNoExplicitBindingExists() {
        UserAccount user = user("user-1", "alice", "alice@example.com", UserStatus.ACTIVE);
        PageRequest pageable = PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdAt"));
        when(adminUserSearchRepository.search(null, null, null, pageable))
                .thenReturn(new PageImpl<>(List.of(user), pageable, 1));
        when(userRoleBindingRepository.findByUserIdIn(List.of("user-1"))).thenReturn(List.of());

        PageResponse<?> response = service.listUsers(null, null, null, 0, 20, Set.of("USER_ADMIN"));

        assertThat(response.items().get(0)).extracting("platformRoles")
                .isEqualTo(List.of("USER"));
    }

    @Test
    void listUsers_batchesSkillCountsForThePageAndDefaultsMissingOwnersToZero() {
        var page = PageRequest.of(1, 2, Sort.by(Sort.Direction.DESC, "createdAt"));
        var alice = user("alice", "Alice", null, UserStatus.ACTIVE);
        var bob = user("bob", "Bob", null, UserStatus.ACTIVE);
        when(adminUserSearchRepository.search(null, null, null, page))
                .thenReturn(new PageImpl<>(List.of(alice, bob), page, 4));
        when(adminUserSearchRepository.countSkillsByOwnerId(List.of("alice", "bob")))
                .thenReturn(java.util.Map.of("alice", 12L));

        var stats = new AdminUserStatisticsResponse(5, 7, 100, Instant.parse("2026-12-01T00:00:00Z"), 3, 4, 2, 1, 6);
        when(statisticsRepository.summarize(eq(List.of("alice", "bob")), any(Instant.class)))
                .thenReturn(java.util.Map.of("alice", stats));
        var response = service.listUsers(null, null, null, 1, 2, Set.of("USER_ADMIN"));
        assertThat(response.items().get(0).statistics()).isEqualTo(stats);
        assertThat(response.items().get(1).statistics()).isEqualTo(AdminUserStatisticsResponse.EMPTY);
        verify(statisticsRepository).summarize(eq(List.of("alice", "bob")), any(Instant.class));

        assertThat(response.items()).extracting("skillCount").containsExactly(12L, 0L);
        assertThat(response.total()).isEqualTo(4);
        assertThat(response.page()).isEqualTo(1);
        verify(adminUserSearchRepository).countSkillsByOwnerId(List.of("alice", "bob"));
    }

    @Test
    void listUsers_withInvalidStatus_throwsBadRequest() {
        assertThrows(DomainBadRequestException.class, () -> service.listUsers(null, "BANNED", null, 0, 20, Set.of("USER_ADMIN")));
    }

    @Test
    void updateUserRole_nonSuperAdminCannotAssignSuperAdmin() {
        when(userAccountRepository.findLockedFreshById("user-1"))
                .thenReturn(Optional.of(user("user-1", "alice", "alice@example.com", UserStatus.ACTIVE)));

        assertThrows(DomainForbiddenException.class,
                () -> service.updateUserRole("user-1", "SUPER_ADMIN", Set.of("USER_ADMIN")));
    }

    @Test
    void updateUserRole_nonSuperAdminCannotReplaceExistingSuperAdminRole() {
        when(userAccountRepository.findLockedFreshById("user-1"))
                .thenReturn(Optional.of(user("user-1", "alice", "alice@example.com", UserStatus.ACTIVE)));
        when(userRoleBindingRepository.findByUserId("user-1"))
                .thenReturn(List.of(new UserRoleBinding("user-1", role("SUPER_ADMIN"))));

        assertThrows(DomainForbiddenException.class,
                () -> service.updateUserRole("user-1", "USER", Set.of("USER_ADMIN")));

        verify(userRoleBindingRepository, never()).deleteByUserId(any());
        verify(userRoleBindingRepository, never()).save(any(UserRoleBinding.class));
    }

    @Test
    void updateUserRole_rejectsSystemAccount() {
        when(userAccountRepository.findLockedFreshById("builtin-skill-publisher"))
                .thenReturn(Optional.of(systemUser()));

        assertThrows(DomainForbiddenException.class,
                () -> service.updateUserRole("builtin-skill-publisher", "AUDITOR", Set.of("SUPER_ADMIN")));

        verify(userRoleBindingRepository, never()).deleteByUserId(any());
        verify(userRoleBindingRepository, never()).save(any(UserRoleBinding.class));
    }

    @Test
    void updateUserRole_replacesExistingBindings() {
        when(userAccountRepository.findLockedFreshById("user-1"))
                .thenReturn(Optional.of(user("user-1", "alice", "alice@example.com", UserStatus.ACTIVE)));
        when(roleRepository.findByCode("AUDITOR")).thenReturn(Optional.of(role("AUDITOR")));

        var response = service.updateUserRole("user-1", "AUDITOR", Set.of("SUPER_ADMIN"));

        verify(userRoleBindingRepository).deleteByUserId("user-1");
        verify(userRoleBindingRepository).save(any(UserRoleBinding.class));
        assertThat(response.userId()).isEqualTo("user-1");
        assertThat(response.role()).isEqualTo("AUDITOR");
        assertThat(response.status()).isEqualTo("ACTIVE");
    }

    @Test
    void updateUserRole_userPseudoRoleClearsBindingsWithoutSavingNewRole() {
        when(userAccountRepository.findLockedFreshById("user-1"))
                .thenReturn(Optional.of(user("user-1", "alice", "alice@example.com", UserStatus.ACTIVE)));

        var response = service.updateUserRole("user-1", "USER", Set.of("SUPER_ADMIN"));

        verify(userRoleBindingRepository).deleteByUserId("user-1");
        verify(userRoleBindingRepository, never()).save(any(UserRoleBinding.class));
        assertThat(response.role()).isEqualTo("USER");
    }

    @Test
    void updateUserStatus_rejectsUnsupportedStatuses() {
        when(userAccountRepository.findLockedFreshById("user-1"))
                .thenReturn(Optional.of(user("user-1", "alice", "alice@example.com", UserStatus.ACTIVE)));

        assertThrows(DomainBadRequestException.class, () -> service.updateUserStatus("user-1", "MERGED"));
    }

    @Test
    void updateUserStatus_updatesPersistedStatus() {
        UserAccount user = user("user-1", "alice", "alice@example.com", UserStatus.ACTIVE);
        when(userAccountRepository.findLockedFreshById("user-1")).thenReturn(Optional.of(user));
        when(userAccountRepository.save(user)).thenReturn(user);

        var response = service.updateUserStatus("user-1", "DISABLED");

        verify(userAccountRepository).save(user);
        assertThat(user.getStatus()).isEqualTo(UserStatus.DISABLED);
        assertThat(response.status()).isEqualTo("DISABLED");
    }

    @Test
    void disablingAnAccountOnlyInvalidatesPendingHandoversAndKeepsOwnership() {
        // REQ-OWN-04: disabling keeps membership and ownership. This service has no conversion
        // dependency, and the only skill-side effect is invalidating the user's pending requests.
        UserAccount user = user("user-1", "alice", "alice@example.com", UserStatus.ACTIVE);
        when(userAccountRepository.findLockedFreshById("user-1")).thenReturn(Optional.of(user));
        when(userAccountRepository.save(user)).thenReturn(user);

        service.updateUserStatus("user-1", "DISABLED");

        verify(userAccountRepository).save(user);
        assertThat(user.getStatus()).isEqualTo(UserStatus.DISABLED);
        verify(handoverService).invalidateForAccountStatus("user-1", "ACCOUNT_INACTIVE");
        verifyNoMoreInteractions(handoverService);
    }

    @Test
    void updateUserStatus_rejectsSystemAccount() {
        when(userAccountRepository.findLockedFreshById("builtin-skill-publisher"))
                .thenReturn(Optional.of(systemUser()));

        assertThrows(DomainForbiddenException.class,
                () -> service.updateUserStatus("builtin-skill-publisher", "DISABLED"));

        verify(userAccountRepository, never()).save(any(UserAccount.class));
    }

    @Test
    void updateUserStatus_withUnknownUser_throwsNotFound() {
        when(userAccountRepository.findLockedFreshById("missing")).thenReturn(Optional.empty());

        assertThrows(DomainNotFoundException.class, () -> service.updateUserStatus("missing", "DISABLED"));
    }

    private UserAccount user(String id, String displayName, String email, UserStatus status) {
        UserAccount user = new UserAccount(id, displayName, email, null);
        user.setStatus(status);
        ReflectionTestUtils.setField(user, "createdAt", Instant.parse("2026-03-13T09:00:00Z"));
        ReflectionTestUtils.setField(user, "updatedAt", Instant.parse("2026-03-13T09:00:00Z"));
        return user;
    }

    private UserAccount systemUser() {
        UserAccount user = UserAccount.systemAccount(
                "builtin-skill-publisher",
                "Built-in Skill Publisher",
                null,
                null
        );
        ReflectionTestUtils.setField(user, "createdAt", Instant.parse("2026-03-13T09:00:00Z"));
        ReflectionTestUtils.setField(user, "updatedAt", Instant.parse("2026-03-13T09:00:00Z"));
        return user;
    }

    private Role role(String code) {
        Role role = new Role();
        ReflectionTestUtils.setField(role, "code", code);
        ReflectionTestUtils.setField(role, "name", code);
        return role;
    }

    @Test
    void disableCancelsPendingEmailAndActivationDoesNotRestoreIt() {
        var user = user("user-1", "alice", "alice@example.com", UserStatus.ACTIVE);
        when(userAccountRepository.findLockedFreshById("user-1")).thenReturn(Optional.of(user));
        when(userAccountRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        service.updateUserStatus("user-1", "DISABLED");
        service.updateUserStatus("user-1", "ACTIVE");
        verify(emailCancellation).cancelCategories(eq("user-1"), eq(Set.of(com.iflytek.skillhub.notification.domain.NotificationCategory.values())));
        var order = inOrder(emailPolicy, userAccountRepository, emailCancellation);
        order.verify(emailPolicy).lockCurrent();
        order.verify(userAccountRepository).findLockedFreshById("user-1");
        order.verify(userAccountRepository).save(user);
        order.verify(emailCancellation).cancelCategories(anyString(), anySet());
        verify(emailPolicy, times(2)).lockCurrent();
    }
}
