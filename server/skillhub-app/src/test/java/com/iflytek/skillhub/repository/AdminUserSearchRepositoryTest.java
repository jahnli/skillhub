package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.auth.entity.Role;
import com.iflytek.skillhub.auth.entity.UserRoleBinding;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserStatus;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest(showSql = false)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Import(AdminUserSearchRepository.class)
class AdminUserSearchRepositoryTest {
    @Autowired EntityManager entities;
    @Autowired AdminUserSearchRepository users;

    @Test
    void filtersEffectiveRolesBeforePagingAndCounting() {
        Role ordinary = role("USER");
        Role auditor = role("AUDITOR");
        account("filter-implicit");
        account("filter-explicit", ordinary);
        account("filter-multi", auditor, ordinary);
        account("filter-auditor", auditor);
        account("outside");
        var first = users.search("filter-", UserStatus.ACTIVE, "USER", PageRequest.of(0, 2));
        var second = users.search("filter-", UserStatus.ACTIVE, "USER", PageRequest.of(1, 2));
        assertThat(first.getTotalElements()).isEqualTo(3);
        assertThat(java.util.stream.Stream.concat(first.stream(), second.stream()).map(UserAccount::getId))
                .containsExactlyInAnyOrder("filter-implicit", "filter-explicit", "filter-multi");
        assertThat(users.search("filter-", UserStatus.ACTIVE, "AUDITOR", PageRequest.of(0, 10)))
                .extracting(UserAccount::getId).containsExactlyInAnyOrder("filter-multi", "filter-auditor");
        assertThat(users.search("filter-", UserStatus.DISABLED, "AUDITOR", PageRequest.of(0, 10))).isEmpty();
    }

    private Role role(String code) {
        Role role = new Role();
        ReflectionTestUtils.setField(role, "code", code);
        ReflectionTestUtils.setField(role, "name", code);
        entities.persist(role);
        return role;
    }

    private void account(String id, Role... roles) {
        entities.persist(new UserAccount(id, id, null, null));
        for (Role role : roles) entities.persist(new UserRoleBinding(id, role));
    }
}
