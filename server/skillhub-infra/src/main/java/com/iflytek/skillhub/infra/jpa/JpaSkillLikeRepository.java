package com.iflytek.skillhub.infra.jpa;

import com.iflytek.skillhub.domain.social.SkillLike;
import com.iflytek.skillhub.domain.social.SkillLikeRepository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** PostgreSQL conflict handling makes repeated and concurrent likes idempotent. */
public interface JpaSkillLikeRepository extends JpaRepository<SkillLike, Long>, SkillLikeRepository {
    @Override
    @Modifying
    @Query(value = "INSERT INTO skill_like (skill_id, user_id) VALUES (:skillId, :userId) "
            + "ON CONFLICT (skill_id, user_id) DO NOTHING", nativeQuery = true)
    int insertIfAbsent(@Param("skillId") Long skillId, @Param("userId") String userId);

    @Override
    @Modifying
    @Query(value = "DELETE FROM skill_like WHERE skill_id = :skillId AND user_id = :userId", nativeQuery = true)
    int deleteForUser(@Param("skillId") Long skillId, @Param("userId") String userId);
}
