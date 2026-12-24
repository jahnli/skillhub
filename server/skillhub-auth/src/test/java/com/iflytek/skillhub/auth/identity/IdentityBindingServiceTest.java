package com.iflytek.skillhub.auth.identity;

import com.iflytek.skillhub.auth.settings.InitialExternalRoleGrantService;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.inOrder;

import com.iflytek.skillhub.auth.entity.IdentityBinding;
import com.iflytek.skillhub.auth.entity.Role;
import com.iflytek.skillhub.auth.entity.UserRoleBinding;
import com.iflytek.skillhub.auth.oauth.AccountDisabledException;
import com.iflytek.skillhub.auth.oauth.AccountMergedException;
import com.iflytek.skillhub.auth.oauth.CasdoorRegistration;
import com.iflytek.skillhub.auth.oauth.LocalizedOAuthLoginException;
import com.iflytek.skillhub.auth.oauth.OAuthClaims;
import com.iflytek.skillhub.auth.oauth.AccountPendingException;
import com.iflytek.skillhub.auth.oauth.SystemAccountLoginException;
import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.auth.repository.IdentityBindingRepository;
import com.iflytek.skillhub.auth.repository.UserRoleBindingRepository;
import com.iflytek.skillhub.domain.event.NamespaceEnrollmentIdentityEvent;
import com.iflytek.skillhub.domain.event.UserActivatedEvent;
import com.iflytek.skillhub.domain.namespace.GlobalNamespaceMembershipService;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.domain.user.UserStatus;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class IdentityBindingServiceTest {

    @Mock
    private IdentityBindingRepository bindingRepo;

    @Mock
    private UserAccountRepository userRepo;

    @Mock
    private UserRoleBindingRepository roleBindingRepo;

    @Mock
    private GlobalNamespaceMembershipService globalNamespaceMembershipService;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @Mock
    private InitialExternalRoleGrantService initialRoleGrants;

    private IdentityBindingService service;

    @BeforeEach
    void setUp() {
        service = new IdentityBindingService(bindingRepo, userRepo, roleBindingRepo,
                globalNamespaceMembershipService, eventPublisher, initialRoleGrants,
                new ImmediateTransactionOperations(), new CasdoorRegistration("oidc"));
    }

    @Test
    void employeeFieldsFromAnotherProviderDoNotOverwriteCasdoorData() {
        UserAccount employee = new UserAccount("usr_1", "Alice", null, null);
        employee.updateEmployeeProfile("Example", "Research", "00123", "Engineer", "+86-123");
        when(bindingRepo.findByProviderCodeAndSubject("github", "sub"))
                .thenReturn(Optional.of(new IdentityBinding("usr_1", "github", "sub", "alice")));
        when(userRepo.findLockedFreshById("usr_1")).thenReturn(Optional.of(employee));
        when(userRepo.save(employee)).thenReturn(employee);
        service.bindOrCreate(new OAuthClaims("github", "sub", null, false, "alice",
                Map.of("email", "unverified@example.test", "affiliation", "Other", "coverUrl", "other.png", "location", "Beijing", "properties", Map.of("department", "Other", "open_id", "other-id"))), UserStatus.ACTIVE);
        assertThat(employee.getCasdoorProfile()).isEmpty();
        assertThat(employee.getEmail()).isNull();
        assertThat(employee.getCompany()).isEqualTo("Example");
        assertThat(employee.getDepartment()).isEqualTo("Research");
    }

    @Test
    void casdoorImportsEmployeeProfileAndRefreshesSameUserOnNextLogin() {
        OAuthClaims first = new OAuthClaims("oidc", "subject-1", "user@example.test", true, "login-id",
                Map.of("preferred_username", "employee.one", "displayName", "Employee One", "affiliation", "Example", "phone", "+86-123",
                        "bio", "Example bio", "gender", "Female", "birthday", "1990-01-01", "location", " Beijing ",
                        "avatar", "https://example.test/one.png", "properties", Map.ofEntries(
                                Map.entry("department", "Research"), Map.entry("job_number", "00123"), Map.entry("job_type", "Engineer"),
                                Map.entry("job_level", "L1"), Map.entry("job_date", "2025/04/01"), Map.entry("job_description", "Testing"),
                                Map.entry("department_value", "[{\"department_id\":\"dep1\"}]"), Map.entry("user_id", "0007"), Map.entry("open_id", "open-1"),
                                Map.entry("ethnicity", "Example ethnicity"), Map.entry("coverUrl", "first.png"))));
        PlatformPrincipal principal = service.bindOrCreate(first, UserStatus.ACTIVE);
        assertThat(principal.userId()).isEqualTo("employee.one");
        var captured = ArgumentCaptor.forClass(UserAccount.class);
        verify(userRepo).insert(captured.capture());
        UserAccount employee = captured.getValue();
        assertThat(employee.getCompany()).isEqualTo("Example");
        assertThat(employee.getDepartment()).isEqualTo("Research");
        assertThat(employee.getEmployeeNumber()).isEqualTo("00123");
        assertThat(employee.getJobTitle()).isEqualTo("Engineer");
        assertThat(employee.getPhone()).isEqualTo("+86-123");
        assertThat(employee.getCasdoorProfile()).containsExactlyInAnyOrderEntriesOf(Map.ofEntries(
                Map.entry("coverUrl", "first.png"), Map.entry("location", "Beijing"), Map.entry("bio", "Example bio"), Map.entry("gender", "Female"), Map.entry("birthday", "1990-01-01"),
                Map.entry("ethnicity", "Example ethnicity"), Map.entry("jobLevel", "L1"),
                Map.entry("hireDate", "2025/04/01"), Map.entry("jobDescription", "Testing"), Map.entry("externalUserId", "0007"),
                Map.entry("openId", "open-1"), Map.entry("departmentValue", List.of(Map.of("department_id", "dep1")))));
        assertThat(principal.displayName()).isEqualTo("Employee One");
        assertThat(principal.avatarUrl()).isEqualTo("https://example.test/one.png");

        when(bindingRepo.findByProviderCodeAndSubject("oidc", "subject-1"))
                .thenReturn(Optional.of(new IdentityBinding(principal.userId(), "oidc", "subject-1", "login-id")));
        when(userRepo.findLockedFreshById(principal.userId())).thenReturn(Optional.of(employee));
        when(userRepo.save(employee)).thenReturn(employee);
        OAuthClaims next = new OAuthClaims("oidc", "subject-1", null, false, "login-id",
                Map.of("coverUrl", "updated.png", "address", Map.of("locality", "Shanghai", "street_address", "Example Street"),
                        "phone", " ", "preferred_username", "employee.two", "properties", Map.of("department", "Operations",
                        "job_level", "L2", "open_id", " ", "department_value", List.of(Map.of("department_id", "dep2",
                                "department_path_infos", List.of(Map.of("department_id", "root")))))));
        PlatformPrincipal updated = service.bindOrCreate(next, UserStatus.ACTIVE);
        assertThat(updated.userId()).isEqualTo(principal.userId());
        assertThat(updated.displayName()).isEqualTo("Employee One");
        assertThat(updated.email()).isEqualTo("user@example.test");
        assertThat(employee.getDepartment()).isEqualTo("Operations");
        assertThat(employee.getCasdoorProfile()).containsEntry("location", "Shanghai").doesNotContainKey("username").containsEntry("jobLevel", "L2")
                .containsEntry("openId", "open-1").containsEntry("externalUserId", "0007").containsEntry("departmentValue",
                        List.of(Map.of("department_id", "dep2", "department_path_infos", List.of(Map.of("department_id", "root")))));
        assertThat(employee.getEmployeeNumber()).isEqualTo("00123");
        assertThat(employee.getPhone()).isEqualTo("+86-123");
        service.bindOrCreate(new OAuthClaims("oidc", "subject-1", null, false, "login-id",
                Map.of("properties", Map.of("coverUrl", " "), "location", " ", "address", Map.of("street_address", "Street only"))), UserStatus.ACTIVE);
        assertThat(employee.getCasdoorProfile()).containsEntry("location", "Shanghai").containsEntry("coverUrl", "updated.png");
        var binding = ArgumentCaptor.forClass(IdentityBinding.class);
        verify(bindingRepo).saveAndFlush(binding.capture());
        assertThat(binding.getValue().getLoginName()).isEqualTo(principal.userId());
    }

    @Test
    void casdoorIgnoresUnusedProfileClaims() {
        UserAccount employee = new UserAccount("usr_1", "Alice", null, null);
        when(bindingRepo.findByProviderCodeAndSubject("oidc", "sub"))
                .thenReturn(Optional.of(new IdentityBinding("usr_1", "oidc", "sub", "alice")));
        when(userRepo.findLockedFreshById("usr_1")).thenReturn(Optional.of(employee));
        when(userRepo.save(employee)).thenReturn(employee);
        var claims = new OAuthClaims("oidc", "sub", null, false, "alice", Map.ofEntries(
                Map.entry("groups", List.of("staff")), Map.entry("tag", "employee"), Map.entry("type", "normal-user"),
                Map.entry("registerSource", "portal"), Map.entry("signupApplication", "directory"),
                Map.entry("language", "en"), Map.entry("locale", "en-US"), Map.entry("education", "degree"),
                Map.entry("lastName", "Smith"), Map.entry("family_name", "Smith"),
                Map.entry("firstName", "Alice"), Map.entry("given_name", "Alice"),
                Map.entry("title", "Title"), Map.entry("avatarCover", "cover.png"),
                Map.entry("homepage", "https://example.test/home"), Map.entry("website", "https://example.test/site"),
                Map.entry("registerType", "SSO"), Map.entry("originalToken", "ignored")));

        service.bindOrCreate(claims, UserStatus.ACTIVE);

        assertThat(employee.getCasdoorProfile()).isEmpty();
    }

    @Test
    void casdoorDirectoryEmailIsImportedAndRefreshedInTheAccountColumn() {
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        OAuthClaims first = new OAuthClaims("oidc", "subject", null, false, "alice",
                Map.of("preferred_username", "alice", "email", "  Old@Example.test  "));
        PlatformPrincipal principal = service.bindOrCreate(first, UserStatus.ACTIVE);
        var saved = ArgumentCaptor.forClass(UserAccount.class);
        verify(userRepo).insert(saved.capture());
        UserAccount employee = saved.getValue();
        assertThat(employee.getCasdoorProfile()).doesNotContainKey("companyEmail");
        assertThat(employee.getEmail()).isEqualTo("old@example.test");
        assertThat(principal.email()).isEqualTo(employee.getEmail());
        when(bindingRepo.findByProviderCodeAndSubject("oidc", "subject"))
                .thenReturn(Optional.of(new IdentityBinding(principal.userId(), "oidc", "subject", "alice")));
        when(userRepo.findLockedFreshById(principal.userId())).thenReturn(Optional.of(employee));
        OAuthClaims next = new OAuthClaims("oidc", "subject", null, false, "alice",
                Map.of("email", "new@example.test", "email_verified", false));
        assertThat(service.bindOrCreate(next, UserStatus.ACTIVE).email()).isEqualTo("new@example.test");
        assertThat(employee.getEmail()).isEqualTo("new@example.test");
        assertThat(employee.getCasdoorProfile()).doesNotContainKey("companyEmail");
        assertThat(employee.getEmailRevision()).isOne();
        service.bindOrCreate(new OAuthClaims("oidc", "subject", null, false, "alice", Map.of("email", " ")), UserStatus.ACTIVE);
        assertThat(employee.getEmail()).isEqualTo("new@example.test");
        assertThat(employee.getEmailRevision()).isOne();
    }

    @Test
    void pendingCasdoorAccountUsesUsername() {
        OAuthClaims claims = new OAuthClaims("oidc", "subject-1", null, false, "Alice",
                Map.of("preferred_username", "Alice"));

        service.createPendingUserIfAbsent(claims);

        var account = ArgumentCaptor.forClass(UserAccount.class);
        verify(userRepo).insert(account.capture());
        assertThat(account.getValue().getId()).isEqualTo("Alice");
        assertThat(account.getValue().getStatus()).isEqualTo(UserStatus.PENDING);
    }

    @Test
    void newCasdoorAccountRequiresUsernameClaim() {
        OAuthClaims claims = new OAuthClaims("oidc", "subject-1", null, false, "Fallback", Map.of());

        assertThatThrownBy(() -> service.bindOrCreate(claims, UserStatus.ACTIVE))
                .isInstanceOfSatisfying(OAuth2AuthenticationException.class,
                        ex -> assertThat(ex.getError().getErrorCode()).isEqualTo("invalid_casdoor_username"));
        verify(userRepo, never()).insert(any());
    }

    @Test
    void casdoorUsernameCollisionCannotBindAnotherAccount() {
        OAuthClaims claims = new OAuthClaims("oidc", "another-subject", null, false, "alice",
                Map.of("preferred_username", "alice"));
        doAnswer(invocation -> { throw new DataIntegrityViolationException("duplicate account ID"); })
                .when(userRepo).insert(any());
        when(userRepo.findById("alice")).thenReturn(Optional.of(new UserAccount("alice", "Alice", null, null)));

        assertThatThrownBy(() -> service.bindOrCreate(claims, UserStatus.ACTIVE))
                .isInstanceOfSatisfying(LocalizedOAuthLoginException.class, ex -> {
                    assertThat(ex.getError().getErrorCode()).isEqualTo("casdoor_username_unavailable");
                    assertThat(ex.messageKey()).isEqualTo("error.auth.casdoor.usernameTaken");
                });
        verify(bindingRepo, never()).saveAndFlush(any());
    }

    @Test
    void bindOrCreate_assignsGlobalMembershipForActiveNewUsers() {
        OAuthClaims claims = new OAuthClaims(
                "github",
                "gh_1",
                "alice@example.com",
                true,
                "alice",
                Map.of("avatar_url", "https://example.test/a.png")
        );
        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.empty());
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(roleBindingRepo.findByUserId(any())).thenReturn(List.of());

        PlatformPrincipal principal = service.bindOrCreate(claims, UserStatus.ACTIVE);

        ArgumentCaptor<UserAccount> userCaptor = ArgumentCaptor.forClass(UserAccount.class);
        verify(userRepo).save(userCaptor.capture());
        verify(globalNamespaceMembershipService).ensureMember(userCaptor.getValue().getId());
        verify(bindingRepo).saveAndFlush(any(IdentityBinding.class));
        verify(initialRoleGrants).grantForNewUser(claims, userCaptor.getValue().getId());
        assertThat(principal.displayName()).isEqualTo("alice");
        assertThat(principal.oauthProvider()).isEqualTo("github");
    }

    @Test
    void bindOrCreate_publishesActivationForActiveNewUsers() {
        OAuthClaims claims = new OAuthClaims(
                "github",
                "gh_1",
                "alice@example.com",
                true,
                "alice",
                Map.of()
        );
        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.empty());
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(roleBindingRepo.findByUserId(any())).thenReturn(List.of());
        when(bindingRepo.saveAndFlush(any(IdentityBinding.class))).thenAnswer(invocation -> {
            IdentityBinding binding = invocation.getArgument(0);
            ReflectionTestUtils.setField(binding, "id", 123L);
            return binding;
        });

        var principal = service.bindOrCreate(claims, UserStatus.ACTIVE);

        ArgumentCaptor<UserActivatedEvent> eventCaptor = ArgumentCaptor.forClass(UserActivatedEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        assertThat(eventCaptor.getValue().username()).isEqualTo("alice");
        assertThat(eventCaptor.getValue().email()).isEqualTo("alice@example.com");
        verify(eventPublisher).publishEvent(new NamespaceEnrollmentIdentityEvent.PublicRegistration(
                principal.userId(), "github", 123L, true));
    }

    @Test
    void bindOrCreate_doesNotPublishActivationForReturningUsers() {
        OAuthClaims claims = new OAuthClaims("github", "gh_1", "alice@example.com", true, "alice", Map.of());
        UserAccount existing = new UserAccount("usr_1", "alice", "alice@example.com", null);
        existing.setStatus(UserStatus.ACTIVE);
        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1"))
                .thenReturn(Optional.of(new IdentityBinding("usr_1", "github", "gh_1", "alice")));
        when(userRepo.findLockedFreshById("usr_1")).thenReturn(Optional.of(existing));
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(roleBindingRepo.findByUserId(any())).thenReturn(List.of());

        service.bindOrCreate(claims, UserStatus.ACTIVE);

        verify(eventPublisher, never()).publishEvent(any(UserActivatedEvent.class));
        verify(eventPublisher, never()).publishEvent(any(NamespaceEnrollmentIdentityEvent.class));
        verify(initialRoleGrants, never()).grantForNewUser(any(), any());
    }

    @Test
    void bindOrCreate_doesNotAssignGlobalMembershipForPendingUsers() {
        OAuthClaims claims = new OAuthClaims(
                "github",
                "gh_1",
                "alice@example.com",
                true,
                "alice",
                Map.of()
        );
        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.empty());
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));

        assertThatThrownBy(() -> service.bindOrCreate(claims, UserStatus.PENDING))
                .isInstanceOf(AccountPendingException.class);

        verify(globalNamespaceMembershipService, never()).ensureMember(any());
        verify(initialRoleGrants, never()).grantForNewUser(any(), any());
    }

    @Test
    void bindOrCreate_defaultsToUserRoleWhenNoBindingsExist() {
        OAuthClaims claims = new OAuthClaims(
                "github",
                "gh_1",
                "alice@example.com",
                true,
                "alice",
                Map.of()
        );
        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.empty());
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(roleBindingRepo.findByUserId(any())).thenReturn(List.of());

        PlatformPrincipal principal = service.bindOrCreate(claims, UserStatus.ACTIVE);

        assertThat(principal.platformRoles()).containsExactly("USER");
    }

    @Test
    void bindOrCreate_grantIsVisibleInFirstPrincipalBeforeSessionCreation() {
        OAuthClaims claims = new OAuthClaims("github", "external-1", "admin@example.com", true, "admin", Map.of());
        Role role = new Role();
        ReflectionTestUtils.setField(role, "code", "SUPER_ADMIN");
        AtomicBoolean granted = new AtomicBoolean();
        when(bindingRepo.findByProviderCodeAndSubject("github", "external-1")).thenReturn(Optional.empty());
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        doAnswer(invocation -> {
            granted.set(true);
            return null;
        }).when(initialRoleGrants).grantForNewUser(any(), any());
        when(roleBindingRepo.findByUserId(any())).thenAnswer(invocation -> granted.get()
                ? List.of(new UserRoleBinding(invocation.getArgument(0), role)) : List.of());

        PlatformPrincipal principal = service.bindOrCreate(claims, UserStatus.ACTIVE);

        assertThat(principal.platformRoles()).contains("SUPER_ADMIN");
        var ordered = inOrder(initialRoleGrants, roleBindingRepo);
        ordered.verify(initialRoleGrants).grantForNewUser(claims, principal.userId());
        ordered.verify(roleBindingRepo).findByUserId(principal.userId());
    }

    @Test
    void bindOrCreate_doesNotMergeWithLocalAccountSharingEmail() {
        OAuthClaims claims = new OAuthClaims("github", "external-1", "shared@example.com", true,
                "external-user", Map.of());
        when(bindingRepo.findByProviderCodeAndSubject("github", "external-1")).thenReturn(Optional.empty());
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(roleBindingRepo.findByUserId(any())).thenReturn(List.of());

        PlatformPrincipal principal = service.bindOrCreate(claims, UserStatus.ACTIVE);

        assertThat(principal.userId()).startsWith("usr_");
        verify(userRepo, never()).findByEmailIgnoreCase(any());
        verify(initialRoleGrants).grantForNewUser(claims, principal.userId());
    }

    @Test
    void bindOrCreate_existingDisabledUser_throwsAccountDisabled() {
        OAuthClaims claims = new OAuthClaims(
                "github",
                "gh_1",
                "alice@example.com",
                true,
                "alice",
                Map.of()
        );
        IdentityBinding binding = new IdentityBinding("usr_1", "github", "gh_1", "alice");
        UserAccount user = new UserAccount("usr_1", "alice", "alice@example.com", null);
        user.setStatus(UserStatus.DISABLED);

        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.of(binding));
        when(userRepo.findLockedFreshById("usr_1")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> service.bindOrCreate(claims, UserStatus.ACTIVE))
                .isInstanceOf(AccountDisabledException.class);
    }

    @Test
    void bindOrCreate_existingMergedUser_throwsBeforeProfileUpdate() {
        OAuthClaims claims = new OAuthClaims(
                "github", "gh_1", "attacker@example.com", true, "attacker", Map.of()
        );
        IdentityBinding binding = new IdentityBinding("usr_1", "github", "gh_1", "alice");
        UserAccount user = new UserAccount("usr_1", "alice", "alice@example.com", null);
        user.setStatus(UserStatus.MERGED);

        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.of(binding));
        when(userRepo.findLockedFreshById("usr_1")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> service.bindOrCreate(claims, UserStatus.ACTIVE))
                .isInstanceOf(AccountMergedException.class);

        assertThat(user.getDisplayName()).isEqualTo("alice");
        assertThat(user.getEmail()).isEqualTo("alice@example.com");
        verify(userRepo, never()).save(any(UserAccount.class));
    }

    @Test
    void bindOrCreate_existingSystemAccount_throwsBeforeProfileUpdate() {
        OAuthClaims claims = new OAuthClaims(
                "github", "gh_1", "attacker@example.com", true, "attacker", Map.of()
        );
        IdentityBinding binding = new IdentityBinding("system_1", "github", "gh_1", "system");
        UserAccount user = UserAccount.systemAccount("system_1", "system", null, null);

        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.of(binding));
        when(userRepo.findLockedFreshById("system_1")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> service.bindOrCreate(claims, UserStatus.ACTIVE))
                .isInstanceOf(SystemAccountLoginException.class);

        assertThat(user.getDisplayName()).isEqualTo("system");
        assertThat(user.getEmail()).isNull();
        verify(userRepo, never()).save(any(UserAccount.class));
    }

    @Test
    void bindOrCreate_unverifiedEmailDoesNotPopulateNewAccount() {
        OAuthClaims claims = new OAuthClaims(
                "github", "gh_1", "unverified@example.com", false, "alice", Map.of()
        );
        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.empty());
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(roleBindingRepo.findByUserId(any())).thenReturn(List.of());

        service.bindOrCreate(claims, UserStatus.ACTIVE);

        ArgumentCaptor<UserAccount> userCaptor = ArgumentCaptor.forClass(UserAccount.class);
        verify(userRepo).save(userCaptor.capture());
        assertThat(userCaptor.getValue().getEmail()).isNull();
    }

    @Test
    void bindOrCreate_unverifiedEmailDoesNotOverwriteExistingEmail() {
        OAuthClaims claims = new OAuthClaims(
                "github", "gh_1", "unverified@example.com", false, "alice", Map.of()
        );
        IdentityBinding binding = new IdentityBinding("usr_1", "github", "gh_1", "alice");
        UserAccount user = new UserAccount("usr_1", "alice", "verified@example.com", null);

        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.of(binding));
        when(userRepo.findLockedFreshById("usr_1")).thenReturn(Optional.of(user));
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(roleBindingRepo.findByUserId("usr_1")).thenReturn(List.of());

        service.bindOrCreate(claims, UserStatus.ACTIVE);

        assertThat(user.getEmail()).isEqualTo("verified@example.com");
    }

    @Test
    void bindOrCreate_returnsExplicitPlatformRolesWhenBindingsExist() {
        OAuthClaims claims = new OAuthClaims(
                "github",
                "gh_1",
                "alice@example.com",
                true,
                "alice",
                Map.of()
        );
        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.empty());
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Role role = new Role();
        ReflectionTestUtils.setField(role, "code", "AUDITOR");
        when(roleBindingRepo.findByUserId(any())).thenReturn(List.of(new UserRoleBinding("usr_1", role)));

        PlatformPrincipal principal = service.bindOrCreate(claims, UserStatus.ACTIVE);

        assertThat(principal.platformRoles()).containsExactly("AUDITOR");
    }

    @Test
    void createPendingUserIfAbsent_existingDisabledBinding_throwsAccountDisabled() {
        OAuthClaims claims = new OAuthClaims(
                "github",
                "gh_1",
                "alice@example.com",
                true,
                "alice",
                Map.of()
        );
        IdentityBinding binding = new IdentityBinding("usr_1", "github", "gh_1", "alice");
        UserAccount user = new UserAccount("usr_1", "alice", "alice@example.com", null);
        user.setStatus(UserStatus.DISABLED);

        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.of(binding));
        when(userRepo.findById("usr_1")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> service.createPendingUserIfAbsent(claims))
                .isInstanceOf(AccountDisabledException.class);
    }

    @Test
    void createPendingUserIfAbsent_existingPendingBinding_throwsAccountPending() {
        OAuthClaims claims = new OAuthClaims(
                "github", "gh_1", "alice@example.com", true, "alice", Map.of()
        );
        IdentityBinding binding = new IdentityBinding("usr_1", "github", "gh_1", "alice");
        UserAccount user = new UserAccount("usr_1", "alice", "alice@example.com", null);
        user.setStatus(UserStatus.PENDING);

        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.of(binding));
        when(userRepo.findById("usr_1")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> service.createPendingUserIfAbsent(claims))
                .isInstanceOf(AccountPendingException.class);
        verify(userRepo, never()).save(any(UserAccount.class));
        verify(bindingRepo, never()).save(any(IdentityBinding.class));
    }

    @Test
    void createPendingUserIfAbsent_existingMergedBinding_throwsAccountMerged() {
        OAuthClaims claims = new OAuthClaims(
                "github", "gh_1", "alice@example.com", true, "alice", Map.of()
        );
        IdentityBinding binding = new IdentityBinding("usr_1", "github", "gh_1", "alice");
        UserAccount user = new UserAccount("usr_1", "alice", "alice@example.com", null);
        user.setStatus(UserStatus.MERGED);

        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.of(binding));
        when(userRepo.findById("usr_1")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> service.createPendingUserIfAbsent(claims))
                .isInstanceOf(AccountMergedException.class);
    }

    @Test
    void createPendingUserIfAbsent_existingSystemBinding_throwsSystemAccountLogin() {
        OAuthClaims claims = new OAuthClaims(
                "github", "gh_1", "alice@example.com", true, "alice", Map.of()
        );
        IdentityBinding binding = new IdentityBinding("system_1", "github", "gh_1", "system");
        UserAccount user = UserAccount.systemAccount("system_1", "system", null, null);

        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.of(binding));
        when(userRepo.findById("system_1")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> service.createPendingUserIfAbsent(claims))
                .isInstanceOf(SystemAccountLoginException.class);
    }

    @Test
    void createPendingUserIfAbsent_unverifiedEmailDoesNotPopulateAccount() {
        OAuthClaims claims = new OAuthClaims(
                "github", "gh_1", "unverified@example.com", false, "alice", Map.of()
        );
        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1")).thenReturn(Optional.empty());
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.createPendingUserIfAbsent(claims);

        ArgumentCaptor<UserAccount> userCaptor = ArgumentCaptor.forClass(UserAccount.class);
        verify(userRepo).save(userCaptor.capture());
        assertThat(userCaptor.getValue().getEmail()).isNull();
    }

    @Test
    void bindOrCreate_concurrentInsertReturnsWinningPrincipal() {
        OAuthClaims claims = new OAuthClaims(
                "github", "gh_1", "alice@example.com", true, "alice", Map.of()
        );
        IdentityBinding winningBinding = new IdentityBinding("usr_winner", "github", "gh_1", "alice");
        UserAccount winningUser = new UserAccount("usr_winner", "alice", "alice@example.com", null);
        winningUser.setStatus(UserStatus.ACTIVE);

        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1"))
                .thenReturn(Optional.empty(), Optional.of(winningBinding));
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(bindingRepo.saveAndFlush(any(IdentityBinding.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate binding"));
        when(userRepo.findById("usr_winner")).thenReturn(Optional.of(winningUser));
        when(roleBindingRepo.findByUserId("usr_winner")).thenReturn(List.of());

        PlatformPrincipal principal = service.bindOrCreate(claims, UserStatus.ACTIVE);

        assertThat(principal.userId()).isEqualTo("usr_winner");
        assertThat(principal.platformRoles()).containsExactly("USER");
        verify(globalNamespaceMembershipService, never()).ensureMember(any());
        verify(eventPublisher, never()).publishEvent(any());
    }

    @Test
    void bindOrCreate_rethrowsUnexpectedIntegrityFailureWhenNoWinnerExists() {
        OAuthClaims claims = new OAuthClaims(
                "github", "gh_1", "alice@example.com", true, "alice", Map.of()
        );
        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1"))
                .thenReturn(Optional.empty(), Optional.empty());
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(bindingRepo.saveAndFlush(any(IdentityBinding.class)))
                .thenThrow(new DataIntegrityViolationException("unrelated integrity failure"));

        assertThatThrownBy(() -> service.bindOrCreate(claims, UserStatus.ACTIVE))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("unrelated integrity failure");
    }

    @Test
    void createPendingUserIfAbsent_concurrentInsertUsesWinningAccountState() {
        OAuthClaims claims = new OAuthClaims(
                "github", "gh_1", "alice@example.com", true, "alice", Map.of()
        );
        IdentityBinding winningBinding = new IdentityBinding("usr_winner", "github", "gh_1", "alice");
        UserAccount winningUser = new UserAccount("usr_winner", "alice", "alice@example.com", null);
        winningUser.setStatus(UserStatus.PENDING);

        when(bindingRepo.findByProviderCodeAndSubject("github", "gh_1"))
                .thenReturn(Optional.empty(), Optional.of(winningBinding));
        when(userRepo.save(any(UserAccount.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(bindingRepo.saveAndFlush(any(IdentityBinding.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate binding"));
        when(userRepo.findById("usr_winner")).thenReturn(Optional.of(winningUser));

        assertThatThrownBy(() -> service.createPendingUserIfAbsent(claims))
                .isInstanceOf(AccountPendingException.class);
    }

    private static final class ImmediateTransactionOperations implements TransactionOperations {
        @Override
        public <T> T execute(TransactionCallback<T> action) {
            return action.doInTransaction(null);
        }
    }
}
