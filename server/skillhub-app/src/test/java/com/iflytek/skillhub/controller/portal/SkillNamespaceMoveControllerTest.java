package com.iflytek.skillhub.controller.portal;

import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.domain.namespace.*;
import com.iflytek.skillhub.domain.skill.*;
import com.iflytek.skillhub.domain.social.SkillStar;
import com.iflytek.skillhub.domain.social.SkillStarRepository;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class SkillNamespaceMoveControllerTest {
    @org.springframework.test.context.DynamicPropertySource
    static void isolatedPostgres(org.springframework.test.context.DynamicPropertyRegistry properties) {
        String image = com.iflytek.skillhub.support.PostgresTestImage.name();
        String jdbc = System.getProperty("skillhub.test.move.jdbc",
                "jdbc:tc:postgresql:" + image.substring(image.lastIndexOf(':') + 1) + ":///move_test");
        properties.add("spring.datasource.url", () -> jdbc);
        properties.add("spring.datasource.driver-class-name", () -> jdbc.startsWith("jdbc:tc:")
                ? "org.testcontainers.jdbc.ContainerDatabaseDriver" : "org.postgresql.Driver");
        properties.add("spring.jpa.database-platform", () -> "org.hibernate.dialect.PostgreSQLDialect");
        properties.add("spring.flyway.enabled", () -> true);
        properties.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    @Autowired MockMvc mvc;
    @Autowired NamespaceRepository namespaces;
    @Autowired NamespaceMemberRepository members;
    @Autowired SkillRepository skills;
    @Autowired SkillVersionRepository versions;
    @Autowired com.iflytek.skillhub.domain.review.ReviewTaskRepository reviews;
    @Autowired com.iflytek.skillhub.domain.skill.service.SkillNamespaceMoveService moves;
    @Autowired SkillStarRepository stars;
    @Autowired EntityManager em;
    @Autowired JdbcTemplate jdbc;
    Namespace source;
    Namespace target;
    Skill skill;
    String path;

    @BeforeEach
    void createSkill() {
        for (String actor : List.of("owner", "reader", "outsider", "other", "platform-admin")) {
            jdbc.update("INSERT INTO user_account(id, display_name) VALUES (?, ?) ON CONFLICT (id) DO NOTHING",
                    actor, actor);
        }
        source = namespaces.save(new Namespace("move-source", "Source", "owner"));
        target = namespaces.save(new Namespace("move-target", "Destination", "owner"));
        members.save(new NamespaceMember(source.getId(), "owner", NamespaceRole.MEMBER));
        members.save(new NamespaceMember(target.getId(), "owner", NamespaceRole.ADMIN));
        skill = skills.save(new Skill(source.getId(), "demo", "owner", SkillVisibility.NAMESPACE_ONLY));
        path = "/api/web/skill-namespace-moves/" + skill.getId();
    }

    @Test
    void movesExistingRecordAndPreservesVersionAndStar() throws Exception {
        var version = new SkillVersion(skill.getId(), "1.2.3", "owner");
        version.setStatus(SkillVersionStatus.PUBLISHED);
        versions.save(version);
        skill.setLatestVersionId(version.getId());
        stars.save(new SkillStar(skill.getId(), "reader"));
        mvc.perform(get(path + "/targets").with(authentication(login("owner"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].slug").value("move-target"));
        move("owner").andExpect(status().isOk());
        em.flush();
        em.clear();
        var moved = skills.findByNamespaceIdAndSlug(target.getId(), "demo").getFirst();
        assertThat(moved.getId()).isEqualTo(skill.getId());
        assertThat(moved.getVisibility()).isEqualTo(SkillVisibility.NAMESPACE_ONLY);
        assertThat(moved.getLatestVersionId()).isEqualTo(version.getId());
        assertThat(versions.findBySkillId(moved.getId())).extracting(SkillVersion::getVersion).containsExactly("1.2.3");
        assertThat(reviews.skillMovedSinceReview(source.getId(), null, version.getId())).isTrue();
        assertThat(reviews.skillMovedSinceReview(target.getId(), moved.getId(), version.getId())).isFalse();
        assertThat(stars.findBySkillIdAndUserId(moved.getId(), "reader")).isPresent();
        assertThat(skills.findByNamespaceIdAndSlug(source.getId(), "demo")).isEmpty();
        assertThat(jdbc.queryForObject("select count(*) from audit_log where action = 'SKILL_NAMESPACE_CHANGED' and target_id = ?", Long.class, moved.getId())).isOne();
        move("owner").andExpect(status().isConflict());
    }

    @Test
    void rejectsAnotherOwnerEvenWithDestinationAdminRole() throws Exception {
        members.save(new NamespaceMember(target.getId(), "outsider", NamespaceRole.ADMIN));
        move("outsider").andExpect(status().isForbidden());
    }

    @Test
    void doesNotOverwriteAnotherSkillAtDestination() throws Exception {
        skills.save(new Skill(target.getId(), "demo", "other", SkillVisibility.PRIVATE));
        move("owner").andExpect(status().isConflict());
    }

    @Test
    void onlyPlatformAdminCanMoveIntoGlobalSpace() throws Exception {
        target.setType(NamespaceType.GLOBAL);
        move("owner").andExpect(status().isForbidden());
        assertThat(moves.move(skill.getId(), source.getSlug(), target.getSlug(), "platform-admin", true)
                .getNamespaceId()).isEqualTo(target.getId());
    }

    @Test
    void tokenCannotMoveEvenWhenItsUserOwnsTheSkill() throws Exception {
        var token = new PlatformPrincipal("owner", "Owner", null, null, "api_token", Set.of());
        mvc.perform(post(path).with(authentication(new UsernamePasswordAuthenticationToken(token, null, List.of())))
                .with(csrf()).contentType("application/json").content("{\"source\":\"move-source\",\"target\":\"move-target\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void rejectsMoveDuringReview() throws Exception {
        var version = new SkillVersion(skill.getId(), "1.0.0", "owner");
        version.setStatus(SkillVersionStatus.PENDING_REVIEW);
        versions.save(version);
        move("owner").andExpect(status().isConflict());
    }

    private ResultActions move(String actor) throws Exception {
        return mvc.perform(post(path).with(authentication(login(actor))).with(csrf()).contentType("application/json")
                .content("{\"source\":\"move-source\",\"target\":\"move-target\"}"));
    }

    private UsernamePasswordAuthenticationToken login(String actor) {
        var principal = new PlatformPrincipal(actor, actor, null, null, "local", Set.of());
        return new UsernamePasswordAuthenticationToken(principal, null, List.of());
    }
}
