package com.iflytek.skillhub.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.domain.user.ProfileChangeRequest;
import com.iflytek.skillhub.domain.user.ProfileChangeRequestRepository;
import com.iflytek.skillhub.domain.user.ProfileChangeStatus;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.domain.user.ProfileFieldPolicyConfig;
import com.iflytek.skillhub.dto.ApiResponse;
import com.iflytek.skillhub.dto.ApiResponseFactory;
import com.iflytek.skillhub.dto.FieldPolicyResponse;
import com.iflytek.skillhub.dto.PendingChangesResponse;
import com.iflytek.skillhub.dto.UserProfileResponse;
import com.iflytek.skillhub.exception.UnauthorizedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * REST controller for the current user's read-only profile.
 *
 * <p>Requires authentication and only returns the authenticated user's profile.
 */
@RestController
@RequestMapping("/api/v1/user/profile")
public class UserProfileController extends BaseApiController {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final TypeReference<Map<String, String>> MAP_TYPE = new TypeReference<>() {};

    private final UserAccountRepository userAccountRepository;
    private final ProfileChangeRequestRepository changeRequestRepository;
    private final ProfileFieldPolicyConfig fieldPolicyConfig;

    public UserProfileController(ApiResponseFactory responseFactory,
                                  UserAccountRepository userAccountRepository,
                                  ProfileChangeRequestRepository changeRequestRepository,
                                  ProfileFieldPolicyConfig fieldPolicyConfig) {
        super(responseFactory);
        this.userAccountRepository = userAccountRepository;
        this.changeRequestRepository = changeRequestRepository;
        this.fieldPolicyConfig = fieldPolicyConfig;
    }

    /**
     * Get the current user's profile, including any pending change request.
     */
    @GetMapping
    public ApiResponse<UserProfileResponse> getProfile(
            @AuthenticationPrincipal PlatformPrincipal principal) {
        requireAuth(principal);

        UserAccount user = userAccountRepository.findById(principal.userId())
                .orElseThrow(() -> new UnauthorizedException("error.auth.required"));

        // Look up the most recent PENDING or REJECTED change request
        PendingChangesResponse pendingChanges = changeRequestRepository
                .findFirstByUserIdAndStatusInOrderByCreatedAtDesc(
                        principal.userId(),
                        List.of(ProfileChangeStatus.PENDING, ProfileChangeStatus.REJECTED))
                .map(this::toPendingChangesResponse)
                .orElse(null);

        String displayName = user.getDisplayName();
        String avatarUrl = user.getAvatarUrl();
        if (pendingChanges != null && ProfileChangeStatus.PENDING.name().equals(pendingChanges.status())) {
            displayName = pendingChanges.changes().getOrDefault("displayName", displayName);
            avatarUrl = pendingChanges.changes().getOrDefault("avatarUrl", avatarUrl);
        }

        // Keep the response shape while preventing legacy clients from offering edits.
        Map<String, FieldPolicyResponse> fieldPolicies = new LinkedHashMap<>();
        fieldPolicyConfig.fieldPolicies().keySet().forEach(field ->
                fieldPolicies.put(field, new FieldPolicyResponse(false, false)));

        var response = new UserProfileResponse(
                displayName,
                avatarUrl,
                user.getEmail(),
                user.getCompany(),
                user.getDepartment(),
                user.getEmployeeNumber(),
                user.getJobTitle(),
                user.getPhone(),
                user.getPreferredLanguage(),
                user.getCasdoorProfile(),
                pendingChanges,
                fieldPolicies
        );
        return ok("response.success.read", response);
    }

    /**
     * Convert a ProfileChangeRequest entity to the pending changes response DTO.
     */
    private PendingChangesResponse toPendingChangesResponse(ProfileChangeRequest request) {
        try {
            Map<String, String> changes = MAPPER.readValue(request.getChanges(), MAP_TYPE);
            return new PendingChangesResponse(
                    request.getStatus().name(),
                    changes,
                    request.getReviewComment(),
                    request.getCreatedAt()
            );
        } catch (Exception e) {
            // Malformed JSON in DB — return null rather than breaking the GET endpoint
            return null;
        }
    }

    /** Guard — throw 401 if principal is missing. */
    private void requireAuth(PlatformPrincipal principal) {
        if (principal == null) {
            throw new UnauthorizedException("error.auth.required");
        }
    }
}
