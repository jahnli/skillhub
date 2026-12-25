package com.iflytek.skillhub.domain.namespace;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class DepartmentNamespacesTest {
    @ParameterizedTest
    @CsvSource(textBlock = """
            MES 研发部,mes-rd
            MES 产品一部,mes-pd-1
            MES 产品二部,mes-pd-2
            MES 产品三部,mes-pd-3
            MES 产品四部,mes-pd-4
            EAP 事业部,eap
            自动化物流软件事业部,auto-logis
            RTD事业部,rtd
            YES 事业部,yes
            RPA 事业部,rpa
            软件工程支持部,td
            AI 应用事业部,ai
            APS 事业部,aps
            xMES 事业部,xmes
            iMES 第一事业部,imes-1
            iMES 第二事业部,imes-2
            ERP 事业部,erp
            创新产品部,ipd
            能源软件第一事业部,energy-1
            能源软件第二事业部,energy-2
            市场部,marketing
            人力资源部,hr
            IT 支持部,it
            项目运营部,project-ops
            采购部,procurement
            财务部,finance
            行政部,administration
            """)
    void allowlistedTeamAndItsSubdepartments(String name, String slug) {
        assertThat(DepartmentNamespaces.resolveAll(List.of("中心", name, "一组"))).containsExactly(slug);
        assertThat(DepartmentNamespaces.matchesTeam(slug, name)).isTrue();
        assertThat(DepartmentNamespaces.matchesTeam(slug, name + "分部")).isFalse();
    }

    @ParameterizedTest
    @CsvSource(textBlock = """
            FDC事业部,yes
            APC事业部,yes
            YMS事业部,yes
            SPC事业部,yes
            良率提升解决方案事业部,yes
            AI应用技术部,ai
            人力行政部,hr
            集团行政部,administration
            BIT事业部,erp
            半导体BIT事业部（ERP第十二事业部）,erp
            ERP第一事业部,erp
            ERP第十一事业部,erp
            ERP第十三事业部,erp
            """)
    void transitionalNames(String name, String slug) {
        assertThat(DepartmentNamespaces.resolveAll(List.of(name, "研发科"))).containsExactly(slug);
    }

    @ParameterizedTest
    @ValueSource(strings = {"海外AI事业部", "新加坡事业部", "半导体销售一部", "营销部", "基金人力行政部",
            "ERP第十四事业部", "资本市场部", "MES售前顾问部", "Xmes事业部", "其他 / 市场部", "AI工程效率部"})
    void noSubstringOrFuzzyMatches(String name) {
        assertThat(DepartmentNamespaces.resolveAll(List.of(name))).isEmpty();
    }

    @ParameterizedTest
    @CsvSource({"AI应用技术部, AI工程效率科", "AI 应用事业部, AI 工程效率部", "AI应用事业部, AI应用技术一科"})
    void aiSubdepartmentsInheritTheParentTeam(String parent, String child) {
        var path = List.of("数智产品中心", parent, child);
        assertThat(DepartmentNamespaces.requiresReview(path)).isFalse();
        assertThat(DepartmentNamespaces.resolveAll(path)).containsExactly("ai");
        assertThat(DepartmentNamespaces.matchesTeam("eed", child)).isFalse();
    }

    @Test
    void matchesAllLevelsAndDeduplicatesAliasesInTheSamePath() {
        assertThat(DepartmentNamespaces.resolveAll(List.of("人力行政部", "行政部")))
                .containsExactlyInAnyOrder("administration", "hr");
        assertThat(DepartmentNamespaces.resolveAll(List.of("YES事业部", "FDC事业部", "研发部")))
                .containsExactly("yes");
        assertThat(DepartmentNamespaces.resolveAll(List.of("AI应用事业部", "一组", "软件工程支持部", "IT支持部")))
                .containsExactlyInAnyOrder("ai", "td", "it");
    }

    @Test
    void requireEvidenceForSplitsAndSkipOtherOrganizations() {
        assertThat(DepartmentNamespaces.resolveAll(List.of("光伏事业部", "交付部", "一组"))).containsExactly("xmes");
        assertThat(DepartmentNamespaces.resolveAll(List.of("光伏事业部", "研发部", "研发一科"))).isEmpty();
        assertThat(DepartmentNamespaces.resolveAll(List.of("光伏事业部", "营销部"))).isEmpty();
        assertThat(DepartmentNamespaces.resolveAll(List.of("繁竞独立顾问", "MES产品三部"))).isEmpty();
        assertThat(DepartmentNamespaces.resolveAll(List.of("繁竞", "ERP第五事业部"))).isEmpty();
    }
}
