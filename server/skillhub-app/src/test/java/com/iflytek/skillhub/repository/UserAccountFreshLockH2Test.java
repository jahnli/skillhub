package com.iflytek.skillhub.repository;

import static org.assertj.core.api.Assertions.assertThat;

import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.data.repository.config.BootstrapMode;
import org.springframework.test.context.ActiveProfiles;

/** The real H2 test database must execute the fresh-lock adapter under existing test configuration. */
@DataJpaTest(bootstrapMode = BootstrapMode.LAZY, properties = "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class UserAccountFreshLockH2Test {
    @Autowired UserAccountRepository users;
    @Autowired EntityManager em;

    @Test
    void freshLockReadsAndRefreshesOnActualH2Database() {
        String database = em.unwrap(org.hibernate.Session.class)
                                  .doReturningWork(connection -> connection.getMetaData().getDatabaseProductName());
        assertThat(database).isEqualTo("H2");
        String id = "h2-fresh-" + UUID.randomUUID();
        users.save(new UserAccount(id, "H2", "a@example.test", null));
        em.flush();
        em.clear();
        em.createNativeQuery("UPDATE user_account SET preferred_language = 'zh-CN' WHERE id = :id")
                .setParameter("id", id).executeUpdate();
        UserAccount locked = users.findLockedFreshById(id).orElseThrow();
        assertThat(locked.getEmailRevision()).isZero();
        locked.setEmail("b@example.test");
        locked.updateEmployeeProfile("Example", "Research", "00123", "Engineer", "+86-123");
        assertThat(locked.getCasdoorProfile()).isEmpty();
        var departments = List.of(Map.of("department_id", "sample", "department_path_infos", List.of("root")));
        locked.updateCasdoorProfile(Map.of("location", "Beijing", "departmentValue", departments, "jobLevel", "L1", "externalUserId", "00123", "id", "oidc-42"));
        users.save(locked);
        em.flush();
        em.clear();
        UserAccount reloaded = users.findLockedFreshById(id).orElseThrow();
        assertThat(reloaded.getEmail()).isEqualTo("b@example.test");
        assertThat(reloaded.getEmployeeNumber()).isEqualTo("00123");
        assertThat(reloaded.getPreferredLanguage()).isEqualTo("zh-CN");
        assertThat(reloaded.getDepartment()).isEqualTo("Research");
        assertThat(reloaded.getEmailRevision()).isEqualTo(1);
        Object[] columns = (Object[]) em.createNativeQuery("""
                SELECT id, oidc_id, job_level, external_user_id, employee_location
                FROM user_account WHERE id = :id
                """).setParameter("id", id).getSingleResult();
        assertThat(columns).containsExactly(id, "oidc-42", "L1", "00123", "Beijing");
        reloaded.updateCasdoorProfile(Map.of("jobLevel", "L2"));
        em.flush();
        em.clear();
        assertThat(users.findById(id).orElseThrow().getCasdoorProfile()).containsExactlyInAnyOrderEntriesOf(
                Map.of("location", "Beijing", "departmentValue", departments, "jobLevel", "L2", "externalUserId", "00123", "id", "oidc-42"));
    }
}
