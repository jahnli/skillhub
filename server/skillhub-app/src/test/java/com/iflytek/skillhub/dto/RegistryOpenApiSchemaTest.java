package com.iflytek.skillhub.dto;

import com.iflytek.skillhub.dto.cli.CliResolveResponse;
import io.swagger.v3.core.converter.AnnotatedType;
import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.oas.models.media.Schema;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class RegistryOpenApiSchemaTest {

    @Test
    void skillFeedbackContractsExposeTextReviewsWithoutScores() {
        for (Class<?> type : new Class<?>[] {SkillDetailResponse.class, SkillSummaryResponse.class,
                SkillReviewResponse.class, SkillReviewMeResponse.class, SkillReviewRequest.class}) {
            var schema = ModelConverters.getInstance().resolveAsResolvedSchema(new AnnotatedType(type)).schema;
            assertThat(schema.getProperties()).as(type.getSimpleName())
                    .doesNotContainKeys("ratingAvg", "ratingCount", "score", "rated");
        }
        var request = ModelConverters.getInstance()
                .resolveAsResolvedSchema(new AnnotatedType(SkillReviewRequest.class)).schema;
        assertThat(request.getRequired()).containsExactly("reviewText");
    }

    @Test
    void examplesSummaryFieldsAreOptionalAndStatusIsBounded() {
        var resolved = ModelConverters.getInstance().resolveAsResolvedSchema(new AnnotatedType(SkillPackagePreviewResponse.class));
        Schema<?> schema = resolved.schema;
        assertThat(schema.getRequired()).isNullOrEmpty();
        assertThat(schema.getProperties().get("examplesStatus").getEnum()).containsExactly("ready", "none", "invalid");
        assertThat(schema.getProperties()).containsKey("examplesCount");
    }

    @Test
    void resolvedSkillDeclaresEveryInstallationIdentityFieldRequired() {
        var resolved = ModelConverters.getInstance().resolveAsResolvedSchema(
                new AnnotatedType(CliResolveResponse.class));

        Schema<?> schema = resolved.schema;
        assertThat(schema.getRequired()).containsExactlyInAnyOrder(
                "namespace", "slug", "version", "versionId", "fingerprint", "downloadUrl");
        assertThat(schema.getProperties().get("versionId").getFormat()).isEqualTo("int64");
    }

    @Test
    void versionHistoryPreservesNullableChangelogAndPublicationTime() {
        var resolved = ModelConverters.getInstance().resolveAsResolvedSchema(
                new AnnotatedType(SkillVersionResponse.class));

        Schema<?> schema = resolved.schema;
        assertThat(schema.getProperties().get("changelog").getNullable()).isTrue();
        assertThat(schema.getProperties().get("publishedAt").getNullable()).isTrue();
        assertThat(schema.getProperties().get("publishedAt").getFormat()).isEqualTo("date-time");
    }
}
