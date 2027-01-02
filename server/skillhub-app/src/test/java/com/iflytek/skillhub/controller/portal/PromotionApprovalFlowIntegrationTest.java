package com.iflytek.skillhub.controller.portal;

import com.iflytek.skillhub.SkillhubApplication;
import com.iflytek.skillhub.TestRedisConfig;
import com.iflytek.skillhub.auth.device.DeviceAuthService;
import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.auth.rbac.RbacService;
import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.namespace.NamespaceType;
import com.iflytek.skillhub.domain.review.PromotionRequest;
import com.iflytek.skillhub.domain.review.PromotionRequestKind;
import com.iflytek.skillhub.domain.review.ReviewTaskStatus;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillVersion;
import com.iflytek.skillhub.domain.skill.SkillVersionStatus;
import com.iflytek.skillhub.domain.skill.SkillVisibility;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.infra.jpa.NamespaceJpaRepository;
import com.iflytek.skillhub.infra.jpa.PromotionRequestJpaRepository;
import com.iflytek.skillhub.infra.jpa.SkillJpaRepository;
import com.iflytek.skillhub.infra.jpa.SkillVersionJpaRepository;
import com.iflytek.skillhub.infra.jpa.UserAccountJpaRepository;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import com.iflytek.skillhub.support.PostgresTestImage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(classes = SkillhubApplication.class)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestRedisConfig.class)
@Testcontainers
class PromotionApprovalFlowIntegrationTest {

    @Container
    private static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>(PostgresTestImage.name());

