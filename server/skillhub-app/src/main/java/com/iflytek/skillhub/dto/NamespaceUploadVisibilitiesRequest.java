package com.iflytek.skillhub.dto;

import com.iflytek.skillhub.domain.skill.SkillVisibility;
import java.util.List;

public record NamespaceUploadVisibilitiesRequest(List<SkillVisibility> uploadVisibilities) {}
