package com.iflytek.skillhub.controller.portal;

import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.controller.BaseApiController;
import com.iflytek.skillhub.domain.namespace.NamespaceRole;
import com.iflytek.skillhub.dto.*;
import com.iflytek.skillhub.service.SkillLikeAppService;
import java.util.Map;
import java.util.Set;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping({"/api/v1/skills", "/api/web/skills"})
public class SkillLikeController extends BaseApiController {
    private final SkillLikeAppService service;

    public SkillLikeController(ApiResponseFactory responseFactory, SkillLikeAppService service) {
        super(responseFactory);
        this.service = service;
    }

    @GetMapping("/{skillId}/likes")
    public ResponseEntity<ApiResponse<SkillLikeSummaryResponse>> getSkillLikes(@PathVariable Long skillId,
            @AuthenticationPrincipal PlatformPrincipal principal,
            @RequestAttribute(value = "userNsRoles", required = false) Map<Long, NamespaceRole> roles) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ok("response.success.read",
                service.summary(skillId, principal != null ? principal.userId() : null,
                        roles, principal != null ? principal.platformRoles() : Set.of())));
    }

    @GetMapping("/{skillId}/likes/users")
    public ResponseEntity<ApiResponse<PageResponse<SkillLikeUserResponse>>> listSkillLikeUsers(@PathVariable Long skillId,
            @AuthenticationPrincipal PlatformPrincipal principal,
            @RequestAttribute(value = "userNsRoles", required = false) Map<Long, NamespaceRole> roles,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ok("response.success.read",
                service.list(skillId, principal != null ? principal.userId() : null,
                        roles, principal != null ? principal.platformRoles() : Set.of(), page, size)));
    }

    @PutMapping("/{skillId}/like")
    public ApiResponse<Void> likeSkill(@PathVariable Long skillId,
            @AuthenticationPrincipal PlatformPrincipal principal,
            @RequestAttribute(value = "userNsRoles", required = false) Map<Long, NamespaceRole> roles) {
        service.like(skillId, principal.userId(), roles, principal.platformRoles());
        return ok("response.success.updated", null);
    }

    @DeleteMapping("/{skillId}/like")
    public ApiResponse<Void> unlikeSkill(@PathVariable Long skillId, @AuthenticationPrincipal PlatformPrincipal principal) {
        service.unlike(skillId, principal.userId());
        return ok("response.success.updated", null);
    }
}
