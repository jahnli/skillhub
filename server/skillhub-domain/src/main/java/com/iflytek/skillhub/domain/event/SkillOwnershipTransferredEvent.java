package com.iflytek.skillhub.domain.event;

import java.time.Instant;

/** One receipt per personal transfer. */
public record SkillOwnershipTransferredEvent(Long skillId, String slug, String recipientId,
                                              int revision, Instant occurredAt) {
}
