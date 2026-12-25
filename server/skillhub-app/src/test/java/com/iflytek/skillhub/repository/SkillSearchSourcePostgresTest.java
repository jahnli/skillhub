package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillVersion;
import com.iflytek.skillhub.domain.skill.SkillVersionStatus;
import com.iflytek.skillhub.domain.skill.SkillVisibility;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.infra.jpa.SkillSearchDocumentEntity;
import com.iflytek.skillhub.infra.jpa.SkillSearchDocumentJpaRepository;
import com.iflytek.skillhub.search.HashingSearchEmbeddingService;
import com.iflytek.skillhub.search.SearchQuery;
import com.iflytek.skillhub.search.SearchVisibilityScope;
import com.iflytek.skillhub.search.SkillSearchSource;
import com.iflytek.skillhub.search.SkillSearchDocument;
import com.iflytek.skillhub.search.postgres.PostgresFullTextIndexService;
import com.iflytek.skillhub.search.postgres.PostgresFullTextQueryService;
import com.iflytek.skillhub.support.PostgresTestImage;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Testcontainers
class SkillSearchSourcePostgresTest {
    @Container
    private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(PostgresTestImage.name())
            .withCreateContainerCmdModifier(cmd -> cmd.getHostConfig().withMemory(256L * 1024 * 1024));

