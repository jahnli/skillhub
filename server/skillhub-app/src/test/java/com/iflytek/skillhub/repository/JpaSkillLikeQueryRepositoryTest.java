package com.iflytek.skillhub.repository;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.iflytek.skillhub.domain.social.SkillLike;
import com.iflytek.skillhub.domain.social.SkillLikeRepository;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.dto.SkillPublisherProfileResponse;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

class JpaSkillLikeQueryRepositoryTest {
    @Test void batchesProfilesAndPreservesOrderAndTimestampWithoutExposingAccountIdentifiers() {
        var likes = mock(SkillLikeRepository.class);
        var users = mock(UserAccountRepository.class);
        var directory = mock(SkillPublisherProfileQueryRepository.class);
        var like = mock(SkillLike.class);
        when(like.getId()).thenReturn(15L);
        when(like.getUserId()).thenReturn("private-id");
        when(like.getCreatedAt()).thenReturn(Instant.EPOCH);
        var page = PageRequest.of(0, 20);
        when(likes.findBySkillIdOrderByCreatedAtDescIdDesc(10L, page)).thenReturn(new PageImpl<>(List.of(like), page, 1));
        when(users.findByIdIn(List.of("private-id"))).thenReturn(List.of(new UserAccount("private-id", "Alice", "private@example.test", "/avatar")));
        var response = new JpaSkillLikeQueryRepository(likes, users, directory).list(10L, page, null);
        assertThat(response.getTotalElements()).isEqualTo(1);
        assertThat(response.getContent()).singleElement().satisfies(person -> {
            assertThat(person.displayName()).isEqualTo("Alice");
            assertThat(person.avatarUrl()).isEqualTo("/avatar");
            assertThat(person.likedAt()).isEqualTo(Instant.EPOCH);
            assertThat(person.toString()).doesNotContain("private-id", "private@example.test");
            assertThat(person.profile()).isNull();
        });
        verify(users).findByIdIn(List.of("private-id"));
        verifyNoMoreInteractions(users);
        verifyNoInteractions(directory);
    }

    @Test void authenticatedPageReusesBatchDirectoryProjectionWithoutMixingPeople() {
        var likes = mock(SkillLikeRepository.class);
        var users = mock(UserAccountRepository.class);
        var directory = mock(SkillPublisherProfileQueryRepository.class);
        var alice = new UserAccount("alice-id", "Alice", "alice@example.test", "/alice.png");
        alice.updateEmployeeProfile("Example", "Engineering", "E100", "Engineer", "555-0100");
        var bob = new UserAccount("bob-id", "Bob", "bob@example.test", "/bob.png");
        var first = mock(SkillLike.class);
        when(first.getUserId()).thenReturn("bob-id");
        var second = mock(SkillLike.class);
        when(second.getUserId()).thenReturn("alice-id");
        var missing = mock(SkillLike.class);
        when(missing.getUserId()).thenReturn("missing-id");
        var page = PageRequest.of(0, 20);
        when(likes.findBySkillIdOrderByCreatedAtDescIdDesc(10L, page))
                .thenReturn(new PageImpl<>(List.of(first, second, missing), page, 3));
        when(users.findByIdIn(List.of("bob-id", "alice-id", "missing-id"))).thenReturn(List.of(alice, bob));
        var aliceProfile = SkillPublisherProfileResponse.fromAccount(alice, "alice", Set.of("USER"), false);
        var bobProfile = SkillPublisherProfileResponse.fromAccount(bob, "bob", Set.of("USER"), false);
        when(directory.findByOwners(anyCollection(), eq("viewer")))
                .thenReturn(Map.of("alice-id", aliceProfile, "bob-id", bobProfile));
        var result = new JpaSkillLikeQueryRepository(likes, users, directory).list(10L, page, "viewer");
        assertThat(result.getContent()).extracting(person -> person.profile()).containsExactly(bobProfile, aliceProfile, null);
        assertThat(result.getContent().get(1).profile().department()).isEqualTo("Engineering");
        verify(directory).findByOwners(argThat(accounts -> accounts.size() == 2 && accounts.containsAll(List.of(alice, bob))), eq("viewer"));
        verifyNoMoreInteractions(directory);
    }
}
