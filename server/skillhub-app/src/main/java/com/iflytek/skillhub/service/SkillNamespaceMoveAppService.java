package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.rbac.RbacService;
import com.iflytek.skillhub.domain.audit.AuditDetail;
import com.iflytek.skillhub.domain.audit.AuditLogService;
import com.iflytek.skillhub.domain.skill.service.SkillNamespaceMoveService;
import com.iflytek.skillhub.observability.RequestIdAccessor;
import jakarta.validation.constraints.NotBlank;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SkillNamespaceMoveAppService {
    private final SkillNamespaceMoveService moves;
    private final RbacService rbac;
    private final AuditLogService audit;
    private final RequestIdAccessor requestIds;

    public SkillNamespaceMoveAppService(SkillNamespaceMoveService moves, RbacService rbac,
            AuditLogService audit, RequestIdAccessor requestIds) {
        this.moves = moves;
        this.rbac = rbac;
        this.audit = audit;
        this.requestIds = requestIds;
    }

    public record MoveNamespaceTarget(@NotBlank String slug, String displayName) {}

    public List<MoveNamespaceTarget> targets(Long skillId, String actor) {
        return moves.targets(skillId, actor, rbac.getUserRoleCodes(actor).contains("SUPER_ADMIN")).stream()
                .map(n -> new MoveNamespaceTarget(n.getSlug(), n.getDisplayName())).toList();
    }

    @Transactional
    public void move(Long skillId, String source, String target, String actor, AuditRequestContext context) {
        var skill = moves.move(skillId, source, target, actor, rbac.getUserRoleCodes(actor).contains("SUPER_ADMIN"));
        audit.record(actor, "SKILL_NAMESPACE_CHANGED", "SKILL", skillId, requestIds.current(),
                context.clientIp(), context.userAgent(), AuditDetail.builder().put("slug", skill.getSlug())
                        .put("previousNamespace", source).put("targetNamespace", target).build());
    }
}
