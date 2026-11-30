package com.iflytek.skillhub.domain.namespace;

/** Public name of the built-in GLOBAL namespace; identity and policies remain ID/type based. */
public final class BuiltinNamespaces {
    public static final String GLOBAL = "semi";

    private BuiltinNamespaces() {}

    public static boolean isGlobal(String slug) {
        return GLOBAL.equals(slug);
    }
}
