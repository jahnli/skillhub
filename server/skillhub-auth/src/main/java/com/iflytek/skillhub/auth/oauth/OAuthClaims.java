package com.iflytek.skillhub.auth.oauth;

import java.util.Map;

/**
 * Normalized identity claims extracted from an OAuth provider before local account decisions are
 * made.
 */
public record OAuthClaims(
    String provider,
    String subject,
    String email,
    boolean emailVerified,
    String providerLogin,
    Map<String, Object> extra,
    Map<String, Object> profileAttributes,
    String oidcUsername
) {
    public OAuthClaims(String provider, String subject, String email, boolean emailVerified,
                       String providerLogin, Map<String, Object> extra) {
        this(provider, subject, email, emailVerified, providerLogin, extra, extra);
    }

    public OAuthClaims(String provider, String subject, String email, boolean emailVerified,
                       String providerLogin, Map<String, Object> extra, Map<String, Object> profileAttributes) {
        this(provider, subject, email, emailVerified, providerLogin, extra, profileAttributes,
                extra.get("preferred_username") instanceof String username ? username : null);
    }
}
