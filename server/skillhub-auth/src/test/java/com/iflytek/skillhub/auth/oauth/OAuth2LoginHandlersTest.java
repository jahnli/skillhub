package com.iflytek.skillhub.auth.oauth;

import jakarta.servlet.http.HttpSession;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.support.StaticMessageSource;
import org.springframework.security.oauth2.core.OAuth2AuthorizationException;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.savedrequest.HttpSessionRequestCache;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class OAuth2LoginHandlersTest {

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void successHandler_redirectsToStoredReturnTo() throws Exception {
        OAuthLoginFlowService oauthLoginFlowService = mock(OAuthLoginFlowService.class);
        OAuth2LoginSuccessHandler handler = new OAuth2LoginSuccessHandler(
                new com.iflytek.skillhub.auth.session.PlatformSessionService(),
                oauthLoginFlowService, new CasdoorRegistration("oidc")
        );
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        HttpSession session = request.getSession(true);
        String originalSessionId = session.getId();
        session.setAttribute(OAuthLoginRedirectSupport.SESSION_RETURN_TO_ATTRIBUTE, "/dashboard/publish");

        var principal = new com.iflytek.skillhub.auth.rbac.PlatformPrincipal(
                "user-1", "User", "user@example.com", null, "github", Set.of()
        );
        Authentication authentication = new UsernamePasswordAuthenticationToken(
                new DefaultOAuth2User(List.of(), Map.of("platformPrincipal", principal, "login", "user"), "login"),
                null,
                List.of()
        );

        org.mockito.Mockito.when(oauthLoginFlowService.consumeReturnTo(org.mockito.ArgumentMatchers.any()))
                .thenAnswer(invocation -> {
                    HttpSession currentSession = invocation.getArgument(0);
                    Object value = currentSession.getAttribute(OAuthLoginRedirectSupport.SESSION_RETURN_TO_ATTRIBUTE);
                    currentSession.removeAttribute(OAuthLoginRedirectSupport.SESSION_RETURN_TO_ATTRIBUTE);
                    return value;
                });

        handler.onAuthenticationSuccess(request, response, authentication);

        SecurityContext securityContext = (SecurityContext) session.getAttribute(
                HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY
        );
        assertThat(response.getRedirectedUrl()).isEqualTo("/dashboard/publish");
        assertThat(request.getSession(false).getId()).isEqualTo(originalSessionId);
        assertThat(session.getAttribute(OAuthLoginRedirectSupport.SESSION_RETURN_TO_ATTRIBUTE)).isNull();
        assertThat(session.getAttribute("platformPrincipal")).isEqualTo(principal);
        assertThat(securityContext).isNotNull();
        assertThat(securityContext.getAuthentication().getPrincipal()).isEqualTo(principal);
    }

    @Test
    void successHandlerRetainsIdTokenForConfiguredCasdoorRegistration() throws Exception {
        var handler = new OAuth2LoginSuccessHandler(new com.iflytek.skillhub.auth.session.PlatformSessionService(),
                mock(OAuthLoginFlowService.class), new CasdoorRegistration("oidc"));
        var request = new MockHttpServletRequest();
        var principal = new com.iflytek.skillhub.auth.rbac.PlatformPrincipal(
                "user-1", "User", null, null, "oidc", Set.of());
        var token = mock(org.springframework.security.oauth2.core.oidc.OidcIdToken.class);
        var oidcUser = mock(org.springframework.security.oauth2.core.oidc.user.OidcUser.class);
        org.mockito.Mockito.when(oidcUser.getAttributes()).thenReturn(Map.of("platformPrincipal", principal));
        org.mockito.Mockito.when(oidcUser.getIdToken()).thenReturn(token);

        handler.onAuthenticationSuccess(request, new MockHttpServletResponse(),
                new UsernamePasswordAuthenticationToken(oidcUser, null, List.of()));
        assertThat(request.getSession().getAttribute(CasdoorSessionLogout.SESSION_TOKEN)).isSameAs(token);
    }

    @Test
    void successHandler_appliesSubPathPrefixExactlyOnce() throws Exception {
        OAuthLoginFlowService oauthLoginFlowService = mock(OAuthLoginFlowService.class);
        OAuth2LoginSuccessHandler handler = new OAuth2LoginSuccessHandler(
                new com.iflytek.skillhub.auth.session.PlatformSessionService(),
                oauthLoginFlowService, new CasdoorRegistration("oidc")
        );
        MockHttpServletRequest request = new MockHttpServletRequest();
        // X-Forwarded-Prefix is reflected into the context path under forward-headers-strategy=framework.
        request.setContextPath("/skillhub");
        MockHttpServletResponse response = new MockHttpServletResponse();
        HttpSession session = request.getSession(true);
        session.setAttribute(OAuthLoginRedirectSupport.SESSION_RETURN_TO_ATTRIBUTE, "/dashboard/publish");

        var principal = new com.iflytek.skillhub.auth.rbac.PlatformPrincipal(
                "user-1", "User", "user@example.com", null, "github", Set.of()
        );
        Authentication authentication = new UsernamePasswordAuthenticationToken(
                new DefaultOAuth2User(List.of(), Map.of("platformPrincipal", principal, "login", "user"), "login"),
                null,
                List.of()
        );
        org.mockito.Mockito.when(oauthLoginFlowService.consumeReturnTo(org.mockito.ArgumentMatchers.any()))
                .thenAnswer(invocation -> {
                    HttpSession currentSession = invocation.getArgument(0);
                    Object value = currentSession.getAttribute(OAuthLoginRedirectSupport.SESSION_RETURN_TO_ATTRIBUTE);
                    currentSession.removeAttribute(OAuthLoginRedirectSupport.SESSION_RETURN_TO_ATTRIBUTE);
                    return value;
                });

        handler.onAuthenticationSuccess(request, response, authentication);

        // Prefix applied exactly once by the redirect strategy — not doubled.
        assertThat(response.getRedirectedUrl()).isEqualTo("/skillhub/dashboard/publish");
    }

    /**
     * Regression test: when an unauthenticated client hits a protected API endpoint, Spring Security
     * caches that request. With {@code SavedRequestAwareAuthenticationSuccessHandler} the post-login
     * redirect would resolve to the cached API URL, leaving the user staring at raw JSON instead of
     * the product home. The handler must ignore the saved request and fall back to the default target.
     */
    @Test
    void successHandler_ignoresSavedApiRequestAndRedirectsToDefault() throws Exception {
        OAuthLoginFlowService oauthLoginFlowService = mock(OAuthLoginFlowService.class);
        OAuth2LoginSuccessHandler handler = new OAuth2LoginSuccessHandler(
                new com.iflytek.skillhub.auth.session.PlatformSessionService(),
                oauthLoginFlowService, new CasdoorRegistration("oidc")
        );
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setMethod("GET");
        request.setRequestURI("/api/web/skills");
        MockHttpServletResponse response = new MockHttpServletResponse();
        // Simulate Spring Security saving the API request that triggered login.
        new HttpSessionRequestCache().saveRequest(request, response);

        var principal = new com.iflytek.skillhub.auth.rbac.PlatformPrincipal(
                "user-1", "User", "user@example.com", null, "github", Set.of()
        );
        Authentication authentication = new UsernamePasswordAuthenticationToken(
                new DefaultOAuth2User(List.of(), Map.of("platformPrincipal", principal, "login", "user"), "login"),
                null,
                List.of()
        );
        org.mockito.Mockito.when(oauthLoginFlowService.consumeReturnTo(org.mockito.ArgumentMatchers.any()))
                .thenReturn(null);

        handler.onAuthenticationSuccess(request, response, authentication);

        assertThat(response.getRedirectedUrl()).isEqualTo("/");
    }

    private final StaticMessageSource messages = new StaticMessageSource();
    private final OAuth2LoginFailureHandler failureHandler = new OAuth2LoginFailureHandler(
            new OAuthLoginFlowService(List.of(), null, null), messages);

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void interactiveFailureKeepsPublicTextOutOfRedirectAndLogs(CapturedOutput output) throws Exception {
        var request = new MockHttpServletRequest();
        request.setContextPath("/assets");
        request.setSecure(true);
        request.addPreferredLocale(Locale.CHINESE);
        request.getSession().setAttribute(OAuthLoginRedirectSupport.SESSION_RETURN_TO_ATTRIBUTE, "/skills?tab=mine");
        var response = new MockHttpServletResponse();
        messages.addMessage("error.auth.casdoor.usernameTaken", Locale.CHINESE, "用户名已被占用。");
        failureHandler.onAuthenticationFailure(request, response, new LocalizedOAuthLoginException(
                "casdoor_username_unavailable", "error.auth.casdoor.usernameTaken", new RuntimeException("private-data")));

        var cookie = response.getCookie("AI_ASSET_LOGIN_ERROR");
        assertThat(cookie).isNotNull();
        String[] parts = cookie.getValue().split("\\.", 2);
        assertThat(URLDecoder.decode(parts[1], StandardCharsets.UTF_8)).isEqualTo("用户名已被占用。");
        assertThat(cookie.getPath()).isEqualTo("/assets/login");
        assertThat(cookie.getMaxAge()).isEqualTo(60);
        assertThat(cookie.getSecure()).isTrue();
        assertThat(cookie.getAttribute("SameSite")).isEqualTo("Lax");
        assertThat(response.getRedirectedUrl()).isEqualTo("/assets/login?oauthFailure=" + parts[0]
                + "&returnTo=%2Fskills%3Ftab%3Dmine");
        assertThat(request.getSession().getAttribute(OAuthLoginRedirectSupport.SESSION_RETURN_TO_ATTRIBUTE)).isNull();
        assertThat(output.getAll()).doesNotContain("用户名已被占用", "private-data", "tab=mine", cookie.getValue());
    }

    @Test
    void preservesTheProviderTokenErrorWithoutRequiringReturnTo() throws Exception {
        var error = new OAuth2Error("invalid_grant", "Approval is required.", null);
        var response = new MockHttpServletResponse();
        failureHandler.onAuthenticationFailure(new MockHttpServletRequest(), response,
                new OAuth2AuthenticationException(error, new OAuth2AuthorizationException(error)));
        assertThat(response.getRedirectedUrl()).startsWith("/login?oauthFailure=");
        assertThat(response.getCookie("AI_ASSET_LOGIN_ERROR").getValue()).endsWith(".Approval%20is%20required.");
    }

    @ParameterizedTest
    @ValueSource(strings = {"access_token=fake-credential", "Bearer fake-credential", "SQL constraint violated",
            "java.sql.SQLException: details", "first\nsecond", "<b>details</b>", "https://example.test/login", " "})
    void nonPublicProviderDetailsFallBackToGenericFailure(String text) throws Exception {
        var request = new MockHttpServletRequest();
        request.addParameter("error", "invalid_request");
        request.addParameter("error_description", text);
        var response = new MockHttpServletResponse();
        failureHandler.onAuthenticationFailure(request, response,
                new OAuth2AuthenticationException(new OAuth2Error("invalid_request", text, null)));
        assertThat(response.getRedirectedUrl()).isEqualTo("/login?oauthFailure=unknown");
        assertThat(response.getCookies()).isEmpty();
    }

    @Test
    void ignoresFrameworkDiagnosticsAndUnrelatedRequestDescriptions() throws Exception {
        var request = new MockHttpServletRequest();
        request.addParameter("error_description", "untrusted input");
        var response = new MockHttpServletResponse();
        failureHandler.onAuthenticationFailure(request, response,
                new OAuth2AuthenticationException(new OAuth2Error("invalid_response", "internal detail", null)));
        assertThat(response.getRedirectedUrl()).isEqualTo("/login?oauthFailure=unknown");
        assertThat(response.getCookies()).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"casdoor_username_unavailable", "invalid_request", "access_denied", "login_required"})
    void matchingSilentFailureImmediatelyCompletesTheCallback(String code) throws Exception {
        var request = new MockHttpServletRequest();
        var session = request.getSession();
        String target = "/auth/casdoor/silent-callback?attempt=test-attempt";
        session.setAttribute(OAuthLoginRedirectSupport.SESSION_RETURN_TO_ATTRIBUTE, target);
        session.setAttribute(SkillHubOAuth2AuthorizationRequestResolver.SILENT_STATE,
                new SkillHubOAuth2AuthorizationRequestResolver.SilentCheck("state", session.getId(), null, "oidc"));
        request.addParameter("state", "state");
        var response = new MockHttpServletResponse();
        failureHandler.onAuthenticationFailure(request, response, new OAuth2AuthenticationException(code));
        assertThat(response.getRedirectedUrl()).isEqualTo(target + "&failed=true");
        assertThat(session.getAttribute(SkillHubOAuth2AuthorizationRequestResolver.SILENT_STATE)).isNull();
        assertThat(response.getCookies()).isEmpty();
    }

    @Test
    void interactivePolicyDecisionsKeepTheirDedicatedPages() throws Exception {
        var denied = new MockHttpServletResponse();
        failureHandler.onAuthenticationFailure(new MockHttpServletRequest(), denied,
                new OAuth2AuthenticationException(new OAuth2Error("access_denied", "Access denied by policy", null)));
        assertThat(denied.getRedirectedUrl()).isEqualTo("/access-denied");
        var pending = new MockHttpServletResponse();
        failureHandler.onAuthenticationFailure(new MockHttpServletRequest(), pending, new AccountPendingException());
        assertThat(pending.getRedirectedUrl()).isEqualTo("/pending-approval");
    }
}
