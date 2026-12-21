package com.iflytek.skillhub.dto;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.iflytek.skillhub.SkillhubApplication;
import com.iflytek.skillhub.TestRedisConfig;
import com.iflytek.skillhub.search.SearchRebuildService;
import com.iflytek.skillhub.storage.ObjectStorageService;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.Import;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Generates the complete HTTP contract; the test database does not validate persistence behavior. */
@SpringBootTest(classes = SkillhubApplication.class,
        properties = {"skillhub.builtin-skills.enabled=false", "skillhub.bootstrap.admin.enabled=false"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestRedisConfig.class)
class SkillPublicationOpenApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @MockitoBean ObjectStorageService storage;
    @MockitoBean SearchRebuildService searchRebuild;
    @MockitoBean JavaMailSender sender;

    @Test
    void publicationExposesCompatibilityChoiceAndAssignedVersion() throws Exception {
        byte[] bytes = mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        var document = mapper.readTree(bytes);
        assertThat(document.path("paths").size()).isGreaterThan(200);
        var schemas = document.path("components").path("schemas");
        assertThat(schemas.path("SkillVersionRereleaseRequest").path("properties")
                .path("versionBump").path("enum").toString()).isEqualTo("[\"PATCH\",\"MINOR\",\"MAJOR\"]");
        assertThat(schemas.path("SkillLifecycleMutationResponse").path("properties").has("version")).isTrue();
        assertThat(document.path("paths").path("/api/web/skills/publication-version-preview").has("get")).isTrue();
        assertThat(schemas.path("SkillPublicationVersionPreviewResponse").path("properties").has("version")).isTrue();
        assertThat(schemas.path("SkillPublicationVersionPreviewResponse").path("properties").has("currentVersion")).isTrue();
        String output = System.getProperty("skillhub.test.openapi-output");
        if (output != null && !output.isBlank()) Files.write(Path.of(output), bytes);
    }
}
