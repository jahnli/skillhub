package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.repository.UserRoleBindingRepository;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import com.iflytek.skillhub.domain.shared.exception.LocalizedDomainException;
import com.iflytek.skillhub.dto.AdminUserProfileResponse;
import com.iflytek.skillhub.dto.MemberResponse.MemberProfileCard;
import com.iflytek.skillhub.dto.SkillOverview;
import com.iflytek.skillhub.repository.SkillOverviewQueryRepository;
import com.iflytek.skillhub.service.directory.FeishuDirectoryClient;
import com.iflytek.skillhub.service.directory.FeishuDirectoryClient.Organization;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.time.Duration;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class SkillOverviewService {
    private final SkillOverviewQueryRepository repository;
    private final FeishuDirectoryClient client;
    private final UserAccountRepository accounts;
    private final UserRoleBindingRepository roleBindings;
    private final String appId;
    private final String appSecret;
    private Organization cachedDirectory;
    private Set<String> cachedIds = Set.of();
    private long expires;

    public SkillOverviewService(SkillOverviewQueryRepository repository, FeishuDirectoryClient client,
            UserAccountRepository accounts, UserRoleBindingRepository roleBindings,
            @Value("${skillhub.overview.feishu-app-id:}") String appId,
            @Value("${skillhub.overview.feishu-app-secret:}") String appSecret) {
        this.repository = repository;
        this.client = client;
        this.accounts = accounts;
        this.roleBindings = roleBindings;
        this.appId = appId;
        this.appSecret = appSecret;
    }

    public SkillOverview read(LocalDate start, LocalDate end, Set<String> viewerRoles) {
        if (start.isBefore(LocalDate.of(2000, 1, 1)) || end.isBefore(start) || end.isAfter(start.plusYears(1))
                || end.isAfter(LocalDate.now(SkillOverviewQueryRepository.ZONE))) {
            throw new DomainBadRequestException("error.overview.range");
        }
        var facts = repository.read(start, end);
        var ids = new HashSet<String>();
        facts.assets().forEach(asset -> ids.add(asset.openId()));
        facts.submitters().forEach(user -> ids.add(user.openId()));
        ids.remove(null);
        var directory = directory(ids);
        var contributorIds = facts.submitters().stream().filter(user -> user.submissions() > 0)
                .map(SkillOverviewQueryRepository.Submitter::id).toList();
        Map<String, UserAccount> accountsById = contributorIds.isEmpty() ? Map.of() : accounts.findByIdIn(contributorIds)
                .stream().collect(Collectors.toMap(UserAccount::getId, Function.identity()));
        var roles = UserProfileRoles.load(roleBindings, contributorIds);
        var people = facts.submitters().stream().map(user -> {
            var member = user.openId() == null ? null : directory.members().get(user.openId());
            var account = accountsById.get(user.id());
            var card = account == null ? null : new MemberProfileCard(account.getDepartment(), account.getJobLevel(),
                    account.getHireDate(), roles.get(user.id()), AdminUserProfileResponse.from(account, viewerRoles));
            return new SkillOverview.Contributor(user.id(), member == null ? user.name() : member.name(),
                    member == null ? "unassigned" : member.department(), user.submissions(), user.pending(),
                    user.lastSubmission(), user.oldestPending(), account == null ? null : account.getAvatarUrl(),
                    account == null ? null : account.getEmail(), card);
        }).toList();
        var skills = facts.assets().stream().map(asset -> {
            var member = asset.openId() == null ? null : directory.members().get(asset.openId());
            return new SkillOverview.InventorySkill(asset.id(), asset.name(), member == null ? "unassigned" : member.department(),
                    asset.lifetimeDownloads(), asset.firstPublished());
        }).toList();
        return new SkillOverview(directory.departments(), people, skills, facts.downloadsAvailableFrom(), facts.dailyDownloads(), facts.historicalDownloads());
    }

    private synchronized Organization directory(Set<String> ids) {
        if (cachedDirectory != null && System.nanoTime() - expires < 0 && cachedIds.containsAll(ids)) return cachedDirectory;
        try {
            cachedDirectory = client.organization(appId, appSecret, ids);
        } catch (FeishuDirectoryClient.Failure e) {
            throw new DirectoryUnavailable();
        }
        cachedIds = Set.copyOf(ids);
        expires = System.nanoTime() + Duration.ofMinutes(10).toNanos();
        return cachedDirectory;
    }

    private static final class DirectoryUnavailable extends LocalizedDomainException {
        DirectoryUnavailable() { super("error.overview.directory"); }
        @Override public int statusCode() { return 503; }
    }
}
