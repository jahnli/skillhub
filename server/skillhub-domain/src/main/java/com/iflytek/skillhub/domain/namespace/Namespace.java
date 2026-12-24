package com.iflytek.skillhub.domain.namespace;

import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import com.iflytek.skillhub.domain.skill.SkillVisibility;
import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Objects;

@Entity
@DynamicUpdate
@Table(name = "namespace")
public class Namespace {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String slug;

    @Column(name = "display_name", nullable = false, length = 128)
    private String displayName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private NamespaceStatus status = NamespaceStatus.ACTIVE;

    @Column(length = 512)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private NamespaceType type = NamespaceType.TEAM;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "upload_visibilities", columnDefinition = "jsonb")
    private List<SkillVisibility> uploadVisibilities;

    @Column(name = "avatar_url", length = 512)
    private String avatarUrl;

    @Column(name = "created_by")
    private String createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Namespace() {}

    public Namespace(String slug, String displayName, String createdBy) {
        this.slug = slug;
        this.displayName = displayName;
        this.createdBy = createdBy;
    }

    @PrePersist
    void prePersist() {
        this.createdAt = Instant.now(Clock.systemUTC());
        this.updatedAt = this.createdAt;
    }

    @PreUpdate
    void preUpdate() {
        this.updatedAt = Instant.now(Clock.systemUTC());
    }

    public Long getId() { return id; }
    public String getSlug() { return slug; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public NamespaceStatus getStatus() { return status; }
    public void setStatus(NamespaceStatus status) { this.status = status; }
    public NamespaceType getType() { return type; }
    public void setType(NamespaceType type) { this.type = type; }
    public List<SkillVisibility> getUploadVisibilities() {
        return uploadVisibilities == null ? List.of(SkillVisibility.values()) : List.copyOf(uploadVisibilities);
    }

    public boolean allowsUploadVisibility(SkillVisibility visibility) {
        return visibility != null && getUploadVisibilities().contains(visibility);
    }

    public void setUploadVisibilities(List<SkillVisibility> choices) {
        if (choices == null || choices.isEmpty() || choices.stream().anyMatch(Objects::isNull)) {
            throw new DomainBadRequestException("error.namespace.uploadVisibilities.required");
        }
        uploadVisibilities = choices.stream().distinct().sorted().toList();
    }

    public String getAvatarUrl() { return avatarUrl; }
    public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }
    public String getCreatedBy() { return createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
