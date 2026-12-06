package com.iflytek.skillhub.controller.portal;

import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.controller.BaseApiController;
import com.iflytek.skillhub.domain.shared.exception.DomainForbiddenException;
import com.iflytek.skillhub.dto.ApiResponse;
import com.iflytek.skillhub.dto.ApiResponseFactory;
import com.iflytek.skillhub.service.AuditRequestContext;
import com.iflytek.skillhub.service.SkillNamespaceMoveAppService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/web/skill-namespace-moves/{skillId}")
public class SkillNamespaceMoveController extends BaseApiController {
    private final SkillNamespaceMoveAppService service;

    public SkillNamespaceMoveController(ApiResponseFactory responses, SkillNamespaceMoveAppService service) {
        super(responses);
        this.service = service;
    }

    @GetMapping("/targets")
    public ApiResponse<List<SkillNamespaceMoveAppService.MoveNamespaceTarget>> namespaceMoveTargets(
            @PathVariable Long skillId, @AuthenticationPrincipal PlatformPrincipal principal) {
        return ok("response.success", service.targets(skillId, sessionActor(principal)));
    }

    public record MoveSkillNamespaceRequest(@NotBlank String source, @NotBlank String target) {}

    @PostMapping
    public ApiResponse<Void> moveSkillNamespace(@PathVariable Long skillId,
            @Valid @RequestBody MoveSkillNamespaceRequest request, @AuthenticationPrincipal PlatformPrincipal principal,
            HttpServletRequest http) {
        service.move(skillId, request.source(), request.target(), sessionActor(principal), AuditRequestContext.from(http));
        return ok("response.success.updated", null);
    }

    private String sessionActor(PlatformPrincipal principal) {
        if (principal == null || principal.tokenCapabilities() != null) throw new DomainForbiddenException("error.auth.required");
        return principal.userId();
    }
}
