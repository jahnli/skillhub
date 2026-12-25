package com.iflytek.skillhub.domain.event;

import java.time.Instant;

/** One receipt per personal transfer, even when a promoted copy changes owners too. */
public record SkillOwnershipTransferredEvent(Long skillId, String slug, String recipientId,
                                              int revision, Instant occurredAt) {
}
