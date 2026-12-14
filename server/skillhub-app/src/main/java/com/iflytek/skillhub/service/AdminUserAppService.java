package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.entity.Role;
import com.iflytek.skillhub.auth.entity.UserRoleBinding;
import com.iflytek.skillhub.auth.repository.RoleRepository;
import com.iflytek.skillhub.auth.repository.UserRoleBindingRepository;
import com.iflytek.skillhub.domain.event.NamespaceEnrollmentIdentityEvent;
import com.iflytek.skillhub.domain.event.UserActivatedEvent;
import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import com.iflytek.skillhub.domain.shared.exception.DomainForbiddenException;
import com.iflytek.skillhub.domain.shared.exception.DomainNotFoundException;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.domain.skill.handover.SkillHandoverService;
import com.iflytek.skillhub.domain.user.UserStatus;
import com.iflytek.skillhub.dto.AdminUserMutationResponse;
import com.iflytek.skillhub.dto.AdminUserSummaryResponse;
import com.iflytek.skillhub.dto.AdminUserProfileResponse;
import com.iflytek.skillhub.dto.PageResponse;
import com.iflytek.skillhub.notification.email.NotificationEmailPolicyProvider;
import com.iflytek.skillhub.notification.email.delivery.NotificationEmailCancellation;
import com.iflytek.skillhub.notification.domain.NotificationCategory;
import com.iflytek.skillhub.repository.AdminUserSearchRepository;
import com.iflytek.skillhub.repository.AdminUserStatisticsQueryRepository;
import com.iflytek.skillhub.dto.AdminUserStatisticsResponse;
import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Administrative user-management application service built around the main
 * search and mutation use cases exposed by the admin API.
 */
@Service
public class AdminUserAppService {

    private static final Set<UserStatus> MANAGEABLE_STATUSES = Set.of(UserStatus.ACTIVE, UserStatus.DISABLED);
    private static final String SUPER_ADMIN_ROLE = "SUPER_ADMIN";
    private static final String USER_ROLE = "USER";

    private final AdminUserSearchRepository adminUserSearchRepository;
    private final AdminUserStatisticsQueryRepository statisticsRepository;
    private final UserAccountRepository userAccountRepository;
    private final UserRoleBindingRepository userRoleBindingRepository;
    private final RoleRepository roleRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final NotificationEmailPolicyProvider emailPolicy;
    private final NotificationEmailCancellation emailCancellation;
    private final com.iflytek.skillhub.notification.email.NotificationEmailAccountLifecycle emailLifecycle;
    private final SkillHandoverService handoverService;

    public AdminUserAppService(
            AdminUserSearchRepository adminUserSearchRepository,
            AdminUserStatisticsQueryRepository statisticsRepository,
            UserAccountRepository userAccountRepository,
            UserRoleBindingRepository userRoleBindingRepository,
            RoleRepository roleRepository,
            ApplicationEventPublisher eventPublisher,
            NotificationEmailPolicyProvider emailPolicy,
            NotificationEmailCancellation emailCancellation,
            com.iflytek.skillhub.notification.email.NotificationEmailAccountLifecycle emailLifecycle,
            SkillHandoverService handoverService) {
        this.adminUserSearchRepository = adminUserSearchRepository;
        this.statisticsRepository = statisticsRepository;
        this.userAccountRepository = userAccountRepository;
        this.userRoleBindingRepository = userRoleBindingRepository;
        this.roleRepository = roleRepository;
        this.eventPublisher = eventPublisher;
        this.emailPolicy = emailPolicy;
        this.emailCancellation = emailCancellation;
        this.emailLifecycle = emailLifecycle;
        this.handoverService = handoverService;
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminUserSummaryResponse> listUsers(String search, String status, String role, int page, int size, Set<String> viewerRoles) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<UserAccount> result = adminUserSearchRepository.search(
                search,
                StringUtils.hasText(status) ? parseStatus(status) : null,
                StringUtils.hasText(role) ? normalizeRoleCode(role) : null,
                pageable
        );
        List<String> userIds = result.getContent().stream().map(UserAccount::getId).toList();
        Map<String, List<String>> rolesByUserId = UserProfileRoles.load(userRoleBindingRepository, userIds);
        Map<String, Long> skillCounts = adminUserSearchRepository.countSkillsByOwnerId(userIds);
        Map<String, AdminUserStatisticsResponse> statistics = statisticsRepository.summarize(userIds, Instant.now());

        List<AdminUserSummaryResponse> items = result.getContent().stream()
                .map(user -> new AdminUserSummaryResponse(
                        user.getId(),
                        user.getDisplayName(),
                        user.getAvatarUrl(),
                        user.getEmail(),
                        user.getStatus().name(),
                        rolesByUserId.getOrDefault(user.getId(), List.of()),
                        user.getCreatedAt(),
                        user.getUpdatedAt(),
                        user.getDepartment(),
                        user.getJobLevel(),
                        user.getHireDate(),
                        AdminUserProfileResponse.from(user, viewerRoles),
                        skillCounts.getOrDefault(user.getId(), 0L),
                        statistics.getOrDefault(user.getId(), AdminUserStatisticsResponse.EMPTY)))
                .toList();

        return new PageResponse<>(items, result.getTotalElements(), result.getNumber(), result.getSize());
    }

