package com.iflytek.skillhub.controller;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.domain.namespace.NamespaceMemberRepository;
import com.iflytek.skillhub.domain.shared.exception.DomainForbiddenException;
import com.iflytek.skillhub.dto.*;
import com.iflytek.skillhub.service.SkillLikeAppService;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SkillLikeControllerTest {
    @Autowired MockMvc mvc;
    @MockitoBean SkillLikeAppService service;
    @MockitoBean NamespaceMemberRepository members;

    @Test void anonymousReadWorksThroughBothRoutesWithoutExposingAccountIdentifiers() throws Exception {
        var person = new SkillLikeUserResponse(2L, "Alice", "/avatar.png", Instant.EPOCH, null);
        when(service.summary(eq(10L), isNull(), any(), eq(Set.of())))
                .thenReturn(new SkillLikeSummaryResponse(1, false, List.of(person)));
        when(service.list(eq(10L), isNull(), any(), eq(Set.of()), eq(0), eq(20)))
                .thenReturn(new PageResponse<>(List.of(person), 1, 0, 20));
        for (String base : List.of("/api/v1", "/api/web")) {
            mvc.perform(get(base + "/skills/10/likes"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(1))
                    .andExpect(jsonPath("$.data.liked").value(false))
                    .andExpect(jsonPath("$.data.recentUsers[0].displayName").value("Alice"))
                    .andExpect(header().string("Cache-Control", "no-store"))
                    .andExpect(jsonPath("$.data.recentUsers[0].profile").doesNotExist())
                    .andExpect(jsonPath("$.data.recentUsers[0].userId").doesNotExist());
            mvc.perform(get(base + "/skills/10/likes/users"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.items[0].likedAt").exists())
                    .andExpect(header().string("Cache-Control", "no-store"))
                    .andExpect(jsonPath("$.data.items[0].profile").doesNotExist());
        }
    }

    @Test void authenticatedReadsPassTrustedViewerAndSerializeDirectoryProfile() throws Exception {
        var principal = new PlatformPrincipal("real-viewer", "Viewer", null, null, "local", Set.of());
        var auth = new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER")));
        var account = new com.iflytek.skillhub.domain.user.UserAccount("private-account-id", "Alice", "alice@example.test", "/avatar.png");
        account.updateEmployeeProfile("Example", "Engineering", "E100", "Engineer", "555-0100");
        var person = new SkillLikeUserResponse(2L, "Alice", "/avatar.png", Instant.EPOCH,
                SkillPublisherProfileResponse.fromAccount(account, "alice", Set.of("USER"), false));
        when(service.summary(eq(10L), eq("real-viewer"), any(), eq(Set.of())))
                .thenReturn(new SkillLikeSummaryResponse(1, false, List.of(person)));
        when(service.list(eq(10L), eq("real-viewer"), any(), eq(Set.of()), eq(0), eq(20)))
                .thenReturn(new PageResponse<>(List.of(person), 1, 0, 20));
        for (String base : List.of("/api/v1", "/api/web")) {
            mvc.perform(get(base + "/skills/10/likes?userId=forged").with(authentication(auth)))
                    .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                    .andExpect(jsonPath("$.data.recentUsers[0].profile.department").value("Engineering"))
                    .andExpect(jsonPath("$.data.recentUsers[0].profile.email").value("alice@example.test"))
                    .andExpect(jsonPath("$.data.recentUsers[0].profile.userId").doesNotExist());
            mvc.perform(get(base + "/skills/10/likes/users?userId=forged").with(authentication(auth)))
                    .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                    .andExpect(jsonPath("$.data.items[0].profile.username").value("alice"));
        }
    }

    @Test void anonymousMutationsAreRejected() throws Exception {
        for (String base : List.of("/api/v1", "/api/web")) {
            mvc.perform(put(base + "/skills/10/like").with(csrf())).andExpect(status().isUnauthorized());
            mvc.perform(delete(base + "/skills/10/like").with(csrf())).andExpect(status().isUnauthorized());
        }
        verifyNoInteractions(service);
    }

    @Test void sessionMutationRequiresCsrfAndUsesTrustedPrincipal() throws Exception {
        var principal = new PlatformPrincipal("real-user", "Name", null, null, "local", Set.of());
        var auth = new UsernamePasswordAuthenticationToken(principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER")));
        // The configured invalid-session strategy maps missing CSRF in this session to 401.
        mvc.perform(put("/api/web/skills/10/like").with(authentication(auth)))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value(401));
        verifyNoInteractions(service);
        mvc.perform(put("/api/web/skills/10/like?userId=forged").with(authentication(auth)).with(csrf()))
                .andExpect(status().isOk());
        verify(service).like(eq(10L), eq("real-user"), any(), eq(Set.of()));
        mvc.perform(delete("/api/web/skills/10/like?userId=forged").with(authentication(auth)).with(csrf()))
                .andExpect(status().isOk());
        verify(service).unlike(10L, "real-user");
    }

    @Test void accessDenialIsNotConvertedToEmptyPublicData() throws Exception {
        when(service.summary(eq(10L), isNull(), any(), any())).thenThrow(new DomainForbiddenException("error.skill.access.denied", "private"));
        mvc.perform(get("/api/web/skills/10/likes")).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value(403));
    }
}
