package com.iflytek.skillhub.repository;

import static org.assertj.core.api.Assertions.*;

import com.iflytek.skillhub.infra.jpa.JpaSkillLikeRepository;
import com.iflytek.skillhub.support.PostgresTestImage;
import jakarta.persistence.EntityManager;
import java.util.ArrayList;
import java.util.Map;
import java.util.concurrent.*;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.repository.support.JpaRepositoryFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.orm.jpa.LocalContainerEntityManagerFactoryBean;
import org.springframework.orm.jpa.SharedEntityManagerCreator;
import org.springframework.orm.jpa.vendor.HibernateJpaVendorAdapter;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;

class SkillLikePostgresTest {
    @Test void migrationAndRepositoryPreserveUniquenessOrderingRollbackAndCascade() throws Exception {
        // Optional isolated local DB allows Windows developers to use Docker running inside WSL.
        String url = System.getProperty("skillhub.test.likes-jdbc-url");
        PostgreSQLContainer<?> container = null;
        String password = "likes-test-only";
        String username = "postgres";
        if (url == null) {
            container = new PostgreSQLContainer<>(PostgresTestImage.name());
            container.start();
            url = container.getJdbcUrl();
            username = container.getUsername();
            password = container.getPassword();
        } else {
            assertThat(url).isIn("jdbc:postgresql://127.0.0.1:55440/likes_test", "jdbc:postgresql://127.0.0.1:55439/likes_test");
        }
        var source = new DriverManagerDataSource(url, username, password);
        var emf = new LocalContainerEntityManagerFactoryBean();
        try {
            Flyway.configure().dataSource(source).target("162").load().migrate();
            var jdbc = new JdbcTemplate(source);
            jdbc.execute("INSERT INTO user_account(id,display_name) VALUES ('likes-owner','Owner')");
            jdbc.execute("INSERT INTO skill(id,namespace_id,slug,owner_id) "
                    + "SELECT 910001,id,'likes-test','likes-owner' FROM namespace WHERE slug='semi'");
            jdbc.execute("INSERT INTO skill_star(skill_id,user_id) VALUES (910001,'likes-owner')");
            var flyway = Flyway.configure().dataSource(source).target("163").load();
            assertThat(flyway.migrate().migrationsExecuted).isEqualTo(1);
            flyway.validate();
            assertThat(flyway.migrate().migrationsExecuted).isZero();
            assertThat(jdbc.queryForObject("SELECT count(*) FROM skill_star WHERE skill_id=910001", Long.class)).isEqualTo(1);

            var latest = Flyway.configure().dataSource(source).load();
            latest.migrate();
            latest.validate();
            assertThat(latest.migrate().migrationsExecuted).isZero();

            emf.setDataSource(source);
            emf.setPackagesToScan("com.iflytek.skillhub.domain.social");
            emf.setJpaVendorAdapter(new HibernateJpaVendorAdapter());
            emf.setJpaPropertyMap(Map.of("hibernate.hbm2ddl.auto", "validate"));
            emf.afterPropertiesSet();
            var factory = emf.getObject();
            EntityManager manager = SharedEntityManagerCreator.createSharedEntityManager(factory);
            var repository = new JpaRepositoryFactory(manager).getRepository(JpaSkillLikeRepository.class);
            var tx = new TransactionTemplate(new JpaTransactionManager(factory));

            var start = new CountDownLatch(1);
            try (var pool = Executors.newFixedThreadPool(8)) {
                var writes = new ArrayList<Future<Integer>>();
                for (int i = 0; i < 8; i++) writes.add(pool.submit(() -> {
                    assertThat(start.await(10, TimeUnit.SECONDS)).isTrue();
                    return tx.execute(status -> repository.insertIfAbsent(910001L, "likes-owner"));
                }));
                start.countDown();
                int inserted = 0;
                for (var write : writes) inserted += write.get(20, TimeUnit.SECONDS);
                assertThat(inserted).isEqualTo(1);
            }
            var firstTime = jdbc.queryForObject("SELECT created_at FROM skill_like WHERE skill_id=910001", java.sql.Timestamp.class);
            assertThat(tx.<Integer>execute(status -> repository.insertIfAbsent(910001L, "likes-owner"))).isZero();
            assertThat(jdbc.queryForObject("SELECT created_at FROM skill_like WHERE skill_id=910001", java.sql.Timestamp.class)).isEqualTo(firstTime);
            assertThat(tx.<Integer>execute(status -> repository.deleteForUser(910001L, "other-user"))).isZero();
            assertThat(tx.<Integer>execute(status -> repository.deleteForUser(910001L, "likes-owner"))).isEqualTo(1);
            assertThat(tx.<Integer>execute(status -> repository.deleteForUser(910001L, "likes-owner"))).isZero();
            assertThatThrownBy(() -> tx.execute(status -> {
                repository.insertIfAbsent(910001L, "likes-owner");
                throw new IllegalStateException("rollback fixture");
            })).isInstanceOf(IllegalStateException.class);
            assertThat(repository.existsBySkillIdAndUserId(910001L, "likes-owner")).isFalse();

            for (int i = 0; i < 23; i++) {
                jdbc.update("INSERT INTO user_account(id,display_name) VALUES (?,?)", "likes-" + i, "Name " + i);
                jdbc.update("INSERT INTO skill_like(skill_id,user_id,created_at) VALUES (910001,?,'2026-12-10 00:00:00')", "likes-" + i);
            }
            var first = repository.findBySkillIdOrderByCreatedAtDescIdDesc(910001L, PageRequest.of(0,20));
            var second = repository.findBySkillIdOrderByCreatedAtDescIdDesc(910001L, PageRequest.of(1,20));
            assertThat(first.getTotalElements()).isEqualTo(23);
            assertThat(first.getContent()).hasSize(20);
            assertThat(first.getContent().getFirst().getUserId()).isEqualTo("likes-22");
            assertThat(second.getContent()).hasSize(3);
            assertThat(second.getContent().getFirst().getUserId()).isEqualTo("likes-2");
            assertThat(first.map(like -> like.getId()).getContent()).doesNotContainAnyElementsOf(second.map(like -> like.getId()).getContent());
            jdbc.update("DELETE FROM skill_star WHERE skill_id=910001");
            jdbc.update("DELETE FROM skill WHERE id=910001");
            assertThat(jdbc.queryForObject("SELECT count(*) FROM skill_like WHERE skill_id=910001", Long.class)).isZero();
        } finally {
            if (emf.getObject() != null) emf.destroy();
            if (container != null) container.stop();
        }
    }
}
