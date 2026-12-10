package com.iflytek.skillhub.domain.social;

import jakarta.persistence.*;
import java.time.Instant;

/** One account's endorsement of a skill, independent of its bookmarks. */
@Entity
@Table(name = "skill_like", uniqueConstraints = @UniqueConstraint(columnNames = {"skill_id", "user_id"}))
public class SkillLike {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "skill_id", nullable = false)
    private Long skillId;
    @Column(name = "user_id", nullable = false, length = 128)
    private String userId;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected SkillLike() {}

    public Long getId() { return id; }
    public Long getSkillId() { return skillId; }
    public String getUserId() { return userId; }
    public Instant getCreatedAt() { return createdAt; }
}
