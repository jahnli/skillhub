package com.iflytek.skillhub.domain.event;

import java.time.Instant;
import java.util.UUID;

public record ReviewSubmittedEvent(Long reviewId, Long skillId, Long versionId, String submitterId,
                                   Long namespaceId, boolean submittedOnUpload, String eventId, Instant occurredAt) {
    public ReviewSubmittedEvent(Long reviewId, Long skillId, Long versionId, String submitterId, Long namespaceId) {
        this(reviewId, skillId, versionId, submitterId, namespaceId, false);
    }
    public ReviewSubmittedEvent(Long reviewId, Long skillId, Long versionId, String submitterId,
                                Long namespaceId, boolean submittedOnUpload) {
        this(reviewId, skillId, versionId, submitterId, namespaceId, submittedOnUpload,
                UUID.randomUUID().toString(), Instant.now());
    }
    public ReviewSubmittedEvent {
        java.util.Objects.requireNonNull(eventId);
        java.util.Objects.requireNonNull(occurredAt);
    }
}
