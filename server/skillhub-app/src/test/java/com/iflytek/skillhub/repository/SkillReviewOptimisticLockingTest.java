package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.support.PostgresTestImage;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.iflytek.skillhub.domain.social.SkillReview;
import com.iflytek.skillhub.domain.social.SkillReviewStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.OptimisticLockException;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Testcontainers
class SkillReviewOptimisticLockingTest {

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
    }

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void concurrentReviewUpdatesRejectTheStaleWriter() {
        Long reviewId = persistReview();
        EntityManager firstManager = entityManagerFactory.createEntityManager();
        EntityManager staleManager = entityManagerFactory.createEntityManager();
        try {
            firstManager.getTransaction().begin();
            staleManager.getTransaction().begin();
            SkillReview first = firstManager.find(SkillReview.class, reviewId);
            SkillReview stale = staleManager.find(SkillReview.class, reviewId);

            first.hideReview("moderator", "Policy violation");
            firstManager.getTransaction().commit();

            stale.updateReview("Stale update");
            assertThatThrownBy(staleManager.getTransaction()::commit)
                    .satisfies(error -> assertThat(hasCause(error, OptimisticLockException.class)).isTrue());

            EntityManager verifier = entityManagerFactory.createEntityManager();
            try {
                SkillReview saved = verifier.find(SkillReview.class, reviewId);
                assertThat(saved.getReviewStatus()).isEqualTo(SkillReviewStatus.HIDDEN);
                assertThat(saved.getModerationReason()).isEqualTo("Policy violation");
            } finally {
                verifier.close();
            }
        } finally {
            rollbackIfActive(firstManager);
            rollbackIfActive(staleManager);
            firstManager.close();
            staleManager.close();
            deleteReview(reviewId);
        }
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void duplicateFirstInsertIsRejectedByTheDatabaseUniqueConstraint() {
        EntityManager firstManager = entityManagerFactory.createEntityManager();
        EntityManager secondManager = entityManagerFactory.createEntityManager();
        try {
            firstManager.getTransaction().begin();
            secondManager.getTransaction().begin();
            assertThat(countReviews(firstManager, 20L, "duplicate-author")).isZero();
            assertThat(countReviews(secondManager, 20L, "duplicate-author")).isZero();

            SkillReview first = new SkillReview(20L, "duplicate-author");
            first.updateReview("First insert");
            firstManager.persist(first);
            firstManager.getTransaction().commit();

            SkillReview duplicate = new SkillReview(20L, "duplicate-author");
            duplicate.updateReview("Duplicate insert");
            assertThatThrownBy(() -> {
                secondManager.persist(duplicate);
                secondManager.flush();
                secondManager.getTransaction().commit();
            }).satisfies(error -> assertThat(hasCause(error, ConstraintViolationException.class)).isTrue());

            EntityManager verifier = entityManagerFactory.createEntityManager();
            try {
                assertThat(countReviews(verifier, 20L, "duplicate-author")).isEqualTo(1L);
            } finally {
                verifier.close();
            }
        } finally {
            rollbackIfActive(firstManager);
            rollbackIfActive(secondManager);
            firstManager.close();
            secondManager.close();
            deleteReviews(20L, "duplicate-author");
        }
    }

    private Long persistReview() {
        EntityManager entityManager = entityManagerFactory.createEntityManager();
        try {
            entityManager.getTransaction().begin();
            SkillReview review = new SkillReview(10L, "author");
            review.updateReview("Original review");
            entityManager.persist(review);
            entityManager.getTransaction().commit();
            return review.getId();
        } finally {
            rollbackIfActive(entityManager);
            entityManager.close();
        }
    }

    private void rollbackIfActive(EntityManager entityManager) {
        if (entityManager.getTransaction().isActive()) {
            entityManager.getTransaction().rollback();
        }
    }

    private void deleteReview(Long reviewId) {
        EntityManager entityManager = entityManagerFactory.createEntityManager();
        try {
            entityManager.getTransaction().begin();
            SkillReview review = entityManager.find(SkillReview.class, reviewId);
            if (review != null) {
                entityManager.remove(review);
            }
            entityManager.getTransaction().commit();
        } finally {
            rollbackIfActive(entityManager);
            entityManager.close();
        }
    }

    private long countReviews(EntityManager entityManager, Long skillId, String userId) {
        return entityManager.createQuery("""
                        SELECT COUNT(r) FROM SkillReview r
                        WHERE r.skillId = :skillId AND r.userId = :userId
                        """, Long.class)
                .setParameter("skillId", skillId)
                .setParameter("userId", userId)
                .getSingleResult();
    }

    private void deleteReviews(Long skillId, String userId) {
        EntityManager entityManager = entityManagerFactory.createEntityManager();
        try {
            entityManager.getTransaction().begin();
            entityManager.createQuery("""
                            DELETE FROM SkillReview r
                            WHERE r.skillId = :skillId AND r.userId = :userId
                            """)
                    .setParameter("skillId", skillId)
                    .setParameter("userId", userId)
                    .executeUpdate();
            entityManager.getTransaction().commit();
        } finally {
            rollbackIfActive(entityManager);
            entityManager.close();
        }
    }

    private boolean hasCause(Throwable error, Class<? extends Throwable> expectedType) {
        Throwable current = error;
        while (current != null) {
            if (expectedType.isInstance(current)) {
                return true;
            }
            current = current.getCause();
        }
        return false;
    }
}
