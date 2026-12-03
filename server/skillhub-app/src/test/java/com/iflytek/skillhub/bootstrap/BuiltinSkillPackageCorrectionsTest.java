package com.iflytek.skillhub.bootstrap;

import com.iflytek.skillhub.bootstrap.BuiltinSkillManifestLoader.ManifestItem;
import com.iflytek.skillhub.domain.skill.validation.PackageEntry;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.zip.ZipInputStream;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BuiltinSkillPackageCorrectionsTest {
    private static final String ARCHIVE_SHA = "4c3d788f83163877e5f4e0607bc2cfa09eb5bb81627e3d690d59d02ba8cf6c49";
    private static final ManifestItem ITEM = new ManifestItem("skillhub-cli", "2.0.2", "https://example.invalid/archive.zip", ARCHIVE_SHA);

    @Test
    void correctsPinnedBytesAndPreservesPackageManagerGlobalFlag() throws Exception {
        List<PackageEntry> corrected = BuiltinSkillPackageCorrections.apply(ITEM, originalEntries());
        String guide = new String(corrected.get(0).content(), StandardCharsets.UTF_8);
        assertThat(guide).contains("@semi/skillhub-cli", "npm install --global @astron-team/skillhub")
                .doesNotContain("@global");
        assertThat(new String(corrected.get(1).content(), StandardCharsets.UTF_8))
                .contains("A bare slug resolves to `semi`", "non-`semi` namespace");
        assertThat(corrected.get(0).size()).isEqualTo(corrected.get(0).content().length);
        assertThat(BuiltinSkillPackageCorrections.apply(ITEM, corrected).get(0).content())
                .isEqualTo(corrected.get(0).content());
    }

    @Test
    void rejectsChangedOrMissingFilesRatherThanRewritingUnknownPublishedContent() throws Exception {
        List<PackageEntry> entries = originalEntries();
        assertThatThrownBy(() -> BuiltinSkillPackageCorrections.apply(ITEM, List.of(entries.get(0))))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("Missing correction path");
        byte[] modified = "@global/modified".getBytes(StandardCharsets.UTF_8);
        assertThatThrownBy(() -> BuiltinSkillPackageCorrections.apply(ITEM,
                List.of(new PackageEntry("SKILL.md", modified, modified.length, "text/markdown"), entries.get(1))))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("Unexpected built-in correction content");
    }

    @Test
    void leavesOtherVersionsAndArchiveDigestsUntouched() throws Exception {
        List<PackageEntry> entries = originalEntries();
        assertThat(BuiltinSkillPackageCorrections.apply(new ManifestItem("skillhub-cli", "2.0.3", ITEM.url(), ARCHIVE_SHA), entries))
                .isSameAs(entries);
        assertThat(BuiltinSkillPackageCorrections.apply(new ManifestItem("skillhub-cli", "2.0.2", ITEM.url(), "0".repeat(64)), entries))
                .isSameAs(entries);
    }

    private List<PackageEntry> originalEntries() throws Exception {
        // Published correction digests must use historical bytes, never the evolving guide.
        List<PackageEntry> entries = new ArrayList<>();
        try (var input = getClass().getResourceAsStream("/builtin-skills/skillhub-cli-2.0.2.zip")) {
            assertThat(input).isNotNull();
            byte[] archive = input.readAllBytes();
            assertThat(java.util.HexFormat.of().formatHex(
                    java.security.MessageDigest.getInstance("SHA-256").digest(archive))).isEqualTo(ARCHIVE_SHA);
            try (var zip = new ZipInputStream(new java.io.ByteArrayInputStream(archive))) {
                for (var entry = zip.getNextEntry(); entry != null; entry = zip.getNextEntry()) {
                    if (entry.getName().equals("SKILL.md") || entry.getName().equals("references/cli-operations.md")) {
                        byte[] bytes = zip.readAllBytes();
                        entries.add(new PackageEntry(entry.getName(), bytes, bytes.length, "text/markdown"));
                    }
                }
            }
        }
        return entries;
    }
}
