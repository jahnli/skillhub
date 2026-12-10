package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.domain.social.SkillLike;
import com.iflytek.skillhub.domain.social.SkillLikeRepository;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.dto.SkillLikeUserResponse;
import com.iflytek.skillhub.dto.SkillPublisherProfileResponse;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

/** Page-bounded profiles, after the application service has checked skill visibility. */
@Repository
public class JpaSkillLikeQueryRepository implements SkillLikeQueryRepository {
    private final SkillLikeRepository likes;
    private final UserAccountRepository users;
    private final SkillPublisherProfileQueryRepository directoryProfiles;

    public JpaSkillLikeQueryRepository(SkillLikeRepository likes, UserAccountRepository users,
            SkillPublisherProfileQueryRepository directoryProfiles) {
        this.likes = likes;
        this.users = users;
        this.directoryProfiles = directoryProfiles;
    }

    @Override
    public Page<SkillLikeUserResponse> list(Long skillId, Pageable pageable, String viewerId) {
        Page<SkillLike> page = likes.findBySkillIdOrderByCreatedAtDescIdDesc(skillId, pageable);
        Map<String, UserAccount> profiles = users.findByIdIn(page.stream().map(SkillLike::getUserId).toList())
                .stream().collect(Collectors.toMap(UserAccount::getId, Function.identity()));
        // Reuse the directory allowlist and batched login/role lookup used by publisher cards.
        var directory = viewerId == null || viewerId.isBlank() ? Map.<String, SkillPublisherProfileResponse>of()
                : directoryProfiles.findByOwners(profiles.values(), viewerId);
        return page.map(like -> {
            UserAccount user = profiles.get(like.getUserId());
            return new SkillLikeUserResponse(like.getId(), user != null ? user.getDisplayName() : null,
                    user != null ? user.getAvatarUrl() : null, like.getCreatedAt(), directory.get(like.getUserId()));
        });
    }
}
