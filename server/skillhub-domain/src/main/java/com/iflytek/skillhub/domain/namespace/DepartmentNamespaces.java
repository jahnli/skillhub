package com.iflytek.skillhub.domain.namespace;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** The January 2027 organization. Only complete department nodes may select a team. */
public final class DepartmentNamespaces {
    private static final Map<String, String> TEAMS = Map.ofEntries(
            Map.entry("MES研发部", "mes-rd"),
            Map.entry("MES产品一部", "mes-pd-1"),
            Map.entry("MES产品二部", "mes-pd-2"),
            Map.entry("MES产品三部", "mes-pd-3"),
            Map.entry("MES产品四部", "mes-pd-4"),
            Map.entry("EAP事业部", "eap"),
            Map.entry("自动化物流软件事业部", "auto-logis"),
            Map.entry("RTD事业部", "rtd"),
            Map.entry("YES事业部", "yes"),
            Map.entry("RPA事业部", "rpa"),
            Map.entry("软件工程支持部", "td"),
            Map.entry("AI应用事业部", "ai"),
            Map.entry("APS事业部", "aps"),
            Map.entry("xMES事业部", "xmes"),
            Map.entry("iMES第一事业部", "imes-1"),
            Map.entry("iMES第二事业部", "imes-2"),
            Map.entry("ERP事业部", "erp"),
            Map.entry("创新产品部", "ipd"),
            Map.entry("能源软件第一事业部", "energy-1"),
            Map.entry("能源软件第二事业部", "energy-2"),
            Map.entry("市场部", "marketing"),
            Map.entry("人力资源部", "hr"),
            Map.entry("IT支持部", "it"),
            Map.entry("项目运营部", "project-ops"),
            Map.entry("采购部", "procurement"),
            Map.entry("财务部", "finance"),
            Map.entry("行政部", "administration")
    );
    private static final Pattern WHITESPACE = Pattern.compile("(?U)\\s+");
    private static final Pattern ERP = Pattern.compile("ERP第(?:[一二三四五六七八九十]|十一|十二|十三)事业部");

    private DepartmentNamespaces() {}

    public static String normalize(String name) {
        return WHITESPACE.matcher(name).replaceAll("");
    }

    public static boolean matchesTeam(String slug, String displayName) {
        return slug.equals(TEAMS.get(normalize(displayName)));
    }

    public static boolean requiresReview(List<String> path) {
        if (path.isEmpty()) return false;
        return switch (normalize(path.getFirst())) {
            case "繁竞", "繁竞独立顾问" -> true;
            default -> false;
        };
    }

    public static List<String> resolveAll(List<String> path) {
        if (requiresReview(path)) return List.of();
        var slugs = new LinkedHashSet<String>();
        for (int i = path.size() - 1; i >= 0; i--) {
            String name = normalize(path.get(i));
            String slug = switch (name) {
                case "SPC事业部", "FDC事业部", "APC事业部", "YMS事业部", "良率提升解决方案事业部" -> "yes";
                case "AI应用技术部" -> "ai";
                case "BIT事业部", "半导体BIT事业部（ERP第十二事业部）", "半导体BIT事业部(ERP第十二事业部)" -> "erp";
                case "人力行政部" -> "hr";
                case "集团行政部" -> "administration";
                case "交付部" -> i > 0 && normalize(path.get(i - 1)).equals("光伏事业部") ? "xmes" : null;
                default -> ERP.matcher(name).matches() ? "erp" : TEAMS.get(name);
            };
            if (slug != null) slugs.add(slug);
        }
        return List.copyOf(slugs);
    }
}
