package com.iflytek.skillhub.domain.namespace;

/** Public group-qualified coordinates; persistent namespace and slug identities remain separate. */
public final class AssetCoordinates {

    private AssetCoordinates() {
    }

    public static String format(String namespace, String slug) {
        return BuiltinNamespaces.isGlobal(namespace)
                ? "@semi/" + slug
                : "@semi/" + namespace + "/" + slug;
    }
}
