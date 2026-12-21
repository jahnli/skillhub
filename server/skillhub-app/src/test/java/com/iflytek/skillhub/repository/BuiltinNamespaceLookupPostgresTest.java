package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.infra.jpa.NamespaceJpaRepository;
import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.namespace.NamespaceType;
import com.iflytek.skillhub.support.PostgresTestImage;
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

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Testcontainers
class BuiltinNamespaceLookupPostgresTest {
    @Container
    private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(PostgresTestImage.name());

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

    @Autowired private NamespaceJpaRepository namespaces;

    @Test
    void onlySemiResolvesTheBuiltinAggregate() {
        Namespace canonical = namespaces.findBySlug("semi").orElseThrow();
        assertThat(canonical.getType()).isEqualTo(NamespaceType.GLOBAL);
        assertThat(namespaces.findBySlug("global")).isEmpty();
        assertThat(namespaces.findIdBySlug("global")).isEmpty();
        assertThat(namespaces.findIdBySlug("semi")).contains(canonical.getId());
        assertThat(namespaces.findBySlugIn(List.of("global", "semi", "missing")))
                .extracting(Namespace::getSlug).containsExactly("semi");
        assertThat(namespaces.findBySlugIn(List.of("global"))).isEmpty();
        assertThat(namespaces.findBySlug("missing")).isEmpty();
    }
}
