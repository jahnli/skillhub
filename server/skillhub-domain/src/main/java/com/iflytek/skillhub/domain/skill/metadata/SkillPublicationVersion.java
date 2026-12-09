package com.iflytek.skillhub.domain.skill.metadata;

import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import java.math.BigInteger;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Collection;
import java.util.regex.Pattern;

/** Version policy for new platform publications; historical and source versions remain readable. */
public final class SkillPublicationVersion {
    private static final Pattern VERSION = Pattern.compile(
            "(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)(?:\\+([0-9]{8}))?");

    private SkillPublicationVersion() {}

    public static LocalDate submissionDate(Instant createdAt) {
        return createdAt == null ? null : createdAt.atZone(ZoneId.systemDefault()).toLocalDate();
    }

    public static String next(SkillVersionBump bump, Collection<String> history, Instant now) {
        String date = DateTimeFormatter.BASIC_ISO_DATE.format(submissionDate(now));
        String current = current(history);
        BigInteger[] highest = null;
        if (current != null) {
            var match = VERSION.matcher(current);
            match.matches();
            highest = new BigInteger[] {new BigInteger(match.group(1)), new BigInteger(match.group(2)),
                    new BigInteger(match.group(3))};
        }
        String core = highest == null ? "1.0.0" : switch (bump == null ? SkillVersionBump.PATCH : bump) {
            case PATCH -> highest[0] + "." + highest[1] + "." + highest[2].add(BigInteger.ONE);
            case MINOR -> highest[0] + "." + highest[1].add(BigInteger.ONE) + ".0";
            case MAJOR -> highest[0].add(BigInteger.ONE) + ".0.0";
        };
        return checked(core + "+" + date);
    }

    /** Highest retained platform version used as the base for the next publication, or null. */
    public static String current(Collection<String> history) {
        String current = null;
        BigInteger[] highest = null;
        for (String previous : history) {
            if (previous == null) continue;
            var match = VERSION.matcher(previous);
            if (!match.matches()) continue;
            BigInteger[] parts = {new BigInteger(match.group(1)), new BigInteger(match.group(2)),
                    new BigInteger(match.group(3))};
            int comparison = highest == null ? 1 : compare(parts, highest);
            if (comparison > 0 || (comparison == 0 && previous.compareTo(current) > 0)) {
                highest = parts;
                current = previous;
            }
        }
        return current;
    }

    private static int compare(BigInteger[] left, BigInteger[] right) {
        for (int i = 0; i < left.length; i++) {
            int comparison = left[i].compareTo(right[i]);
            if (comparison != 0) return comparison;
        }
        return 0;
    }

    private static String checked(String version) {
        if (version.length() > 64) throw invalid(version);
        return version;
    }

    private static DomainBadRequestException invalid(String version) {
        return new DomainBadRequestException("error.skill.publish.version.invalid", version);
    }
}
