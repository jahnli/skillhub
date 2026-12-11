package com.iflytek.skillhub.dto;

import java.time.LocalDate;
import java.util.List;

public record SkillOverview(List<Department> departments, List<Contributor> contributors,
                           List<InventorySkill> skills) {
    public record Department(String id, String parentId, String name) {}
    public record Contributor(String id, String name, String department, long submissions, long pending,
                              LocalDate lastSubmission, LocalDate oldestPending) {}
    public record InventorySkill(String id, String name, String department, long lifetimeDownloads, LocalDate firstPublished) {}
}
