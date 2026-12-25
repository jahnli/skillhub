package com.iflytek.skillhub.listener;

import com.iflytek.skillhub.domain.audit.AuditDetail;
import com.iflytek.skillhub.domain.audit.AuditLogService;
import com.iflytek.skillhub.domain.event.ReviewSubmittedEvent;
import com.iflytek.skillhub.observability.RequestIdAccessor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Records implicit submission in the upload transaction. Explicit submissions have their own audit. */
@Component
public class SkillUploadReviewAuditListener {
    private final AuditLogService audit;
    private final RequestIdAccessor requestIds;

    public SkillUploadReviewAuditListener(AuditLogService audit, RequestIdAccessor requestIds) {
        this.audit = audit;
        this.requestIds = requestIds;
    }

    @EventListener
    public void record(ReviewSubmittedEvent event) {
        if (event.submittedOnUpload()) {
            audit.record(event.submitterId(), "REVIEW_SUBMIT", "REVIEW_TASK", event.reviewId(),
                    requestIds.current(), null, null, AuditDetail.of("skillVersionId", event.versionId()));
        }
    }
}
