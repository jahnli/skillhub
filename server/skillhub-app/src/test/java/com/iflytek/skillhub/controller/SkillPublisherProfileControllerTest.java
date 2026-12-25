package com.iflytek.skillhub.controller;

import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.auth.entity.IdentityBinding;
import com.iflytek.skillhub.auth.entity.Role;
import com.iflytek.skillhub.auth.entity.UserRoleBinding;
import com.iflytek.skillhub.auth.local.LocalCredential;
import com.iflytek.skillhub.auth.local.LocalCredentialRepository;
import com.iflytek.skillhub.auth.repository.IdentityBindingRepository;
import com.iflytek.skillhub.auth.repository.UserRoleBindingRepository;
import com.iflytek.skillhub.domain.namespace.NamespaceMemberRepository;
import com.iflytek.skillhub.domain.shared.exception.DomainForbiddenException;
import com.iflytek.skillhub.domain.shared.exception.DomainNotFoundException;
import com.iflytek.skillhub.domain.skill.service.SkillQueryService;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SkillPublisherProfileControllerTest {
    private static final String ENDPOINT = "/api/web/skills/team/demo/publisher";
    @Autowired private MockMvc mvc;
    @MockitoBean private SkillQueryService skills;
    @MockitoBean private UserAccountRepository users;
    @MockitoBean private NamespaceMemberRepository members;
    @MockitoBean private LocalCredentialRepository credentials;
    @MockitoBean private IdentityBindingRepository identities;
    @MockitoBean private UserRoleBindingRepository roles;
    @MockitoBean(extraInterfaces = com.iflytek.skillhub.search.SkillDiscoveryQueryService.class)
    private com.iflytek.skillhub.search.SearchQueryService search;
    @MockitoBean private com.iflytek.skillhub.domain.skill.SkillRepository skillRepository;
    @MockitoBean private com.iflytek.skillhub.domain.skill.SkillVersionRepository versions;
    @MockitoBean private com.iflytek.skillhub.domain.namespace.NamespaceRepository namespaces;
    @MockitoBean private com.iflytek.skillhub.repository.SkillPublisherProfileQueryRepository listProfiles;

    @Test void listReturnsFilteredProfileWithNameAndAvatarOnlyForAuthenticatedViewers() throws Exception {
        var skill = new com.iflytek.skillhub.domain.skill.Skill(1L, "demo", "publisher",
                com.iflytek.skillhub.domain.skill.SkillVisibility.PUBLIC);
        org.springframework.test.util.ReflectionTestUtils.setField(skill, "id", 7L);
        var publisher = new UserAccount("publisher", "Alice", "alice@example.test", "/alice.png");
        publisher.updateEmployeeProfile("Example", "Tools", "E100", "Engineer", "555-0100");
        publisher.updateCasdoorProfile(Map.of("openId", "ou_alice"));
        when(search.search(any())).thenReturn(new com.iflytek.skillhub.search.SearchResult(List.of(7L), 1, 0, 20));
        when(skillRepository.findByIdIn(List.of(7L))).thenReturn(List.of(skill));
        when(users.findByIdIn(List.of("publisher"))).thenReturn(List.of(publisher));
        when(listProfiles.findByOwners(anyCollection(), eq("viewer"))).thenReturn(Map.of("publisher",
                com.iflytek.skillhub.dto.SkillPublisherProfileResponse.fromAccount(publisher, "alice", Set.of("USER"), false)));

        mvc.perform(get("/api/web/skills").with(authentication(viewer())))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.data.items[0].ownerDisplayName").value("Alice"))
                .andExpect(jsonPath("$.data.items[0].ownerAvatarUrl").value("/alice.png"))
                .andExpect(jsonPath("$.data.items[0].publisherProfile.feishuOpenId").value("ou_alice"))
                .andExpect(jsonPath("$.data.items[0].publisherProfile.openId").doesNotExist())
                .andExpect(jsonPath("$.data.items[0].publisherProfile.username").value("alice"))
                .andExpect(jsonPath("$.data.items[0].publisherProfile.phone").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.data.items[0].publisherProfile.company").value("Example"));
        verify(listProfiles).findByOwners(anyCollection(), eq("viewer"));
        clearInvocations(listProfiles);
        mvc.perform(get("/api/web/skills").param("userId", "viewer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].ownerDisplayName").value("Alice"))
                .andExpect(jsonPath("$.data.items[0].publisherProfile").doesNotExist());
        verifyNoInteractions(listProfiles);
    }

    @Test void emptyVisibleSearchDoesNotReadPublisherProfiles() throws Exception {
        when(search.search(any())).thenReturn(new com.iflytek.skillhub.search.SearchResult(List.of(), 0, 0, 20));
        mvc.perform(get("/api/web/skills").with(authentication(viewer())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.items").isEmpty());
        verifyNoInteractions(listProfiles);
        verify(users, never()).findByIdIn(anyList());
    }

    private UsernamePasswordAuthenticationToken viewer() {
        return viewer("USER");
    }

    private UsernamePasswordAuthenticationToken viewer(String role) {
        var principal = new PlatformPrincipal("viewer", "Viewer", "viewer@example.test", null, "local", Set.of(role));
        return new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_" + role)));
    }

    private void visibleSkill() {
        var detail = new SkillQueryService.SkillDetailDTO(7L, "demo", "Demo", "publisher", "Alice",
                "Summary", "PUBLIC", "ACTIVE", 0L, 0, 0, false, 1L, null, null,
                false, false, true, true, null, null, null, null, "PUBLISHED", null, null);
        when(skills.getSkillDetail(eq("team"), eq("demo"), eq(7L), eq("viewer"), anyMap(), anySet()))
                .thenReturn(detail);
    }

    @Test void onlySuperAdminViewerGetsPrivateFieldsEvenWhenPublisherIsSuperAdmin() throws Exception {
        visibleSkill();
        var publisher = new UserAccount("publisher", "Alice", "alice@example.test", "/avatar.png");
        publisher.updateEmployeeProfile("Example", "Engineering", "E100", "Engineer", "555-0100");
        publisher.updateCasdoorProfile(Map.ofEntries(
                Map.entry("jobLevel", "P6"), Map.entry("hireDate", "2020-01-02"),
                Map.entry("jobDescription", "Build tools"), Map.entry("bio", "Hello"),
                Map.entry("gender", "female"), Map.entry("birthday", "1990-01-02"),
                Map.entry("ethnicity", "Example ethnicity"), Map.entry("externalUserId", "private-external-id"),
                Map.entry("openId", "private-open-id"), Map.entry("id", "private-oidc-id"),
                Map.entry("departmentValue", List.of(Map.of("department_name", "Tools", "department_path_infos",
                        List.of(Map.of("department_name", "Engineering")))))));
        when(users.findById("publisher")).thenReturn(Optional.of(publisher));
        when(identities.findByUserId("publisher")).thenReturn(List.of(
                new IdentityBinding("publisher", "casdoor", "private-subject", "alice.account")));
        Role role = mock(Role.class);
        when(role.getCode()).thenReturn("SUPER_ADMIN");
        when(roles.findByUserId("publisher")).thenReturn(List.of(new UserRoleBinding("publisher", role)));
        for (String viewerRole : List.of("USER", "USER_ADMIN", "AUDITOR", "SKILL_ADMIN")) {
            mvc.perform(get(ENDPOINT).param("skillId", "7").with(authentication(viewer(viewerRole))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.jobLevel").value("P6"))
                    .andExpect(jsonPath("$.data.hireDate").doesNotHaveJsonPath())
                    .andExpect(jsonPath("$.data.phone").doesNotHaveJsonPath())
                    .andExpect(jsonPath("$.data.birthday").doesNotHaveJsonPath());
        }
        mvc.perform(get(ENDPOINT).param("skillId", "7").with(authentication(viewer("SUPER_ADMIN"))))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.data.displayName").value("Alice"))
                .andExpect(jsonPath("$.data.username").value("alice.account"))
                .andExpect(jsonPath("$.data.platformRoles[0]").value("SUPER_ADMIN"))
                .andExpect(jsonPath("$.data.avatarUrl").value("/avatar.png"))
                .andExpect(jsonPath("$.data.company").value("Example"))
                .andExpect(jsonPath("$.data.department").value("Engineering"))
                .andExpect(jsonPath("$.data.departmentPaths[0]").value("Engineering / Tools"))
                .andExpect(jsonPath("$.data.employeeNumber").value("E100"))
                .andExpect(jsonPath("$.data.jobTitle").value("Engineer"))
                .andExpect(jsonPath("$.data.jobLevel").value("P6"))
                .andExpect(jsonPath("$.data.hireDate").value("2020-01-02"))
                .andExpect(jsonPath("$.data.jobDescription").value("Build tools"))
                .andExpect(jsonPath("$.data.bio").value("Hello"))
                .andExpect(jsonPath("$.data.email").value("alice@example.test"))
                .andExpect(jsonPath("$.data.phone").value("555-0100"))
                .andExpect(jsonPath("$.data.gender").value("female"))
                .andExpect(jsonPath("$.data.birthday").value("1990-01-02"))
                .andExpect(jsonPath("$.data.ethnicity").value("Example ethnicity"))
                .andExpect(jsonPath("$.data.externalUserId").doesNotExist())
                .andExpect(jsonPath("$.data.openId").doesNotExist())
                .andExpect(jsonPath("$.data.feishuOpenId").doesNotExist())
                .andExpect(jsonPath("$.data.id").doesNotExist())
                .andExpect(jsonPath("$.data.status").doesNotExist())
                .andExpect(jsonPath("$.data.pendingChanges").doesNotExist());
    }

    @Test void localAccountUsesSavedUsernameWithoutCredentialData() throws Exception {
        visibleSkill();
        when(users.findById("publisher")).thenReturn(Optional.of(new UserAccount("publisher", "Alice", null, null)));
        when(credentials.findByUserId("publisher")).thenReturn(Optional.of(
                new LocalCredential("publisher", "local.alice", "private-password-hash")));
        mvc.perform(get(ENDPOINT).param("skillId", "7").with(authentication(viewer())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("local.alice"))
                .andExpect(jsonPath("$.data.platformRoles[0]").value("USER"))
                .andExpect(jsonPath("$.data.passwordHash").doesNotExist());
    }

    @Test void anonymousViewerCannotReadDirectory() throws Exception {
        mvc.perform(get(ENDPOINT).param("skillId", "7")).andExpect(status().isUnauthorized());
        verifyNoInteractions(skills);
        verify(users, never()).findById("publisher");
        verifyNoInteractions(credentials, identities, roles);
    }

    @Test void deniedSkillCannotRevealPublisherEvenWithForgedUserParameter() throws Exception {
        when(skills.getSkillDetail(eq("team"), eq("demo"), eq(7L), eq("viewer"), anyMap(), anySet()))
                .thenThrow(new DomainForbiddenException("error.auth.forbidden"));
        mvc.perform(get(ENDPOINT).param("skillId", "7").param("userId", "publisher").with(authentication(viewer())))
                .andExpect(status().isForbidden());
        verify(users, never()).findById("publisher");
        verifyNoInteractions(credentials, identities, roles);
    }

    @Test void missingOrHiddenSkillDoesNotLookUpPublisher() throws Exception {
        when(skills.getSkillDetail(eq("team"), eq("demo"), eq(7L), eq("viewer"), anyMap(), anySet()))
                .thenThrow(new DomainNotFoundException("error.skill.notFound"));
        mvc.perform(get(ENDPOINT).param("skillId", "7").with(authentication(viewer())))
                .andExpect(status().isNotFound());
        verify(users, never()).findById("publisher");
    }

    @Test void emptyPersonalFieldsAreOmitted() throws Exception {
        visibleSkill();
        when(users.findById("publisher")).thenReturn(Optional.of(new UserAccount("publisher", "Alice", null, null)));
        mvc.perform(get(ENDPOINT).param("skillId", "7").with(authentication(viewer())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.displayName").value("Alice"))
                .andExpect(jsonPath("$.data.username").doesNotExist())
                .andExpect(jsonPath("$.data.phone").doesNotExist()).andExpect(jsonPath("$.data.bio").doesNotExist());
    }

    @Test void missingPublisherReturnsNotFound() throws Exception {
        visibleSkill();
        when(users.findById("publisher")).thenReturn(Optional.empty());
        mvc.perform(get(ENDPOINT).param("skillId", "7").with(authentication(viewer())))
                .andExpect(status().isNotFound());
    }

    @Test void publishesTypedProfileContract() throws Exception {
        var response = mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/api/web/skills/{namespace}/{slug}/publisher'].get").exists())
                .andExpect(jsonPath("$.components.schemas.SkillPublisherProfileResponse.properties.phone.type").value("string"))
                .andExpect(jsonPath("$.components.schemas.SkillSummaryResponse.properties.publisherProfile['$ref']")
                        .value("#/components/schemas/SkillPublisherProfileResponse"))
                .andReturn().getResponse();
        Files.writeString(Path.of("target", "publisher-openapi.json"), response.getContentAsString(StandardCharsets.UTF_8));
    }
}
