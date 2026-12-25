package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.rbac.RbacService;
import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.namespace.NamespaceRepository;
import com.iflytek.skillhub.domain.namespace.NamespaceRole;
import com.iflytek.skillhub.domain.namespace.NamespaceService;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillRepository;
import com.iflytek.skillhub.domain.skill.SkillVisibility;
import com.iflytek.skillhub.domain.skill.service.SkillLifecycleProjectionService;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.dto.SkillSummaryResponse;
import com.iflytek.skillhub.dto.SkillPublisherProfileResponse;
import com.iflytek.skillhub.repository.SkillPublisherProfileQueryRepository;
import com.iflytek.skillhub.search.SearchQuery;
import com.iflytek.skillhub.search.SkillSearchSource;
import com.iflytek.skillhub.search.SearchQueryService;
import com.iflytek.skillhub.search.SearchResult;
import com.iflytek.skillhub.search.SearchVisibilityScope;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Application service that assembles discovery responses from search matches.
 *
 * <p>{@link com.iflytek.skillhub.search.SearchQueryService} remains the match
 * engine, while this service enriches matched ids into API-facing summaries.
 * Authoritative detail, version, and file reads remain in
 * {@link com.iflytek.skillhub.domain.skill.service.SkillQueryService}.
 */
@Service
public class SkillSearchAppService {

    private final SearchQueryService searchQueryService;
    private final SkillRepository skillRepository;
    private final NamespaceRepository namespaceRepository;
    private final NamespaceService namespaceService;
    private final SkillLifecycleProjectionService skillLifecycleProjectionService;
    private final ComplianceSnapshotProjectionService complianceSnapshotProjectionService;
    private final RbacService rbacService;
    private final UserAccountRepository userAccountRepository;
    private final SkillSuiteMembershipProjectionService suiteMembershipProjection;
    private final SkillPublisherProfileQueryRepository publisherProfiles;

    public SkillSearchAppService(
            SearchQueryService searchQueryService,
            SkillRepository skillRepository,
            NamespaceRepository namespaceRepository,
            NamespaceService namespaceService,
            SkillLifecycleProjectionService skillLifecycleProjectionService,
            RbacService rbacService) {
        this(
                searchQueryService,
                skillRepository,
                namespaceRepository,
                namespaceService,
                skillLifecycleProjectionService,
                new ComplianceSnapshotProjectionService(new com.fasterxml.jackson.databind.ObjectMapper()),
                rbacService,
                null
        );
    }

    public SkillSearchAppService(
            SearchQueryService searchQueryService,
            SkillRepository skillRepository,
            NamespaceRepository namespaceRepository,
            NamespaceService namespaceService,
            SkillLifecycleProjectionService skillLifecycleProjectionService,
            ComplianceSnapshotProjectionService complianceSnapshotProjectionService,
            RbacService rbacService,
            UserAccountRepository userAccountRepository) {
        this(searchQueryService, skillRepository, namespaceRepository, namespaceService,
                skillLifecycleProjectionService, complianceSnapshotProjectionService, rbacService,
                userAccountRepository, null);
    }

    public SkillSearchAppService(
            SearchQueryService searchQueryService,
            SkillRepository skillRepository,
            NamespaceRepository namespaceRepository,
            NamespaceService namespaceService,
            SkillLifecycleProjectionService skillLifecycleProjectionService,
            ComplianceSnapshotProjectionService complianceSnapshotProjectionService,
            RbacService rbacService,
            UserAccountRepository userAccountRepository,
            SkillSuiteMembershipProjectionService suiteMembershipProjection) {
        this(searchQueryService, skillRepository, namespaceRepository, namespaceService,
                skillLifecycleProjectionService, complianceSnapshotProjectionService, rbacService,
                userAccountRepository, suiteMembershipProjection, null);
    }

