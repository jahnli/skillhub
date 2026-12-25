package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.auth.entity.IdentityBinding;
import com.iflytek.skillhub.auth.entity.Role;
import com.iflytek.skillhub.auth.entity.UserRoleBinding;
import com.iflytek.skillhub.auth.local.LocalCredential;
import com.iflytek.skillhub.domain.user.UserAccount;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.Map;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;
import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest(showSql = false)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Import(SkillPublisherProfileQueryRepository.class)
class SkillPublisherProfileQueryRepositoryTest {
    @Autowired EntityManager entities;
    @Autowired SkillPublisherProfileQueryRepository profiles;

    @Test void batchesDirectoryFieldsAndUsesSavedLoginPrecedenceWithoutNPlusOneQueries() {
        var alice = new UserAccount("batch-alice", "Alice", "alice@example.test", "/alice.png");
        alice.updateEmployeeProfile("Example", "Engineering", "E100", "Engineer", "555-0100");
        alice.updateCasdoorProfile(Map.of("hireDate", "2020-01-02", "birthday", "1990-01-02", "bio", "Hello", "externalUserId", "hidden-subject"));
        var bob = new UserAccount("batch-bob", "Bob", null, null);
        var carol = new UserAccount("batch-carol", "Carol", null, null);
        List.of(alice, bob, carol).forEach(entities::persist);
        entities.persist(new LocalCredential(alice.getId(), "local.alice", "hidden-password-hash"));
        entities.persist(new IdentityBinding(alice.getId(), "casdoor", "alice-subject", "external.alice"));
        entities.persist(new IdentityBinding(bob.getId(), "z-provider", "bob-z", "z.login"));
        entities.persist(new IdentityBinding(bob.getId(), "a-provider", "bob-a", "a.login"));
        entities.persist(new IdentityBinding(bob.getId(), "a-provider", "bob-empty", "  "));
        var role = new Role();
        ReflectionTestUtils.setField(role, "code", "USER_ADMIN");
        ReflectionTestUtils.setField(role, "name", "User admin");
        entities.persist(role);
        entities.persist(new UserRoleBinding(alice.getId(), role));
        var root = new Role();
        ReflectionTestUtils.setField(root, "code", "SUPER_ADMIN");
        ReflectionTestUtils.setField(root, "name", "Super admin");
        entities.persist(root);
        entities.persist(new UserRoleBinding(bob.getId(), root));
        entities.flush();
        entities.clear();
        var statistics = entities.getEntityManagerFactory().unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();

        var result = profiles.findByOwners(List.of(alice, bob, carol, alice), "viewer");

        assertThat(result).hasSize(3);
        assertThat(result.get(alice.getId()).username()).isEqualTo("local.alice");
        assertThat(result.get(alice.getId())).extracting("hireDate", "phone", "birthday").containsOnlyNulls();
        assertThat(result.get(alice.getId()).platformRoles()).contains("USER_ADMIN");
        assertThat(result.get(bob.getId()).username()).isEqualTo("a.login");
        assertThat(result.get(carol.getId()).username()).isNull();
        assertThat(result.get(carol.getId()).platformRoles()).containsExactly("USER");
        assertThat(statistics.getPrepareStatementCount()).isEqualTo(3);

        statistics.clear();
        var privileged = profiles.findByOwners(List.of(alice), bob.getId());
        assertThat(privileged).containsOnlyKeys(alice.getId());
        assertThat(privileged.get(alice.getId())).extracting("hireDate", "phone", "birthday")
                .containsExactly("2020-01-02", "555-0100", "1990-01-02");
        assertThat(statistics.getPrepareStatementCount()).isEqualTo(3);
    }

    @Test void anonymousEmptyAndSystemOnlyListsDoNotQueryPrivateData() {
        var owner = new UserAccount("publisher", "Publisher", null, null);
        var system = new UserAccount("system", "System", null, null);
        ReflectionTestUtils.setField(system, "systemAccount", true);
        var statistics = entities.getEntityManagerFactory().unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();
        assertThat(profiles.findByOwners(List.of(owner), null)).isEmpty();
        assertThat(profiles.findByOwners(List.of(owner), " ")).isEmpty();
        assertThat(profiles.findByOwners(List.of(), "viewer")).isEmpty();
        assertThat(profiles.findByOwners(List.of(system), "viewer")).isEmpty();
        assertThat(statistics.getPrepareStatementCount()).isZero();
    }
}
