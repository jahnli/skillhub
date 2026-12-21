package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.auth.entity.Role;
import com.iflytek.skillhub.auth.entity.UserRoleBinding;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserStatus;
import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillStatus;
import com.iflytek.skillhub.domain.skill.SkillVersion;
import com.iflytek.skillhub.domain.skill.SkillVisibility;
import java.util.List;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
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

    @Test
    void countsCurrentOwnershipOnceAcrossStatusesAndVisibilityForRequestedUsersOnly() {
        account("owner-a");
        account("owner-b");
        account("owner-empty");
        var namespace = new Namespace("count-skills", "Count skills", "owner-a");
        entities.persist(namespace);
        var publicSkill = new Skill(namespace.getId(), "public", "owner-a", SkillVisibility.PUBLIC);
        entities.persist(publicSkill);
        entities.persist(new SkillVersion(publicSkill.getId(), "1.0.0", "owner-a"));
        entities.persist(new SkillVersion(publicSkill.getId(), "2.0.0", "owner-a"));
        var privateSkill = new Skill(namespace.getId(), "private", "owner-a", SkillVisibility.PRIVATE);
        privateSkill.setStatus(SkillStatus.ARCHIVED);
        privateSkill.setHidden(true);
        entities.persist(privateSkill);
        var converted = new Skill(namespace.getId(), "converted", "owner-a", SkillVisibility.PUBLIC);
        converted.convertToNamespaceOwned("owner-a");
        entities.persist(converted);
        var otherOwner = new Skill(namespace.getId(), "other-owner", "owner-b", SkillVisibility.PUBLIC);
        entities.persist(otherOwner);
        var deleted = new Skill(namespace.getId(), "deleted", "owner-a", SkillVisibility.PUBLIC);
        entities.persist(deleted);
        entities.remove(deleted);
        entities.flush();
        entities.clear();

        assertThat(users.countSkillsByOwnerId(List.of("owner-a", "owner-empty")))
                .containsExactlyEntriesOf(java.util.Map.of("owner-a", 2L));
        assertThat(users.countSkillsByOwnerId(List.of("owner-b")))
                .containsExactlyEntriesOf(java.util.Map.of("owner-b", 1L));
        assertThat(users.countSkillsByOwnerId(List.of())).isEmpty();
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