    @DynamicPropertySource
    static void postgres(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        registry.add("spring.jpa.database-platform", () -> "org.hibernate.dialect.PostgreSQLDialect");
        registry.add("spring.flyway.enabled", () -> true);
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    @Autowired private EntityManager em;
    @Autowired private SkillSearchDocumentJpaRepository documents;
    private PostgresFullTextQueryService query;
    private Namespace team;
    private Skill platform;
    private Skill github;
    private Skill internal;
    private Skill privateSkill;

    @BeforeEach
    void setup() {
        query = new PostgresFullTextQueryService(em);
        em.persist(new UserAccount("source-owner", "Owner", null, null));
        team = new Namespace("source-team", "Source team", "source-owner");
        em.persist(team);
        em.flush();
        platform = fixture("platform", false, SkillVisibility.PUBLIC, false);
        github = fixture("github", true, SkillVisibility.PUBLIC, false);
        fixture("github-two", true, SkillVisibility.PUBLIC, false);
        internal = fixture("internal", true, SkillVisibility.NAMESPACE_ONLY, false);
        fixture("hidden", true, SkillVisibility.PUBLIC, true);
        privateSkill = fixture("private", false, SkillVisibility.PRIVATE, false);
        em.flush();
    }

    @Test
    void sourceFilteringPrecedesPaginationCountAndKeywordRanking() {
        for (String sort : List.of("newest", "downloads", "relevance")) {
            var first = search(SkillSearchSource.GITHUB, sort, 0, SearchVisibilityScope.anonymous());
            var second = search(SkillSearchSource.GITHUB, sort, 1, SearchVisibilityScope.anonymous());
            var beyond = search(SkillSearchSource.GITHUB, sort, 2, SearchVisibilityScope.anonymous());
            assertThat(first.total()).isEqualTo(2);
            assertThat(second.total()).isEqualTo(2);
            assertThat(first.skillIds()).hasSize(1);
            assertThat(second.skillIds()).hasSize(1).doesNotContainAnyElementsOf(first.skillIds());
            assertThat(beyond.skillIds()).isEmpty();
            assertThat(beyond.total()).isEqualTo(2);
            assertThat(search(SkillSearchSource.PLATFORM, sort, 0, SearchVisibilityScope.anonymous()).skillIds())
                    .containsExactly(platform.getId());
            assertThat(search(SkillSearchSource.ALL, sort, 0, SearchVisibilityScope.anonymous()).total()).isEqualTo(3);
        }
    }

    @Test
    void marketExcludesWithdrawnLastVersionFromPagesAndTotalEvenWithAnActiveIndex() {
        publishLatest(platform, "1.0.0");
        SkillVersion last = publishLatest(github, "1.0.0");
        em.flush();
        var firstPage = new SearchQuery(null, team.getId(), SearchVisibilityScope.anonymous(),
                "newest", 0, 1, List.of(), true);
        assertThat(query.search(firstPage).total()).isEqualTo(2);

        // The index still has both documents when the last published version is withdrawn.
        last.setStatus(SkillVersionStatus.YANKED);
        last.setYankedAt(Instant.now());
        last.setDownloadReady(false);
        github.setLatestVersionId(null);
        em.flush();

        var remaining = query.search(firstPage);
        assertThat(remaining.skillIds()).containsExactly(platform.getId());
        assertThat(remaining.total()).isOne();
        var secondPage = query.search(new SearchQuery("shared", team.getId(), SearchVisibilityScope.anonymous(),
                "relevance", 1, 1, List.of(), true));
        assertThat(secondPage.skillIds()).isEmpty();
        assertThat(secondPage.total()).isOne();

        publishLatest(github, "1.0.1");
        em.flush();
        assertThat(query.search(firstPage).total()).isEqualTo(2);
    }

    private SkillVersion publishLatest(Skill skill, String number) {
        SkillVersion version = new SkillVersion(skill.getId(), number, skill.getOwnerId());
        version.setStatus(SkillVersionStatus.PUBLISHED);
        version.setPublishedAt(Instant.now());
        version.setDownloadReady(true);
        em.persist(version);
        skill.setLatestVersionId(version.getId());
        return version;
    }

    @Test
    void platformWideMarketIncludesPrivateAndTeamSkillsWithoutMembershipAndRespectsPublicOnly() {
        var admin = new SearchVisibilityScope("super-admin", Set.of(), Set.of(), true);
        var member = new SearchVisibilityScope("source-owner", Set.of(team.getId()), Set.of(team.getId()));
        for (String keyword : List.of("", "shared")) {
            var all = query.search(new SearchQuery(keyword, team.getId(), admin, "newest", 0, 10));
            assertThat(all.total()).isEqualTo(5);
            assertThat(all.skillIds()).hasSize(5).contains(internal.getId(), privateSkill.getId());
            var filtered = query.search(new SearchQuery(keyword, team.getId(), admin, "newest", 0, 10,
                    List.of(), false, SkillSearchSource.ALL, true));
            assertThat(filtered.total()).isEqualTo(3);
            assertThat(filtered.skillIds()).doesNotContain(internal.getId(), privateSkill.getId());
            var teamOnly = query.search(new SearchQuery(keyword, team.getId(), member, "newest", 0, 10));
            assertThat(teamOnly.total()).isEqualTo(4);
            assertThat(teamOnly.skillIds()).contains(internal.getId()).doesNotContain(privateSkill.getId());
        }
    }

    @Test
    void largeOffsetsRemainEmptyWithoutChangingAuthorizedTotals() {
        for (int page : List.of(107_374_183, Integer.MAX_VALUE)) {
            for (String sort : List.of("newest", "downloads", "relevance")) {
                for (SkillSearchSource source : SkillSearchSource.values()) {
                    var result = query.search(new SearchQuery("shared", team.getId(),
                            SearchVisibilityScope.anonymous(), sort, page, 20, List.of(), false, source));
                    assertThat(result.skillIds()).isEmpty();
                    assertThat(result.total()).isEqualTo(source == SkillSearchSource.PLATFORM ? 1
                            : source == SkillSearchSource.GITHUB ? 2 : 3);
                    assertThat(result.page()).isEqualTo(page);
                }
            }
        }
    }

    @Test
    void reindexAfterOwnerRemovalClearsTheFormerOwnerAndKeepsTheSkillSearchable() {
        platform.convertToNamespaceOwned();
        var index = new PostgresFullTextIndexService(documents, new HashingSearchEmbeddingService());
        index.index(new SkillSearchDocument(platform.getId(), team.getId(), team.getSlug(), platform.getOwnerId(),
                "Shared skill", "Shared content", "shared", "shared skill", null, "PUBLIC", "ACTIVE"));
        em.flush();
        em.clear();

        assertThat(documents.findBySkillId(platform.getId()).orElseThrow().getOwnerId()).isNull();
        assertThat(search(SkillSearchSource.PLATFORM, "newest", 0, SearchVisibilityScope.anonymous()).skillIds())
                .containsExactly(platform.getId());
    }

    @Test
    void currentSourceAndPermissionsOverrideStaleSearchDocuments() {
        var member = new SearchVisibilityScope("member", Set.of(team.getId()), Set.of(), false);
        assertThat(search(SkillSearchSource.GITHUB, "newest", 0, member).total()).isEqualTo(3);
        assertThat(search(SkillSearchSource.GITHUB, "newest", 0, SearchVisibilityScope.anonymous()).total()).isEqualTo(2);
        github.setGithubSyncManaged(false);
        internal.setVisibility(SkillVisibility.PRIVATE);
        em.flush();
        assertThat(search(SkillSearchSource.GITHUB, "newest", 0, member).total()).isEqualTo(1);
        assertThat(search(SkillSearchSource.PLATFORM, "newest", 0, member).total()).isEqualTo(2);
    }

    private com.iflytek.skillhub.search.SearchResult search(
            SkillSearchSource source, String sort, int page, SearchVisibilityScope scope) {
        return query.search(new SearchQuery("shared", team.getId(), scope, sort, page, 1, List.of(), false, source));
    }

    private Skill fixture(String slug, boolean synced, SkillVisibility visibility, boolean hidden) {
        Skill skill = new Skill(team.getId(), slug, "source-owner", visibility);
        skill.setDisplayName("Shared skill");
        skill.setSummary("Shared content from distinct sources");
        skill.setGithubSyncManaged(synced);
        skill.setHidden(hidden);
        em.persist(skill);
        em.flush();
        // Deliberately identical titles and stale PUBLIC index visibility: current Skill must authorize.
        em.persist(new SkillSearchDocumentEntity(skill.getId(), team.getId(), team.getSlug(), "source-owner",
                "Shared skill", "Shared content", "shared", "shared skill", null, "PUBLIC", "ACTIVE"));
        return skill;
    }
}