    @Autowired
    public SkillSearchAppService(
            SearchQueryService searchQueryService, SkillRepository skillRepository,
            NamespaceRepository namespaceRepository, NamespaceService namespaceService,
            SkillLifecycleProjectionService skillLifecycleProjectionService,
            ComplianceSnapshotProjectionService complianceSnapshotProjectionService,
            RbacService rbacService, UserAccountRepository userAccountRepository,
            SkillSuiteMembershipProjectionService suiteMembershipProjection,
            SkillPublisherProfileQueryRepository publisherProfiles) {
        this.publisherProfiles = publisherProfiles;
        this.suiteMembershipProjection = suiteMembershipProjection;
        this.searchQueryService = searchQueryService;
        this.skillRepository = skillRepository;
        this.namespaceRepository = namespaceRepository;
        this.namespaceService = namespaceService;
        this.skillLifecycleProjectionService = skillLifecycleProjectionService;
        this.complianceSnapshotProjectionService = complianceSnapshotProjectionService;
        this.rbacService = rbacService;
        this.userAccountRepository = userAccountRepository;
    }

    public record SearchResponse(
            List<SkillSummaryResponse> items,
            long total,
            int page,
            int size
    ) {}

    public SearchResponse search(
            String keyword,
            String namespaceSlug,
            String sortBy,
            int page,
            int size,
            String userId,
            Map<Long, NamespaceRole> userNsRoles) {
        return search(keyword, namespaceSlug, sortBy, page, size, List.of(), userId, userNsRoles);
    }

    public SearchResponse search(
            String keyword,
            String namespaceSlug,
            String sortBy,
            int page,
            int size,
            List<String> labelSlugs,
            String userId,
            Map<Long, NamespaceRole> userNsRoles) {

        return search(keyword, namespaceSlug, sortBy, page, size, labelSlugs, userId, userNsRoles, SkillSearchSource.ALL);
    }

    public SearchResponse search(
            String keyword, String namespaceSlug, String sortBy, int page, int size,
            List<String> labelSlugs, String userId, Map<Long, NamespaceRole> userNsRoles,
            SkillSearchSource source) {
        return search(keyword, namespaceSlug, sortBy, page, size, labelSlugs, userId, userNsRoles, source, false);
    }

    public SearchResponse search(
            String keyword, String namespaceSlug, String sortBy, int page, int size,
            List<String> labelSlugs, String userId, Map<Long, NamespaceRole> userNsRoles,
            SkillSearchSource source, boolean publicOnly) {
        Long namespaceId = resolveNamespaceId(namespaceSlug, userId, userNsRoles);
        boolean platformWide = userId != null && rbacService.getUserRoleCodes(userId).contains("SUPER_ADMIN");
        SearchVisibilityScope scope = buildVisibilityScope(userId, userNsRoles, platformWide);
        return searchVisibleSkills(keyword, namespaceId, sortBy != null ? sortBy : "newest", page, size, labelSlugs, scope, source, publicOnly);
    }

    /** Compatibility clients retain their normal audience even when the caller administers the portal. */
    public SearchResponse searchForCompatibility(
            String keyword, String namespaceSlug, String sortBy, int page, int size,
            String userId, Map<Long, NamespaceRole> userNsRoles) {
        Long namespaceId = resolveNamespaceId(namespaceSlug, userId, userNsRoles);
        return searchVisibleSkills(keyword, namespaceId, sortBy, page, size, List.of(),
                buildVisibilityScope(userId, userNsRoles, false), SkillSearchSource.ALL, false);
    }

    public SearchResponse searchInstallableLatest(
            String keyword,
            String namespaceSlug,
            String sortBy,
            int page,
            int size,
            String userId,
            Map<Long, NamespaceRole> userNsRoles) {
        Long namespaceId = resolveNamespaceId(namespaceSlug, userId, userNsRoles);
        SearchVisibilityScope scope = buildVisibilityScope(userId, userNsRoles, false);
        return searchVisibleSkills(keyword, namespaceId, sortBy != null ? sortBy : "newest", page, size, List.of(), scope, SkillSearchSource.ALL, false);
    }