    @DynamicPropertySource
    static void configurePostgres(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        registry.add("spring.jpa.database-platform", () -> "org.hibernate.dialect.PostgreSQLDialect");
        registry.add("spring.flyway.enabled", () -> true);
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    private static final String SUBMITTER_ID = "promotion-owner";
    private static final String REVIEWER_ID = "docker-admin";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private UserAccountJpaRepository userAccountRepository;

    @Autowired
    private NamespaceJpaRepository namespaceRepository;

    @Autowired
    private SkillJpaRepository skillRepository;

    @Autowired
    private SkillVersionJpaRepository skillVersionRepository;

    @Autowired
    private PromotionRequestJpaRepository promotionRequestRepository;

    @MockitoBean
    private DeviceAuthService deviceAuthService;

    @MockitoBean
    private RbacService rbacService;

    @BeforeEach
    void setUp() {
        when(rbacService.getUserRoleCodes(REVIEWER_ID)).thenReturn(Set.of("SUPER_ADMIN"));
    }

    @Test
    void historicalLinksCannotBeManagedFromEitherApi() throws Exception {
        for (var prefix : List.of("/api/web", "/api/v1")) {
            for (var path : List.of("", "/source/1/direct", "/1/approve", "/1/reject")) {
                mockMvc.perform(post(prefix + "/promotion-revocations" + path)
                                .contentType("application/json").content("{}")
                                .with(authentication(portalAuth(REVIEWER_ID, "SUPER_ADMIN"))).with(csrf()))
                        .andExpect(status().isForbidden());
            }
            mockMvc.perform(get(prefix + "/promotions/source/1/state")
                            .with(authentication(portalAuth(REVIEWER_ID, "SUPER_ADMIN"))))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    @Transactional
    void superAdminCannotApproveAnOutstandingRequest() throws Exception {
        PromotionGraph graph = createPromotionGraph();

        mockMvc.perform(post("/api/web/promotions/" + graph.request().getId() + "/approve")
                        .contentType("application/json")
                        .content("{\"comment\":\"ship it\"}")
                        .with(authentication(portalAuth(REVIEWER_ID, "SUPER_ADMIN")))
                        .with(csrf()))
                .andExpect(status().isForbidden());

        PromotionRequest savedRequest = promotionRequestRepository.findAllById(List.of(graph.request().getId()))
                .stream()
                .findFirst()
                .orElseThrow();
        assertThat(savedRequest.getStatus()).isEqualTo(ReviewTaskStatus.PENDING);
        assertThat(savedRequest.getTargetSkillId()).isNull();
        assertThat(skillRepository.findByNamespaceIdAndSlug(
                graph.globalNamespace().getId(), graph.sourceSkill().getSlug())).isEmpty();
    }

    @Test
    @Transactional
    void retirementClosesOnlyPendingPromotionsAndAuditsEachOnce() throws Exception {
        PromotionRequest initial = createPromotionGraph().request();
        PromotionGraph approved = createPromotionGraph();
        Skill source = approved.sourceSkill();
        Skill target = new Skill(approved.globalNamespace().getId(), source.getSlug(), SUBMITTER_ID, SkillVisibility.PUBLIC);
        target.setSourceSkillId(source.getId());
        target.setDisplayName(source.getDisplayName());
        target.setCreatedBy(SUBMITTER_ID);
        target.setUpdatedBy(SUBMITTER_ID);
        target = skillRepository.saveAndFlush(target);
        approved.request().setTargetSkillId(target.getId());
        markPromotionHistory(approved.request(), ReviewTaskStatus.APPROVED, Instant.now());
        PromotionRequest rejected = createPromotionGraph().request();
        markPromotionHistory(rejected, ReviewTaskStatus.REJECTED, Instant.now());
        PromotionRequest update = new PromotionRequest(source.getId(), approved.sourceVersion().getId(),
                approved.globalNamespace().getId(), SUBMITTER_ID);
        update.setRequestKind(PromotionRequestKind.UPDATE);
        update.setTargetSkillId(target.getId());
        update = promotionRequestRepository.saveAndFlush(update);
        assertThat(update.getId()).isNotNull();
        jdbcTemplate.update("""
                INSERT INTO promotion_revocation_request (initial_promotion_request_id, source_skill_id,
                    target_skill_id, source_namespace_id, target_namespace_id, skill_slug, submitted_by)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """, approved.request().getId(), source.getId(), target.getId(), source.getNamespaceId(),
                target.getNamespaceId(), source.getSlug(), SUBMITTER_ID);

        String migration = new ClassPathResource("db/migration/V184__retire_skill_promotions.sql")
                .getContentAsString(StandardCharsets.UTF_8);
        jdbcTemplate.execute(migration);
        jdbcTemplate.execute(migration);

        for (PromotionRequest pending : List.of(initial, update)) {
            assertThat(jdbcTemplate.queryForObject("""
                    SELECT count(*) FROM promotion_request WHERE id = ? AND status = 'REJECTED'
                      AND reviewed_by IS NULL AND reviewed_at IS NOT NULL AND review_comment IS NOT NULL AND version = ?
                    """, Integer.class, pending.getId(), pending.getVersion() + 1)).isOne();
            assertThat(jdbcTemplate.queryForObject("""
                    SELECT count(*) FROM audit_log WHERE target_type = 'PROMOTION_REQUEST' AND target_id = ?
                      AND action = 'PROMOTION_REJECT' AND actor_user_id IS NULL AND result = 'SUCCESS'
                      AND detail_json->>'reason' = 'promotion.retired' AND detail_json->>'requestKind' = ?
                    """, Integer.class, pending.getId(), pending.getRequestKind().name())).isOne();
        }
        assertThat(jdbcTemplate.queryForObject("SELECT target_skill_id FROM promotion_request WHERE id = ? AND status = 'APPROVED'",
                Long.class, approved.request().getId())).isEqualTo(target.getId());
        assertThat(jdbcTemplate.queryForObject("SELECT review_comment FROM promotion_request WHERE id = ? AND status = 'REJECTED'",
                String.class, rejected.getId())).isEqualTo("rejected");
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM promotion_revocation_request WHERE target_skill_id = ?",
                String.class, target.getId())).isEqualTo("PENDING");
    }

    @Test
    @Transactional
    void listPromotions_sortsApprovedAndRejectedHistoryByReviewedAtWithNullsLastAndTieBreaker() throws Exception {
        when(rbacService.getUserRoleCodes(REVIEWER_ID)).thenReturn(Set.of("SUPER_ADMIN"));

        assertHistorySortForStatus(ReviewTaskStatus.APPROVED, "APPROVED");
        assertHistorySortForStatus(ReviewTaskStatus.REJECTED, "REJECTED");
    }

    private void assertHistorySortForStatus(ReviewTaskStatus reviewStatus, String statusParam) throws Exception {
        promotionRequestRepository.deleteAll();
        promotionRequestRepository.flush();

        PromotionGraph latest = createPromotionGraph();
        PromotionGraph sameTimeOlderId = createPromotionGraph();
        PromotionGraph sameTimeNewerId = createPromotionGraph();
        PromotionGraph legacyNullReviewedAt = createPromotionGraph();

        Instant sameReviewedAt = Instant.parse("2026-06-18T08:00:00Z");
        markPromotionHistory(latest.request(), reviewStatus, Instant.parse("2026-06-18T09:00:00Z"));
        markPromotionHistory(sameTimeOlderId.request(), reviewStatus, sameReviewedAt);
        markPromotionHistory(sameTimeNewerId.request(), reviewStatus, sameReviewedAt);
        markPromotionHistory(legacyNullReviewedAt.request(), reviewStatus, null);

        mockMvc.perform(get("/api/web/promotions")
                        .param("status", statusParam)
                        .param("page", "0")
                        .param("size", "2")
                        .param("sortBy", "reviewedAt")
                        .param("sortDirection", "DESC")
                        .with(authentication(portalAuth(REVIEWER_ID, "SUPER_ADMIN"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].id").value(latest.request().getId()))
                .andExpect(jsonPath("$.data.items[1].id").value(sameTimeNewerId.request().getId()));

        mockMvc.perform(get("/api/web/promotions")
                        .param("status", statusParam)
                        .param("page", "1")
                        .param("size", "2")
                        .param("sortBy", "reviewedAt")
                        .param("sortDirection", "DESC")
                        .with(authentication(portalAuth(REVIEWER_ID, "SUPER_ADMIN"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].id").value(sameTimeOlderId.request().getId()))
                .andExpect(jsonPath("$.data.items[1].id").value(legacyNullReviewedAt.request().getId()));

        mockMvc.perform(get("/api/web/promotions")
                        .param("status", statusParam)
                        .param("page", "0")
                        .param("size", "2")
                        .param("sortBy", "reviewedAt")
                        .param("sortDirection", "ASC")
                        .with(authentication(portalAuth(REVIEWER_ID, "SUPER_ADMIN"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].id").value(sameTimeOlderId.request().getId()))
                .andExpect(jsonPath("$.data.items[1].id").value(sameTimeNewerId.request().getId()));

        mockMvc.perform(get("/api/web/promotions")
                        .param("status", statusParam)
                        .param("page", "1")
                        .param("size", "2")
                        .param("sortBy", "reviewedAt")
                        .param("sortDirection", "ASC")
                        .with(authentication(portalAuth(REVIEWER_ID, "SUPER_ADMIN"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].id").value(latest.request().getId()))
                .andExpect(jsonPath("$.data.items[1].id").value(legacyNullReviewedAt.request().getId()));
    }

    private PromotionGraph createPromotionGraph() {
        return createPromotionGraph(SUBMITTER_ID);
    }

    private PromotionGraph createPromotionGraph(String submitterId) {
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        saveUserIfAbsent(submitterId, "Promotion Owner", "owner-" + suffix + "@example.com");
        saveUserIfAbsent(REVIEWER_ID, "Admin", "admin-" + suffix + "@example.com");

        Namespace globalNamespace = new Namespace("global-" + suffix, "Global " + suffix, REVIEWER_ID);
        globalNamespace.setType(NamespaceType.GLOBAL);
        globalNamespace = namespaceRepository.saveAndFlush(globalNamespace);

        Namespace teamNamespace = new Namespace("team-" + suffix, "Team " + suffix, submitterId);
        teamNamespace = namespaceRepository.saveAndFlush(teamNamespace);

        Skill sourceSkill = new Skill(teamNamespace.getId(), "promote-skill-" + suffix, submitterId, SkillVisibility.PUBLIC);
        sourceSkill.setDisplayName("Promote Skill " + suffix);
        sourceSkill.setSummary("Used to verify promotion approval flow.");
        sourceSkill.setCreatedBy(submitterId);
        sourceSkill.setUpdatedBy(submitterId);
        sourceSkill = skillRepository.saveAndFlush(sourceSkill);

        SkillVersion sourceVersion = new SkillVersion(sourceSkill.getId(), "1.0.0", submitterId);
        sourceVersion.setStatus(SkillVersionStatus.PUBLISHED);
        sourceVersion.setPublishedAt(Instant.now());
        sourceVersion.setRequestedVisibility(SkillVisibility.PUBLIC);
        String metadataJson = """
                {"name":"promotion-flow","description":"Selected version summary.",
                 "frontmatter":{"metadata":{"display-name":"Selected version title"}}}
                """;
        sourceVersion.setParsedMetadataJson(metadataJson);
        sourceVersion.setManifestJson("{\"version\":\"1.0.0\"}");
        sourceVersion = skillVersionRepository.saveAndFlush(sourceVersion);
        // Seed an actual JSON object, matching the PostgreSQL snapshots produced by publishing.
        jdbcTemplate.update("UPDATE skill_version SET parsed_metadata_json = CAST(? AS jsonb) WHERE id = ?",
                metadataJson, sourceVersion.getId());

        sourceSkill.setLatestVersionId(sourceVersion.getId());
        sourceSkill.setUpdatedBy(submitterId);
        sourceSkill = skillRepository.saveAndFlush(sourceSkill);

        PromotionRequest request = promotionRequestRepository.saveAndFlush(
                new PromotionRequest(sourceSkill.getId(), sourceVersion.getId(), globalNamespace.getId(), submitterId)
        );

        return new PromotionGraph(globalNamespace, sourceSkill, sourceVersion, request);
    }

    private void saveUserIfAbsent(String userId, String displayName, String email) {
        if (!userAccountRepository.existsById(userId)) {
            userAccountRepository.saveAndFlush(new UserAccount(userId, displayName, email, null));
        }
    }

    private void markPromotionHistory(PromotionRequest request, ReviewTaskStatus status, Instant reviewedAt) {
        request.setStatus(status);
        request.setReviewedBy(REVIEWER_ID);
        request.setReviewComment(status == ReviewTaskStatus.APPROVED ? "approved" : "rejected");
        request.setReviewedAt(reviewedAt);
        promotionRequestRepository.saveAndFlush(request);
    }

    private UsernamePasswordAuthenticationToken portalAuth(String userId, String... roles) {
        PlatformPrincipal principal = new PlatformPrincipal(
                userId,
                userId,
                userId + "@example.com",
                "",
                "session",
                Set.of(roles)
        );
        List<SimpleGrantedAuthority> authorities = java.util.Arrays.stream(roles)
                .map(role -> new SimpleGrantedAuthority("ROLE_" + role))
                .toList();
        return new UsernamePasswordAuthenticationToken(principal, null, authorities);
    }

    private record PromotionGraph(Namespace globalNamespace,
                                  Skill sourceSkill,
                                  SkillVersion sourceVersion,
                                  PromotionRequest request) {
    }
}
