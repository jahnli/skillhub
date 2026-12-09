package com.iflytek.skillhub.domain.skill.metadata;

import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import static org.junit.jupiter.api.Assertions.*;

class SkillPublicationVersionTest {
    private static final Instant NOW = LocalDate.of(2026, 12, 6)
            .atStartOfDay(ZoneId.systemDefault()).toInstant();

    @ParameterizedTest
    @EnumSource(SkillVersionBump.class)
    void firstPublicationAlwaysStartsAtOne(SkillVersionBump bump) {
        assertEquals("1.0.0+20261206", SkillPublicationVersion.next(bump, List.of(), NOW));
    }

    @Test
    void incrementsHighestCoreAndResetsLowerComponents() {
        var history = List.of("2.1.9+20261205", "2.1.8+20261206", "1.9.99", "20261205.152540");
        assertEquals("2.1.10+20261206", SkillPublicationVersion.next(SkillVersionBump.PATCH, history, NOW));
        assertEquals("2.2.0+20261206", SkillPublicationVersion.next(SkillVersionBump.MINOR, history, NOW));
        assertEquals("3.0.0+20261206", SkillPublicationVersion.next(SkillVersionBump.MAJOR, history, NOW));
        assertEquals("2.1.10+20261206", SkillPublicationVersion.next(null, history, NOW));
        assertEquals("1.0.0+20261206", SkillPublicationVersion.next(null, List.of("20261205.152540"), NOW));
    }

    @Test
    void currentVersionUsesNumericCoreAndLatestDateWhileIgnoringLegacyFormats() {
        assertEquals("1.10.0+20261205", SkillPublicationVersion.current(List.of(
                "1.9.99+20261206", "1.10.0", "1.10.0+20261204", "1.10.0+20261205", "v20")));
        assertNull(SkillPublicationVersion.current(List.of()));
        assertNull(SkillPublicationVersion.current(List.of("20261205.152540", "v20")));
    }

    @Test
    void sameDayReleasesAdvanceTheCoreAndLegacyUndatedVersionsCount() {
        assertEquals("1.0.2+20261206", SkillPublicationVersion.next(null,
                List.of("1.0.0+20261206", "1.0.1"), NOW));
    }

    @Test
    void usesServerCalendarDayAtMidnight() {
        Instant before = NOW.minusSeconds(1);
        String date = DateTimeFormatter.BASIC_ISO_DATE.format(before.atZone(ZoneId.systemDefault()).toLocalDate());
        assertEquals("1.0.0+" + date, SkillPublicationVersion.next(null, List.of(), before));
        assertEquals("1.0.0+20261206", SkillPublicationVersion.next(null, List.of(), NOW));
    }

    @Test
    void handlesLargeComponentsWithoutOverflowButRespectsStorageLength() {
        assertEquals("9007199254740994.0.0+20261206", SkillPublicationVersion.next(SkillVersionBump.MAJOR,
                List.of("9007199254740993.9.9"), NOW));
        assertThrows(DomainBadRequestException.class,
                () -> SkillPublicationVersion.next(null, List.of("1".repeat(52) + ".0.0"), NOW));
    }
}