    SearchQuery discoveryQuery(String task, String namespace, int limit, String userId,
            Map<Long, NamespaceRole> roles, SkillSearchSource source) {
        return new SearchQuery(task, resolveNamespaceId(namespace, userId, roles), buildVisibilityScope(userId, roles, false),
                "relevance", 0, limit, List.of(), true, source);
    }

    private Long resolveNamespaceId(String namespaceSlug, String userId, Map<Long, NamespaceRole> userNsRoles) {
        if (namespaceSlug == null || namespaceSlug.isBlank()) {
            return null;
        }
        return namespaceService.getNamespaceBySlugForRead(namespaceSlug, userId, userNsRoles != null ? userNsRoles : Map.of()).getId();
    }

    private SearchVisibilityScope buildVisibilityScope(
            String userId, Map<Long, NamespaceRole> userNsRoles, boolean platformWide) {
        if (userId == null) {
            return SearchVisibilityScope.anonymous();
        }

        Map<Long, NamespaceRole> normalizedRoles = userNsRoles != null ? userNsRoles : Map.of();
        Set<Long> memberNamespaceIds = normalizedRoles.keySet();
        Set<Long> adminNamespaceIds = normalizedRoles.entrySet().stream()
                .filter(e -> e.getValue() == NamespaceRole.ADMIN)
                .map(Map.Entry::getKey)
                .collect(java.util.stream.Collectors.toSet());
        adminNamespaceIds.addAll(normalizedRoles.entrySet().stream()
                .filter(e -> e.getValue() == NamespaceRole.OWNER)
                .map(Map.Entry::getKey)
                .toList());

        return new SearchVisibilityScope(userId, memberNamespaceIds, adminNamespaceIds, platformWide);
    }

    private SearchResponse searchVisibleSkills(
            String keyword,
            Long namespaceId,
            String sortBy,
            int page,
            int size,
            List<String> labelSlugs,
            SearchVisibilityScope scope,
            SkillSearchSource source,
            boolean publicOnly) {
        // A search document can outlive the last published version. Filter before paging and counting.
        SearchResult result = searchQueryService.search(new SearchQuery(
                keyword,
                namespaceId,
                scope,
                sortBy,
                page,
                size,
                normalizeLabelSlugs(labelSlugs),
                true,
                source,
                publicOnly
        ));
        List<SkillSummaryResponse> pageItems = mapVisibleSkillSummaries(result.skillIds(), scope.userId());
        if (suiteMembershipProjection != null) {
            pageItems = suiteMembershipProjection.enrich(pageItems, scope.userId());
        }
        return new SearchResponse(pageItems, result.total(), page, size);
    }

    private List<String> normalizeLabelSlugs(List<String> labelSlugs) {
        if (labelSlugs == null || labelSlugs.isEmpty()) {
            return List.of();
        }
        return labelSlugs.stream()
                .filter(value -> value != null && !value.isBlank())
                .map(value -> value.trim().toLowerCase(java.util.Locale.ROOT))
                .distinct()
                .toList();
    }

