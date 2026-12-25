package com.iflytek.skillhub.domain.skill.handover;

/**
 * Why a handover was started (REQ-HO-01).
 */
public enum SkillHandoverKind {
    /** Direct ownership transfer, available for capability and recipient discovery only. */
    TRANSFER,
    /** The maintainer of a namespace-owned Skill hands off maintenance to another member. */
    VOLUNTARY,
    /** A namespace OWNER recovers a user-owned Skill whose owner left or is disabled. */
    RECOVERY,
    /** A namespace OWNER or ADMIN assigns a namespace-owned Skill. */
    GOVERNANCE;

    public boolean isAdministrative() {
        return this == RECOVERY || this == GOVERNANCE;
    }
}
