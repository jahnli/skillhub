package com.iflytek.skillhub.auth.oauth;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.MessageSource;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthorizationException;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationFailureHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriUtils;

/** Completes silent checks and returns interactive failures to the login page. */
@Component
public class OAuth2LoginFailureHandler extends SimpleUrlAuthenticationFailureHandler {
    private static final Logger log = LoggerFactory.getLogger(OAuth2LoginFailureHandler.class);
    private static final Pattern SILENT_CALLBACK = Pattern.compile(
            "/auth/casdoor/silent-callback\\?attempt=[A-Za-z0-9_-]{1,128}");
    private static final Pattern PRIVATE_DETAIL = Pattern.compile(
            "(?i)[\\p{Cc}\\p{Cf}<>]|://|www\\.|[A-Za-z0-9_-]{32,}|bearer\\s|cookie|secret|exception|stacktrace"
                    + "|(?:token|password|passwd|authorization|code|state|session|key)\\s*[:=]"
                    + "|\\b(?:sql\\w*|jdbc|select .+ from|insert into|update .+ set|delete from|constraint)\\b");

    private final OAuthLoginFlowService oauthLoginFlowService;
    private final MessageSource messages;

    public OAuth2LoginFailureHandler(OAuthLoginFlowService oauthLoginFlowService, MessageSource messages) {
        this.oauthLoginFlowService = oauthLoginFlowService;
        this.messages = messages;
    }

    @Override
    public void onAuthenticationFailure(HttpServletRequest request, HttpServletResponse response,
                                        AuthenticationException exception) throws IOException {
        var session = request.getSession(false);
        String returnTo = oauthLoginFlowService.consumeReturnTo(session);
        Object saved = session == null ? null : session.getAttribute(SkillHubOAuth2AuthorizationRequestResolver.SILENT_STATE);
        var check = saved instanceof SkillHubOAuth2AuthorizationRequestResolver.SilentCheck pending ? pending : null;
        // Older in-flight requests stored only the state. They can return, but cannot revoke a session.
        Object state = check == null ? saved : check.state();
        if (state instanceof String && state.equals(request.getParameter("state"))) {
            session.removeAttribute(SkillHubOAuth2AuthorizationRequestResolver.SILENT_STATE);
            if (exception instanceof OAuth2AuthenticationException oauth
                    && "login_required".equals(oauth.getError().getErrorCode())
                    && "login_required".equals(request.getParameter("error"))
                    && check != null && check.matchesCurrentLogin(session)) {
                session.invalidate();
                SecurityContextHolder.clearContext();
            }
            String target = returnTo == null ? OAuthLoginRedirectSupport.DEFAULT_TARGET_URL : returnTo;
            // Only the dedicated iframe callback understands this flag. No further /me check is needed.
            if (SILENT_CALLBACK.matcher(target).matches()) {
                target += "&failed=true";
            }
            getRedirectStrategy().sendRedirect(request, response, target);
            return;
        }

        String description = publicDescription(request, exception);
        // An upstream access_denied with a public explanation differs from a platform policy denial.
        String target = description == null ? oauthLoginFlowService.resolveAccountFailureRedirect(exception) : null;
        if (target == null) {
            String failureId = "unknown";
            if (description != null) {
                // A short-lived, path-scoped flash message keeps provider text out of URLs and logs.
                failureId = UUID.randomUUID().toString();
                Cookie cookie = new Cookie("AI_ASSET_LOGIN_ERROR",
                        failureId + "." + UriUtils.encode(description, StandardCharsets.UTF_8));
                cookie.setPath(request.getContextPath() + "/login");
                cookie.setMaxAge(60);
                cookie.setSecure(request.isSecure());
                cookie.setAttribute("SameSite", "Lax");
                response.addCookie(cookie);
            }
            target = "/login?oauthFailure=" + failureId;
            if (returnTo != null) {
                target += "&returnTo=" + URLEncoder.encode(returnTo, StandardCharsets.UTF_8);
            }
        }
        log.warn("OAuth login failed: exceptionType={}, returnToPresent={}",
                exception.getClass().getSimpleName(), returnTo != null);
        getRedirectStrategy().sendRedirect(request, response, target);
    }

    private String publicDescription(HttpServletRequest request, AuthenticationException exception) {
        if (exception instanceof LocalizedOAuthLoginException local) {
            return messages.getMessage(local.messageKey(), null, null, request.getLocale());
        }
        if (!(exception instanceof OAuth2AuthenticationException oauth)) {
            return null;
        }
        // Only consider parsed OAuth protocol descriptions. Never echo request parameters or exception messages.
        var error = oauth.getError();
        String text = error.getDescription();
        if (text == null || text.isBlank() || text.length() > 240 || PRIVATE_DETAIL.matcher(text).find()) {
            return null;
        }
        boolean authorizationError = error.getErrorCode().equals(request.getParameter("error"))
                && text.equals(request.getParameter("error_description"));
        boolean tokenError = oauth.getCause() instanceof OAuth2AuthorizationException cause
                && cause.getError() == error && cause.getCause() == null;
        return authorizationError || tokenError ? text : null;
    }
}
