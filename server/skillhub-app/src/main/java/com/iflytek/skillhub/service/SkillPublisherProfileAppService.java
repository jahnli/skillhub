package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.auth.entity.IdentityBinding;
import com.iflytek.skillhub.auth.local.LocalCredential;
import com.iflytek.skillhub.auth.local.LocalCredentialRepository;
import com.iflytek.skillhub.auth.repository.IdentityBindingRepository;
import com.iflytek.skillhub.auth.repository.UserRoleBindingRepository;
import com.iflytek.skillhub.domain.namespace.NamespaceRole;
import com.iflytek.skillhub.domain.shared.exception.DomainNotFoundException;
import com.iflytek.skillhub.domain.skill.service.SkillQueryService;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.dto.SkillPublisherProfileResponse;
import com.iflytek.skillhub.exception.UnauthorizedException;
import java.util.Map;
import java.util.Set;
import java.util.Comparator;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SkillPublisherProfileAppService {
    private final SkillQueryService skills;
    private final UserAccountRepository users;
    private final LocalCredentialRepository credentials;
    private final IdentityBindingRepository identities;
    private final UserRoleBindingRepository roles;

    public SkillPublisherProfileAppService(SkillQueryService skills, UserAccountRepository users,
            LocalCredentialRepository credentials, IdentityBindingRepository identities,
            UserRoleBindingRepository roles) {
        this.skills = skills;
        this.users = users;
        this.credentials = credentials;
        this.identities = identities;
        this.roles = roles;
    }

    @Transactional(readOnly = true)
    public SkillPublisherProfileResponse getProfile(String namespace, String slug, Long skillId,
            PlatformPrincipal viewer, Map<Long, NamespaceRole> namespaceRoles) {
        if (viewer == null) throw new UnauthorizedException("error.auth.required");
        Set<String> viewerRoles = viewer.platformRoles() == null ? Set.of() : viewer.platformRoles();
        // Resolve the owner only after the existing skill visibility/namespace checks succeed.
        var skill = skills.getSkillDetail(namespace, slug, skillId, viewer.userId(),
                namespaceRoles == null ? Map.of() : namespaceRoles, viewerRoles);
        var account = users.findById(skill.ownerId())
                .orElseThrow(() -> new DomainNotFoundException("error.admin.user.notFound", skill.ownerId()));
        // Explicit projection: no credentials, identity-provider IDs, account controls or pending changes.
        return SkillPublisherProfileResponse.fromAccount(account, username(account.getId()),
                roles.findByUserId(account.getId()).stream()
                        .map(binding -> binding.getRole().getCode()).collect(Collectors.toSet()),
                viewerRoles.contains("SUPER_ADMIN"));
    }

    private String username(String userId) {
        // Use a saved login name, never an opaque user/subject ID as a fallback.
        return credentials.findByUserId(userId).map(LocalCredential::getUsername)
                .orElseGet(() -> identities.findByUserId(userId).stream()
                        .filter(binding -> binding.getLoginName() != null && !binding.getLoginName().isBlank())
                        .sorted(Comparator.comparing(IdentityBinding::getProviderCode)
                                .thenComparing(IdentityBinding::getLoginName))
                        .map(IdentityBinding::getLoginName).findFirst().orElse(null));
    }

}
