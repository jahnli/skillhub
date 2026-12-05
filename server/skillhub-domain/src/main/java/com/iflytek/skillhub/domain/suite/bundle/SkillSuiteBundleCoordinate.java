package com.iflytek.skillhub.domain.suite.bundle;

import com.iflytek.skillhub.domain.namespace.AssetCoordinates;

/** A normalized AI Asset namespace/slug coordinate. */
public record SkillSuiteBundleCoordinate(String namespace, String slug) {

    public String canonical() {
        return AssetCoordinates.format(namespace, slug);
    }
}
