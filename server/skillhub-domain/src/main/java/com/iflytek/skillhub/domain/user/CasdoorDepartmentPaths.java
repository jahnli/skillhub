package com.iflytek.skillhub.domain.user;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;

/** Keep node boundaries intact even when the name itself contains a slash. */
public final class CasdoorDepartmentPaths {
    private CasdoorDepartmentPaths() {}

    public static List<List<String>> read(JsonNode value) {
        if (value == null || value.isNull()) return List.of();
        Iterable<JsonNode> departments = value.isArray() ? value : List.of(value);
        var paths = new LinkedHashSet<List<String>>();
        for (JsonNode department : departments) {
            var segments = new ArrayList<String>();
            JsonNode parents = department.path("department_path_infos");
            if (parents.isArray()) {
                for (JsonNode parent : parents) {
                    String name = departmentName(parent);
                    if (!name.isEmpty()) segments.add(name);
                }
            }
            String leaf = departmentName(department);
            if (!leaf.isEmpty() && (segments.isEmpty() || !leaf.equals(segments.getLast()))) segments.add(leaf);
            paths.add(List.copyOf(segments));
        }
        return List.copyOf(paths);
    }

    private static String departmentName(JsonNode node) {
        String name = node.path("department_name").asText("").strip();
        return name.isEmpty() ? node.path("name").asText("").strip() : name;
    }
}