    List<SkillSummaryResponse> mapVisibleSkillSummaries(List<Long> skillIds, String userId) {
        if (skillIds.isEmpty()) {
            return List.of();
        }

        List<Skill> matchedSkills = skillRepository.findByIdIn(skillIds);
        Map<Long, Skill> skillsById = matchedSkills.stream()
                .collect(Collectors.toMap(Skill::getId, Function.identity()));

        List<Long> namespaceIds = matchedSkills.stream()
                .map(Skill::getNamespaceId)
                .distinct()
                .toList();
        Map<Long, Namespace> namespacesById = namespaceIds.isEmpty()
                ? Map.of()
                : namespaceRepository.findByIdIn(namespaceIds).stream()
                .collect(Collectors.toMap(Namespace::getId, Function.identity()));
        // Namespace-owned skills have no owner user, even when a maintainer is assigned.
        List<String> ownerIds = matchedSkills.stream()
                .map(Skill::getOwnerId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        Map<String, UserAccount> ownersById = userAccountRepository == null || ownerIds.isEmpty()
                ? Map.of()
                : userAccountRepository.findByIdIn(ownerIds)
                .stream().collect(Collectors.toMap(UserAccount::getId, Function.identity()));
        Map<Long, SkillLifecycleProjectionService.Projection> projectionsBySkillId =
                skillLifecycleProjectionService.projectPublishedSummaries(matchedSkills);
        Map<String, SkillPublisherProfileResponse> profilesByOwner = publisherProfiles == null || userId == null || ownersById.isEmpty()
                ? Map.of() : publisherProfiles.findByOwners(ownersById.values(), userId);

        return skillIds.stream()
                .map(skillsById::get)
                .filter(Objects::nonNull)
                .map(skill -> toSummaryResponse(
                        skill,
                        namespacesById,
                        ownersById,
                        profilesByOwner,
                        projectionsBySkillId.get(skill.getId()),
                        userId
                ))
                .toList();
    }

    private SkillSummaryResponse toSummaryResponse(
            Skill skill,
            Map<Long, Namespace> namespacesById,
            Map<String, UserAccount> ownersById,
            Map<String, SkillPublisherProfileResponse> profilesByOwner,
            SkillLifecycleProjectionService.Projection projection,
            String userId) {
        Namespace namespace = namespacesById.get(skill.getNamespaceId());
        String namespaceSlug = namespace != null ? namespace.getSlug() : null;
        String ownerId = skill.getOwnerId();
        UserAccount owner = ownerId == null ? null : ownersById.get(ownerId);
        boolean isOwner = ownerId != null && ownerId.equals(userId);
        SkillLifecycleProjectionService.VersionProjection headlineVersion = projection.headlineVersion();

        return new SkillSummaryResponse(
                skill.getId(),
                skill.getSlug(),
                skill.getDisplayName(),
                skill.getSummary(),
                skill.getVisibility().name(),
                skill.getStatus().name(),
                skill.getDownloadCount(),
                skill.getStarCount(),
                namespaceSlug,
                skill.getUpdatedAt(),
                ownerId,
                owner != null
                        ? owner.getDisplayName()
                        : null,
                false,
                toLifecycleVersion(projection.headlineVersion()),
                toLifecycleVersion(projection.publishedVersion()),
                toLifecycleVersion(projection.ownerPreviewVersion()),
                projection.resolutionMode().name(),
                headlineVersion != null
                        ? complianceSnapshotProjectionService.fromParsedMetadataJson(headlineVersion.parsedMetadataJson())
                        : null,
                null,
                skill.getVisibility() == SkillVisibility.PRIVATE && !isOwner
                        ? null : SkillAvatarUrls.current(skill, namespaceSlug)
        ).withOwnerAvatarUrl(owner != null ? owner.getAvatarUrl() : null)
                .withNamespaceDisplayName(namespace != null ? namespace.getDisplayName() : null)
                .withSource(skill.isGithubSyncManaged() ? "github" : "platform")
                .withPublisherProfile(ownerId == null ? null : profilesByOwner.get(ownerId));
    }

    private com.iflytek.skillhub.dto.SkillLifecycleVersionResponse toLifecycleVersion(
            SkillLifecycleProjectionService.VersionProjection projection) {
        if (projection == null) {
            return null;
        }
        return new com.iflytek.skillhub.dto.SkillLifecycleVersionResponse(
                projection.id(),
                projection.version(),
                projection.status(),
                projection.displayName(),
                projection.summary(), projection.syncRevision(), projection.submissionDate()
        );
    }

}
