package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.repository.UserRoleBindingRepository;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.repository.SkillOverviewQueryRepository;
import com.iflytek.skillhub.service.directory.FeishuDirectoryClient;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class SkillOverviewServiceTest {
    @Test
    void joinsContributorAccountsByIdAndAppliesViewerPermissionsOnEveryRead() {
        var repository = mock(SkillOverviewQueryRepository.class);
        var directory = mock(FeishuDirectoryClient.class);
        var accounts = mock(UserAccountRepository.class);
        var bindings = mock(UserRoleBindingRepository.class);
        var service = new SkillOverviewService(repository, directory, accounts, bindings, "", "");
        var day = LocalDate.of(2025, 1, 1);
        var user = new UserAccount("staff", "Staff", "staff@example.org", "/avatars/staff.png");
        user.updateEmployeeProfile("Company", "Research", "0007", "Developer", "555-0100");
        user.updateCasdoorProfile(Map.of("hireDate", "2020-01-02", "birthday", "1990-01-01", "location", "City", "coverUrl", "/cover.png"));
        when(repository.read(day, day)).thenReturn(new SkillOverviewQueryRepository.Facts(List.of(
                new SkillOverviewQueryRepository.Submitter("staff", "Staff", null, 1, 0, day, null),
                new SkillOverviewQueryRepository.Submitter("pending", "Other", null, 0, 1, null, day)),
                List.of(), null, List.of(), List.of()));
        when(directory.organization("", "", Set.of())).thenReturn(new FeishuDirectoryClient.Organization(List.of(), Map.of()));
        when(accounts.findByIdIn(List.of("staff"))).thenReturn(List.of(user));

        var contributors = service.read(day, day, Set.of("SUPER_ADMIN")).contributors();
        var contributor = contributors.getFirst();
        assertThat(contributor.avatarUrl()).isEqualTo("/avatars/staff.png");
        assertThat(contributor.email()).isEqualTo("staff@example.org");
        assertThat(contributor.card().hireDate()).isEqualTo("2020-01-02");
        assertThat(contributor.card().profile()).extracting("phone", "birthday", "location", "coverUrl")
                .containsExactly("555-0100", "1990-01-01", "City", "/cover.png");
        assertThat(contributors.getLast().card()).isNull();

        var auditorCard = service.read(day, day, Set.of("AUDITOR")).contributors().getFirst().card();
        assertThat(auditorCard.department()).isEqualTo("Research");
        assertThat(auditorCard.hireDate()).isNull();
        assertThat(auditorCard.profile()).extracting("phone", "birthday", "location").containsOnlyNulls();
    }
}
