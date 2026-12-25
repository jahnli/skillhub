package com.iflytek.skillhub.auth.oauth;

import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;

/** A platform login failure with an explicitly public, localized explanation. */
public final class LocalizedOAuthLoginException extends OAuth2AuthenticationException {
    private final String messageKey;

    public LocalizedOAuthLoginException(String code, String messageKey, Throwable cause) {
        super(new OAuth2Error(code), code, cause);
        this.messageKey = messageKey;
    }

    public String messageKey() {
        return messageKey;
    }
}