    @Transactional(readOnly = true)
    public AdminUserProfileResponse profile(String userId, Set<String> viewerRoles) {
        return AdminUserProfileResponse.from(loadUser(userId), viewerRoles);
    }

    @Transactional
    public AdminUserMutationResponse updateUserRole(String userId, String roleCode, Set<String> actorPlatformRoles) {
        UserAccount user = userAccountRepository.findLockedFreshById(userId)
                .orElseThrow(() -> new DomainNotFoundException("error.admin.user.notFound", userId));
        rejectSystemAccountMutation(user);
        String normalizedRoleCode = normalizeRoleCode(roleCode);
        boolean targetHasSuperAdminRole = userRoleBindingRepository.findByUserId(user.getId()).stream()
                .anyMatch(binding -> SUPER_ADMIN_ROLE.equals(binding.getRole().getCode()));

        if ((SUPER_ADMIN_ROLE.equals(normalizedRoleCode) || targetHasSuperAdminRole)
                && (actorPlatformRoles == null || !actorPlatformRoles.contains(SUPER_ADMIN_ROLE))) {
            throw new DomainForbiddenException("error.admin.user.role.superAdmin.assignDenied");
        }

        userRoleBindingRepository.deleteByUserId(user.getId());

        if (!USER_ROLE.equals(normalizedRoleCode)) {
            Role role = roleRepository.findByCode(normalizedRoleCode)
                    .orElseThrow(() -> new DomainBadRequestException("error.admin.user.role.invalid", roleCode));
            userRoleBindingRepository.save(new UserRoleBinding(user.getId(), role));
        }

        return new AdminUserMutationResponse(user.getId(), normalizedRoleCode, user.getStatus().name());
    }

    @Transactional
    public AdminUserMutationResponse updateUserStatus(String userId, String status) {
        // Same lock order as email sending authorization, so disabling wins before authorization or follows it.
        emailPolicy.lockCurrent();
        UserAccount user = userAccountRepository.findLockedFreshById(userId)
                .orElseThrow(() -> new DomainNotFoundException("error.admin.user.notFound", userId));
        rejectSystemAccountMutation(user);
        UserStatus nextStatus = parseManageableStatus(status);
        UserStatus previousStatus = user.getStatus();
        user.setStatus(nextStatus);
        userAccountRepository.save(user);
        if (previousStatus == UserStatus.PENDING && nextStatus == UserStatus.DISABLED) {
            eventPublisher.publishEvent(new NamespaceEnrollmentIdentityEvent.Pending(userId));
        }
        if (nextStatus != UserStatus.ACTIVE) {
            handoverService.invalidateForAccountStatus(userId, "ACCOUNT_INACTIVE");
        }
        if (nextStatus != UserStatus.ACTIVE) {
            emailCancellation.cancelCategories(userId, Set.of(NotificationCategory.values()));
        }
        if (nextStatus == UserStatus.ACTIVE && previousStatus != UserStatus.ACTIVE) {
            emailLifecycle.markActive(userId);
            eventPublisher.publishEvent(new NamespaceEnrollmentIdentityEvent.Approved(
                    userId, previousStatus == UserStatus.PENDING));
            eventPublisher.publishEvent(
                    new UserActivatedEvent(user.getId(), user.getDisplayName(), user.getEmail()));
        }
        return new AdminUserMutationResponse(user.getId(), null, nextStatus.name());
    }

    private UserStatus parseManageableStatus(String status) {
        UserStatus parsedStatus = parseStatus(status);
        if (!MANAGEABLE_STATUSES.contains(parsedStatus)) {
            throw new DomainBadRequestException("error.admin.user.status.unsupported");
        }
        return parsedStatus;
    }

    private UserStatus parseStatus(String status) {
        try {
            return UserStatus.valueOf(status.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new DomainBadRequestException("error.admin.user.status.invalid", status);
        }
    }

    private String normalizeRoleCode(String roleCode) {
        if (!StringUtils.hasText(roleCode)) {
            throw new DomainBadRequestException("error.admin.user.role.invalid", roleCode);
        }
        return roleCode.trim().toUpperCase(Locale.ROOT);
    }

    private UserAccount loadUser(String userId) {
        return userAccountRepository.findById(userId)
                .orElseThrow(() -> new DomainNotFoundException("error.admin.user.notFound", userId));
    }

    private void rejectSystemAccountMutation(UserAccount user) {
        if (user.isSystemAccount()) {
            throw new DomainForbiddenException("error.admin.user.systemAccount.immutable");
        }
    }
}
