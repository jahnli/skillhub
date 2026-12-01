package com.iflytek.skillhub.bootstrap;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.iflytek.skillhub.bootstrap.BuiltinSkillManifestLoader.ManifestItem;
import com.iflytek.skillhub.domain.skill.validation.PackageEntry;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;

/** Explicit, hash-pinned corrections for the semi namespace migration only.
 * The downloaded archive is verified before this runs. Normal publishing remains immutable.
 */
final class BuiltinSkillPackageCorrections {
    private static final List<Correction> CORRECTIONS = load();

    private BuiltinSkillPackageCorrections() { }

    static List<PackageEntry> apply(ManifestItem item, List<PackageEntry> entries) {
        List<Correction> selected = CORRECTIONS.stream()
                .filter(rule -> rule.slug().equals(item.slug()) && rule.version().equals(item.version())
                        && rule.archiveSha256().equals(item.sha256()))
                .toList();
        if (selected.isEmpty()) return entries;

        List<PackageEntry> corrected = new ArrayList<>(entries);
        for (Correction rule : selected) {
            int index = -1;
            for (int i = 0; i < corrected.size(); i++) {
                if (corrected.get(i).path().equals(rule.path())) {
                    if (index >= 0) throw new IllegalArgumentException("Duplicate correction path: " + rule.path());
                    index = i;
                }
            }
            if (index < 0) throw new IllegalArgumentException("Missing correction path: " + rule.path());
            PackageEntry entry = corrected.get(index);
            String digest = sha256(entry.content());
            if (digest.equals(rule.afterSha256())) continue;
            if (!digest.equals(rule.beforeSha256())) {
                throw new IllegalArgumentException("Unexpected built-in correction content: " + rule.path());
            }
            String content = new String(entry.content(), StandardCharsets.UTF_8);
            for (List<String> replacement : rule.replacements()) {
                content = content.replace(replacement.get(0), replacement.get(1));
            }
            byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
            if (!sha256(bytes).equals(rule.afterSha256())) {
                throw new IllegalStateException("Invalid built-in correction digest: " + rule.path());
            }
            corrected.set(index, new PackageEntry(entry.path(), bytes, bytes.length, entry.contentType()));
        }
        return List.copyOf(corrected);
    }

    private static List<Correction> load() {
        try (var input = BuiltinSkillPackageCorrections.class.getResourceAsStream(
                "/builtin-skills/semi-package-corrections.json")) {
            if (input == null) throw new IllegalStateException("Missing semi package corrections");
            return new ObjectMapper().readValue(input, new TypeReference<>() { });
        } catch (IOException exception) {
            throw new IllegalStateException("Invalid semi package corrections", exception);
        }
    }

    private static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private record Correction(String slug, String version, String archiveSha256, String path,
                              String beforeSha256, String afterSha256, List<List<String>> replacements) { }
}
