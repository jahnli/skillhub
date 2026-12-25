package com.iflytek.skillhub.integration;

import com.iflytek.skillhub.support.PostgresTestImage;
import static org.assertj.core.api.Assertions.assertThat;

import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.skill.SkillVisibility;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.namespace.NamespaceRepository;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Testcontainers
class NamespaceUploadVisibilityPersistenceTest {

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

    @Autowired private TestEntityManager entityManager;
    @Autowired private NamespaceRepository namespaces;

    @Test
    void lockedUploadReadsPersistedChoicesAndDefaultsToAllWhenUnset() {
        entityManager.persist(new UserAccount("ns-owner", "Owner", null, null));
        entityManager.persistAndFlush(new Namespace("team-upload", "Team", "ns-owner"));
        entityManager.clear();
        Namespace team = namespaces.findSharedBySlug("team-upload").orElseThrow();
        assertThat(team.getUploadVisibilities()).containsExactly(SkillVisibility.values());
        team.setUploadVisibilities(List.of(SkillVisibility.PUBLIC));
        entityManager.flush();
        entityManager.clear();
        assertThat(namespaces.findSharedBySlug("team-upload").orElseThrow().getUploadVisibilities())
                .containsExactly(SkillVisibility.PUBLIC);
    }
}
