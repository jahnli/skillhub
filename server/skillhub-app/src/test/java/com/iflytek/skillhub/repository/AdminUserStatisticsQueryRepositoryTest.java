package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.review.PromotionRequest;
import com.iflytek.skillhub.domain.review.ReviewTask;
import com.iflytek.skillhub.domain.review.ReviewTaskStatus;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillStatus;
import com.iflytek.skillhub.domain.skill.SkillVersion;
import com.iflytek.skillhub.domain.skill.SkillVersionStatus;
import com.iflytek.skillhub.domain.skill.SkillVisibility;
import com.iflytek.skillhub.domain.social.SkillLike;
import com.iflytek.skillhub.domain.social.SkillStar;
import com.iflytek.skillhub.domain.social.SkillSubscription;
import com.iflytek.skillhub.domain.suite.SkillSuite;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.dto.AdminUserStatisticsResponse;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.repository.config.BootstrapMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

@DataJpaTest(showSql = false, bootstrapMode = BootstrapMode.LAZY,
        properties = "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Import(AdminUserStatisticsQueryRepository.class)
class AdminUserStatisticsQueryRepositoryTest {
    private static final Instant NOW = Instant.parse("2026-12-12T10:00:00Z");
    @Autowired EntityManager entities;
    @Autowired AdminUserStatisticsQueryRepository statistics;
    private Namespace namespace;

    @BeforeEach
    void setup() {
        for (String id : List.of("alice", "bob", "empty", "reader-1", "reader-2")) {
            entities.persist(new UserAccount(id, id, null, null));
        }
        namespace = new Namespace("statistics", "Statistics", "alice");
        entities.persist(namespace);
    }

    @Test
    void aggregatesOwnedAssetsWithoutMultiplyingCountsAcrossVersionsOrInteractions() {
        Skill first = skill("first", "alice", 7);
        version(first, "1.0.0", "bob", SkillVersionStatus.PUBLISHED, NOW.minusSeconds(40), NOW.minusSeconds(20));
        version(first, "2.0.0", "bob", SkillVersionStatus.PUBLISHED, NOW.minusSeconds(30), NOW.minusSeconds(10));
        Skill archived = skill("archived", "alice", 5);
        archived.setStatus(SkillStatus.ARCHIVED);
        archived.setHidden(true);
        archived.setVisibility(SkillVisibility.PRIVATE);
        version(archived, "1.0.0", "bob", SkillVersionStatus.YANKED, NOW.minusSeconds(40), NOW.minusSeconds(30));
        like(first, "reader-1");
        like(first, "reader-2");
        like(archived, "reader-1");
        entities.persist(new SkillStar(first.getId(), "reader-1"));
        entities.persist(new SkillStar(archived.getId(), "reader-1"));
        entities.persist(new SkillStar(archived.getId(), "reader-2"));
        entities.persist(new SkillSubscription(first.getId(), "reader-1"));

        Skill converted = skill("converted", "alice", 1000);
        converted.convertToNamespaceOwned("alice");
        like(converted, "reader-1");
        Skill otherOwner = skill("other", "bob", 500);
        like(otherOwner, "reader-1");
        entities.flush();
        entities.clear();

        var result = statistics.summarize(List.of("alice", "empty"), NOW);
        assertThat(result).containsOnlyKeys("alice", "empty");
        assertThat(result.get("alice")).isEqualTo(new AdminUserStatisticsResponse(1, 3, 12, null, 3, 1, 0, 0, 0));
        assertThat(result.get("empty")).isEqualTo(AdminUserStatisticsResponse.EMPTY);

        // Removing an endorsement immediately changes the received count; bookmarks stay independent.
        entities.createQuery("DELETE FROM SkillLike l WHERE l.skillId = :skillId AND l.userId = :userId")
                .setParameter("skillId", first.getId()).setParameter("userId", "reader-1").executeUpdate();
        var afterUnlike = statistics.summarize(List.of("alice"), NOW).get("alice");
        assertThat(afterUnlike.receivedLikeCount()).isEqualTo(2);
        assertThat(afterUnlike.receivedStarCount()).isEqualTo(3);
    }

    @Test
    void attributesContributionsToSubmitterWithInclusiveThirtyDayWindowAndPendingRequestsOnly() {
        Skill ownedByBob = skill("bob-skill", "bob", 99);
        Instant cutoff = NOW.minus(30, ChronoUnit.DAYS);
        var old = version(ownedByBob, "1.0.0", "alice", SkillVersionStatus.PUBLISHED,
                cutoff.minusSeconds(1), cutoff);
        var yanked = version(ownedByBob, "2.0.0", "alice", SkillVersionStatus.YANKED, cutoff, NOW.minusSeconds(3));
        version(ownedByBob, "3.0.0", "alice", SkillVersionStatus.DRAFT, NOW, null);
        version(ownedByBob, "4.0.0", "alice", SkillVersionStatus.DRAFT, NOW.plusSeconds(1), null);
        version(ownedByBob, "5.0.0", "bob", SkillVersionStatus.PUBLISHED, NOW, NOW);

        var suite = new SkillSuite(namespace.getId(), "alice-suite", "Alice suite", "alice");
        entities.persist(suite);
        entities.persist(new SkillSuite(namespace.getId(), "second-suite", "Second suite", "alice"));
        entities.persist(new SkillSuite(namespace.getId(), "bob-suite", "Bob suite", "bob"));
        entities.persist(new ReviewTask(old.getId(), ownedByBob.getId(), namespace.getId(), "1.0.0", "alice"));
        entities.persist(ReviewTask.forSkillMetadata(ownedByBob.getId(), namespace.getId(), "alice", null));
        entities.persist(ReviewTask.forSuiteVersion(101L, suite.getId(), namespace.getId(), "1.0.0", "alice"));
        var completed = ReviewTask.forSuiteVersion(102L, suite.getId(), namespace.getId(), "2.0.0", "alice");
        completed.setStatus(ReviewTaskStatus.APPROVED);
        entities.persist(completed);
        entities.persist(new PromotionRequest(ownedByBob.getId(), old.getId(), namespace.getId(), "alice"));
        var rejected = new PromotionRequest(ownedByBob.getId(), old.getId(), namespace.getId(), "alice");
        rejected.setStatus(ReviewTaskStatus.REJECTED);
        entities.persist(rejected);
        entities.flush();
        entities.clear();

        assertThat(entities.find(SkillVersion.class, yanked.getId()).getPublishedAt()).as("entity publication timestamp")
                .isEqualTo(NOW.minusSeconds(3));
        assertThat(entities.createQuery("SELECT v.publishedAt FROM SkillVersion v WHERE v.id = :id", Instant.class)
                .setParameter("id", yanked.getId()).getSingleResult()).as("scalar publication timestamp")
                .isEqualTo(NOW.minusSeconds(3));
        var result = statistics.summarize(List.of("alice", "empty"), NOW);
        assertThat(result.get("alice")).isEqualTo(new AdminUserStatisticsResponse(0, 0, 0,
                NOW.minusSeconds(3), 0, 0, 2, 2, 4));
        assertThat(result.get("empty")).isEqualTo(AdminUserStatisticsResponse.EMPTY);
    }

    @Test
    void emptyPageDoesNotQueryDatabase() {
        EntityManager unused = mock(EntityManager.class);
        assertThat(new AdminUserStatisticsQueryRepository(unused).summarize(List.of(), NOW)).isEmpty();
        verifyNoInteractions(unused);
    }

    private Skill skill(String slug, String owner, long downloads) {
        Skill skill = new Skill(namespace.getId(), slug, owner, SkillVisibility.PUBLIC);
        ReflectionTestUtils.setField(skill, "downloadCount", downloads);
        entities.persist(skill);
        return skill;
    }

    private SkillVersion version(Skill skill, String number, String author, SkillVersionStatus status,
                                 Instant created, Instant published) {
        SkillVersion version = new SkillVersion(skill.getId(), number, author);
        version.setStatus(status);
        version.setPublishedAt(published);
        entities.persist(version);
        entities.flush();
        // createdAt is immutable and @PrePersist uses the real clock. Set the fixture in the database.
        entities.createNativeQuery("UPDATE skill_version SET created_at = :created WHERE id = :id")
                .setParameter("created", created).setParameter("id", version.getId()).executeUpdate();
        return version;
    }

    private void like(Skill skill, String reader) {
        SkillLike like = BeanUtils.instantiateClass(SkillLike.class);
        ReflectionTestUtils.setField(like, "skillId", skill.getId());
        ReflectionTestUtils.setField(like, "userId", reader);
        ReflectionTestUtils.setField(like, "createdAt", NOW);
        entities.persist(like);
    }
}
