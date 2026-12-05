package com.iflytek.skillhub.controller.portal;

import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.controller.BaseApiController;
import com.iflytek.skillhub.domain.namespace.NamespaceRole;
import com.iflytek.skillhub.dto.ApiResponse;
import com.iflytek.skillhub.dto.ApiResponseFactory;
import com.iflytek.skillhub.dto.SkillPublisherProfileResponse;
import com.iflytek.skillhub.service.SkillPublisherProfileAppService;
import java.util.Map;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/web/skills")
public class SkillPublisherProfileController extends BaseApiController {
    private final SkillPublisherProfileAppService profiles;

    public SkillPublisherProfileController(SkillPublisherProfileAppService profiles, ApiResponseFactory responses) {
        super(responses);
        this.profiles = profiles;
    }

    @GetMapping("/{namespace}/{slug}/publisher")
    public ResponseEntity<ApiResponse<SkillPublisherProfileResponse>> getSkillPublisherProfile(
            @PathVariable String namespace, @PathVariable String slug,
            @RequestParam(required = false) Long skillId,
            @AuthenticationPrincipal PlatformPrincipal viewer,
            @RequestAttribute(value = "userNsRoles", required = false) Map<Long, NamespaceRole> namespaceRoles) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ok("response.success.read",
                profiles.getProfile(namespace, slug, skillId, viewer, namespaceRoles)));
    }
}
