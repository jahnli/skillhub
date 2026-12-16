package com.iflytek.skillhub.controller.admin;

import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.controller.BaseApiController;
import com.iflytek.skillhub.dto.ApiResponse;
import com.iflytek.skillhub.dto.ApiResponseFactory;
import com.iflytek.skillhub.dto.SkillOverview;
import com.iflytek.skillhub.service.SkillOverviewService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/admin/skill-overview")
public class SkillOverviewController extends BaseApiController {
    private final SkillOverviewService overview;
    public SkillOverviewController(ApiResponseFactory responses, SkillOverviewService overview) {
        super(responses);
        this.overview = overview;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('AUDITOR','SUPER_ADMIN')")
    public ApiResponse<SkillOverview> getSkillOverview(@RequestParam LocalDate start, @RequestParam LocalDate end,
                                                     @AuthenticationPrincipal PlatformPrincipal viewer) {
        return ok("response.success.read", overview.read(start, end, viewer.platformRoles()));
    }
}
