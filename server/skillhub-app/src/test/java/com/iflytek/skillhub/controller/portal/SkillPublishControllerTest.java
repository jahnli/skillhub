package com.iflytek.skillhub.controller.portal;

import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import com.iflytek.skillhub.domain.skill.validation.PackageEntry;
import org.mockito.ArgumentMatchers;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.iflytek.skillhub.TestRedisConfig;
import com.iflytek.skillhub.auth.device.DeviceAuthService;
import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.domain.namespace.NamespaceMemberRepository;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillVersion;
import com.iflytek.skillhub.domain.skill.service.SkillSelectionRequiredException;
import com.iflytek.skillhub.domain.skill.SkillVersionStatus;
import com.iflytek.skillhub.domain.skill.SkillVisibility;
import com.iflytek.skillhub.domain.skill.service.SkillPublishService;
import com.iflytek.skillhub.metrics.SkillHubMetrics;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestRedisConfig.class)
class SkillPublishControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private SkillPublishService skillPublishService;

    @MockitoBean
    private NamespaceMemberRepository namespaceMemberRepository;

    @MockitoBean
    private DeviceAuthService deviceAuthService;

    @MockitoBean
    private SkillHubMetrics skillHubMetrics;

    @ParameterizedTest
    @EnumSource(com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump.class)
    void previewVersionUsesAuthenticatedPublisherAndSelectedBump(
            com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump bump) throws Exception {
        var principal = new PlatformPrincipal("publisher", "publisher", "publisher@example.com",
                "", "local", Set.of("USER"));
        var auth = new UsernamePasswordAuthenticationToken(principal, null,
                List.of(new SimpleGrantedAuthority("ROLE_USER")));
        given(skillPublishService.previewPublicationVersion("team-ai", "Demo Skill", "publisher", Set.of("USER"), bump))
                .willReturn(new SkillPublishService.PublicationVersionPreview("1.2.3+20261208", "1.2.4+20261209"));
        for (String base : List.of("/api/v1", "/api/web")) {
            mockMvc.perform(get(base + "/skills/publication-version-preview").param("namespace", "team-ai")
                    .param("name", "Demo Skill").param("versionBump", bump.name()).with(authentication(auth)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.version").value("1.2.4+20261209"))
                    .andExpect(jsonPath("$.data.currentVersion").value("1.2.3+20261208"));
        }
        verifyNoInteractions(skillHubMetrics);
    }

    @Test
    void previewVersionRejectsAnonymousAndInvalidChoices() throws Exception {
        mockMvc.perform(get("/api/web/skills/publication-version-preview").param("namespace", "team-ai").param("name", "demo-skill"))
                .andExpect(status().isUnauthorized());
        var principal = new PlatformPrincipal("publisher", "publisher", "publisher@example.com",
                "", "local", Set.of("USER"));
        var auth = new UsernamePasswordAuthenticationToken(principal, null,
                List.of(new SimpleGrantedAuthority("ROLE_USER")));
        mockMvc.perform(get("/api/web/skills/publication-version-preview").param("namespace", "team-ai")
                .param("name", "demo-skill").param("versionBump", "AUTO").with(authentication(auth)))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(skillPublishService);
    }

    @ParameterizedTest
    @EnumSource(value = SkillVisibility.class, names = {"PUBLIC", "PRIVATE"})
    void publish_recordsMetricsAfterSuccess(SkillVisibility visibility) throws Exception {
        SkillVersion version = new SkillVersion(12L, "1.0.0", "usr_1");
        version.setStatus(SkillVersionStatus.PENDING_REVIEW);
        version.setFileCount(1);
        version.setTotalSize(128L);
        ReflectionTestUtils.setField(version, "id", 34L);

        given(skillPublishService.publishSelectedVersion(eq("semi"), ArgumentMatchers.<List<PackageEntry>>any(), eq("usr_1"), eq(visibility), eq(Set.of("SUPER_ADMIN")), eq(false), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), eq(false), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), eq(com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump.PATCH)))
            .willReturn(new SkillPublishService.PublishResult(12L, "demo-skill", version));

        PlatformPrincipal principal = new PlatformPrincipal(
            "usr_1",
            "publisher",
            "publisher@example.com",
            "",
            "local",
            Set.of("SUPER_ADMIN")
        );
        var auth = new UsernamePasswordAuthenticationToken(
            principal,
            null,
            List.of(new SimpleGrantedAuthority("ROLE_SUPER_ADMIN"))
        );

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "skill.zip",
            "application/zip",
            buildZipBytes()
        );

        mockMvc.perform(multipart("/api/v1/skills/semi/publish")
                .file(file)
                .param("visibility", visibility.name())
                .with(authentication(auth))
                .with(csrf()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value(0))
            .andExpect(jsonPath("$.data.skillId").value(12))
            .andExpect(jsonPath("$.data.slug").value("demo-skill"));

        verify(skillHubMetrics).incrementSkillPublish("semi", "PENDING_REVIEW");
    }

    @ParameterizedTest
    @ValueSource(strings = {"USER", "SKILL_ADMIN"})
    void publish_rejectsPrivateVisibilityWithoutSuperAdminRole(String role) throws Exception {
        var principal = new PlatformPrincipal("private-" + role, "publisher", "publisher@example.com",
                "", "local", Set.of(role));
        var auth = new UsernamePasswordAuthenticationToken(principal, null,
                List.of(new SimpleGrantedAuthority("ROLE_" + role)));
        var file = new MockMultipartFile("file", "skill.zip", "application/zip", buildZipBytes());

        for (String base : List.of("/api/v1", "/api/web")) {
            mockMvc.perform(multipart(base + "/skills/semi/publish").file(file)
                    .param("visibility", "PRIVATE").with(authentication(auth)).with(csrf()))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value(403));
        }

        verifyNoInteractions(skillPublishService, skillHubMetrics);
    }

    @Test
    void publish_passesWarningConfirmationFlag() throws Exception {
        SkillVersion version = new SkillVersion(12L, "1.0.0", "usr_1");
        version.setStatus(SkillVersionStatus.PENDING_REVIEW);
        version.setFileCount(1);
        version.setTotalSize(128L);
        ReflectionTestUtils.setField(version, "id", 34L);

        given(skillPublishService.publishSelectedVersion(eq("semi"), ArgumentMatchers.<List<PackageEntry>>any(), eq("usr_1"), eq(SkillVisibility.PUBLIC), eq(Set.of("SUPER_ADMIN")), eq(true), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), eq(false), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), eq(com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump.PATCH)))
            .willReturn(new SkillPublishService.PublishResult(12L, "demo-skill", version));

        PlatformPrincipal principal = new PlatformPrincipal(
            "usr_1",
            "publisher",
            "publisher@example.com",
            "",
            "local",
            Set.of("SUPER_ADMIN")
        );
        var auth = new UsernamePasswordAuthenticationToken(
            principal,
            null,
            List.of(new SimpleGrantedAuthority("ROLE_SUPER_ADMIN"))
        );

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "skill.zip",
            "application/zip",
            buildZipBytes()
        );

        mockMvc.perform(multipart("/api/v1/skills/semi/publish")
                .file(file)
                .param("visibility", "PUBLIC")
                .param("confirmWarnings", "true")
                .with(authentication(auth))
                .with(csrf()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value(0));
    }

    @Test
    void publish_nestedSkillMdReturnsWarningForIgnoredFiles() throws Exception {
        PlatformPrincipal principal = new PlatformPrincipal(
            "usr_1", "publisher", "publisher@example.com", "", "local", Set.of("SUPER_ADMIN"));
        var auth = new UsernamePasswordAuthenticationToken(
            principal, null, List.of(new SimpleGrantedAuthority("ROLE_SUPER_ADMIN")));

        MockMultipartFile file = new MockMultipartFile(
            "file", "skill.zip", "application/zip",
            buildZipWithNestedSkillMd());

        mockMvc.perform(multipart("/api/v1/skills/semi/publish")
                .file(file)
                .param("visibility", "PUBLIC")
                .with(authentication(auth))
                .with(csrf()))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.msg").value(
                org.hamcrest.Matchers.containsString("stray.txt")));

        verify(skillPublishService, never()).publishSelectedVersion(eq("semi"), anyList(), eq("usr_1"), eq(SkillVisibility.PUBLIC), eq(Set.of("SUPER_ADMIN")), eq(false), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), eq(false), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), eq(com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump.PATCH));
    }

    @Test
    void publish_nestedSkillMdSucceedsWithConfirmWarnings() throws Exception {
        SkillVersion version = new SkillVersion(12L, "1.0.0", "usr_1");
        version.setStatus(SkillVersionStatus.PENDING_REVIEW);
        version.setFileCount(1);
        version.setTotalSize(128L);
        ReflectionTestUtils.setField(version, "id", 34L);

        given(skillPublishService.publishSelectedVersion(eq("semi"), ArgumentMatchers.<List<PackageEntry>>any(), eq("usr_1"), eq(SkillVisibility.PUBLIC), eq(Set.of("SUPER_ADMIN")), eq(true), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), eq(false), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), eq(com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump.PATCH)))
            .willReturn(new SkillPublishService.PublishResult(12L, "demo-skill", version));

        PlatformPrincipal principal = new PlatformPrincipal(
            "usr_1", "publisher", "publisher@example.com", "", "local", Set.of("SUPER_ADMIN"));
        var auth = new UsernamePasswordAuthenticationToken(
            principal, null, List.of(new SimpleGrantedAuthority("ROLE_SUPER_ADMIN")));

        MockMultipartFile file = new MockMultipartFile(
            "file", "skill.zip", "application/zip",
            buildZipWithNestedSkillMd());

        mockMvc.perform(multipart("/api/v1/skills/semi/publish")
                .file(file)
                .param("visibility", "PUBLIC")
                .param("confirmWarnings", "true")
                .with(authentication(auth))
                .with(csrf()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.code").value(0));
    }

    @ParameterizedTest
    @EnumSource(com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump.class)
    void publishPassesDisplayNameAndVersionChoiceWithoutRewritingPackage(
            com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump bump) throws Exception {
        SkillVersion version = new SkillVersion(12L, "1.0.0", "usr_1");
        version.setStatus(SkillVersionStatus.PENDING_REVIEW);
        given(skillPublishService.publishSelectedVersion(eq("semi"), ArgumentMatchers.<List<PackageEntry>>any(), eq("usr-choice-" + bump), eq(SkillVisibility.PUBLIC), eq(Set.of("SUPER_ADMIN")), eq(false), eq(" 网页标题 "), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), eq(false), org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull(), eq(bump)))
                .willReturn(new SkillPublishService.PublishResult(12L, "demo-skill", version));
        var principal = new PlatformPrincipal("usr-choice-" + bump, "publisher", "publisher@example.com", "", "local", Set.of("SUPER_ADMIN"));
        var auth = new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_SUPER_ADMIN")));
        mockMvc.perform(multipart("/api/v1/skills/semi/publish")
                .file(new MockMultipartFile("file", "skill.zip", "application/zip", buildZipBytes()))
                .param("visibility", "PUBLIC").param("displayName", " 网页标题 ").param("versionBump", bump.name())
                .with(authentication(auth)).with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    void publishRejectsUnknownVersionChoiceBeforePublication() throws Exception {
        var principal = new PlatformPrincipal("usr_1", "publisher", "publisher@example.com", "", "local", Set.of("SUPER_ADMIN"));
        var auth = new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_SUPER_ADMIN")));
        mockMvc.perform(multipart("/api/v1/skills/semi/publish")
                .file(new MockMultipartFile("file", "skill.zip", "application/zip", buildZipBytes()))
                .param("visibility", "PUBLIC").param("versionBump", "AUTO")
                .with(authentication(auth)).with(csrf()))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(skillPublishService);
    }

    @Test
    void publishSelectionRequiredReturnsTheCandidatesAsData() throws Exception {
        Skill maintained = Skill.namespaceOwned(1L, "demo-skill", SkillVisibility.NAMESPACE_ONLY);
        ReflectionTestUtils.setField(maintained, "id", 202L);
        maintained.setDisplayName("Demo Skill");
        given(skillPublishService.publishSelectedVersion(eq("semi"), ArgumentMatchers.<List<PackageEntry>>any(),
                eq("usr_1"), eq(SkillVisibility.NAMESPACE_ONLY), eq(Set.of()), eq(false),
                ArgumentMatchers.isNull(), ArgumentMatchers.isNull(), ArgumentMatchers.isNull(), eq(false),
                ArgumentMatchers.isNull(), ArgumentMatchers.isNull(), eq(com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump.PATCH)))
                .willThrow(new SkillSelectionRequiredException("demo-skill", List.of(maintained)));
        var principal = new PlatformPrincipal("usr_1", "publisher", "publisher@example.com", "", "local", Set.of());
        var auth = new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER")));

        mockMvc.perform(multipart("/api/web/skills/semi/publish")
                .file(new MockMultipartFile("file", "skill.zip", "application/zip", buildZipBytes()))
                .param("visibility", "NAMESPACE_ONLY")
                .with(authentication(auth)).with(csrf()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(409))
                .andExpect(jsonPath("$.errorCode").value("error.skill.selectionRequired"))
                .andExpect(jsonPath("$.msg").value(org.hamcrest.Matchers.containsString("202")))
                .andExpect(jsonPath("$.data.slug").value("demo-skill"))
                .andExpect(jsonPath("$.data.candidates.length()").value(1))
                .andExpect(jsonPath("$.data.candidates[0].skillId").value(202))
                .andExpect(jsonPath("$.data.candidates[0].displayName").value("Demo Skill"))
                .andExpect(jsonPath("$.data.candidates[0].visibility").value("NAMESPACE_ONLY"));
    }

    @Test
    void publishPassesTheSelectedRecordOn() throws Exception {
        SkillVersion version = new SkillVersion(202L, "2.0.0", "usr_1");
        version.setStatus(SkillVersionStatus.PENDING_REVIEW);
        given(skillPublishService.publishSelectedVersion(eq("semi"), ArgumentMatchers.<List<PackageEntry>>any(),
                eq("usr_1"), eq(SkillVisibility.NAMESPACE_ONLY), eq(Set.of()), eq(false),
                ArgumentMatchers.isNull(), ArgumentMatchers.isNull(), ArgumentMatchers.isNull(), eq(false),
                ArgumentMatchers.isNull(), eq(202L), eq(com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump.PATCH)))
                .willReturn(new SkillPublishService.PublishResult(202L, "demo-skill", version));
        var principal = new PlatformPrincipal("usr_1", "publisher", "publisher@example.com", "", "local", Set.of());
        var auth = new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER")));

        mockMvc.perform(multipart("/api/web/skills/semi/publish")
                .file(new MockMultipartFile("file", "skill.zip", "application/zip", buildZipBytes()))
                .param("visibility", "NAMESPACE_ONLY").param("skillId", "202")
                .with(authentication(auth)).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.skillId").value(202));
    }

    @Test
    void packagePreviewReturnsDefaultsWithoutPublishing() throws Exception {
        byte[] archive;
        try (var output = new ByteArrayOutputStream(); var zip = new ZipOutputStream(output)) {
            zip.putNextEntry(new ZipEntry("SKILL.md"));
            zip.write("---\nname: example-skill\ndescription: Package summary\nversion: 1.0.0\nmetadata:\n  display-name: 包内标题\n---\nBody".getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
            zip.finish();
            archive = output.toByteArray();
        }
        var principal = new PlatformPrincipal("usr_1", "publisher", "publisher@example.com", "", "local", Set.of());
        var auth = new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER")));
        for (String base : List.of("/api/v1", "/api/web")) {
            mockMvc.perform(multipart(base + "/skills/package-preview")
                    .file(new MockMultipartFile("file", "skill.zip", "application/zip", archive))
                    .with(authentication(auth)).with(csrf()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.name").value("example-skill"))
                    .andExpect(jsonPath("$.data.displayName").value("包内标题"))
                    .andExpect(jsonPath("$.data.description").value("Package summary"))
                    .andExpect(jsonPath("$.data.version").value("1.0.0"));
        }
        org.mockito.Mockito.verifyNoInteractions(skillPublishService);
    }

    @Test
    void packagePreviewNormalizesNestedSkillAlongsideRootReadmeLikePublish() throws Exception {
        byte[] archive;
        try (var output = new ByteArrayOutputStream(); var zip = new ZipOutputStream(output)) {
            zip.putNextEntry(new ZipEntry("README.md"));
            zip.write("Repository overview".getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
            zip.putNextEntry(new ZipEntry("foo/SKILL.md"));
            zip.write("---\nname: foo\ndescription: Nested skill\nversion: 1.0.0\nmetadata:\n  display-name: 嵌套技能\n---\nBody".getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
            zip.finish();
            archive = output.toByteArray();
        }
        var principal = new PlatformPrincipal("preview_nested", "publisher", "publisher@example.com", "", "local", Set.of());
        var auth = new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER")));
        for (String base : List.of("/api/v1", "/api/web")) {
            mockMvc.perform(multipart(base + "/skills/package-preview")
                    .file(new MockMultipartFile("file", "skill.zip", "application/zip", archive))
                    .with(authentication(auth)).with(csrf()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.name").value("foo"))
                    .andExpect(jsonPath("$.data.displayName").value("嵌套技能"))
                    .andExpect(jsonPath("$.data.description").value("Nested skill"));
        }
        org.mockito.Mockito.verifyNoInteractions(skillPublishService);
    }

    @Test
    void packagePreviewRejectsAnonymousWithoutPublishing() throws Exception {
        mockMvc.perform(multipart("/api/v1/skills/package-preview")
                .file(new MockMultipartFile("file", "skill.zip", "application/zip", buildZipBytes()))
                .with(csrf()))
                .andExpect(status().isUnauthorized());
        org.mockito.Mockito.verifyNoInteractions(skillPublishService);
    }

    private byte[] buildZipBytes() throws Exception {
        try (ByteArrayOutputStream output = new ByteArrayOutputStream();
             ZipOutputStream zip = new ZipOutputStream(output, StandardCharsets.UTF_8)) {
            zip.putNextEntry(new ZipEntry("SKILL.md"));
            zip.write("""
                ---
                name: Demo Skill
                version: 1.0.0
                ---
                """.getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
            zip.finish();
            return output.toByteArray();
        }
    }

    private byte[] buildZipWithNestedSkillMd() throws Exception {
        try (ByteArrayOutputStream output = new ByteArrayOutputStream();
             ZipOutputStream zip = new ZipOutputStream(output, StandardCharsets.UTF_8)) {
            zip.putNextEntry(new ZipEntry("my-skill/SKILL.md"));
            zip.write("""
                ---
                name: Demo Skill
                version: 1.0.0
                ---
                """.getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
            zip.putNextEntry(new ZipEntry("stray.txt"));
            zip.write("ignored file".getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
            zip.finish();
            return output.toByteArray();
        }
    }
}
