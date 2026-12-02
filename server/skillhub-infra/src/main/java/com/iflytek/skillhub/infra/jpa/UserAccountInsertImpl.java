package com.iflytek.skillhub.infra.jpa;

import com.iflytek.skillhub.domain.user.UserAccount;
import jakarta.persistence.EntityManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Uses persist for externally assigned IDs, where merge could update an existing row. */
public class UserAccountInsertImpl implements UserAccountInsert {
    private final EntityManager entityManager;

    public UserAccountInsertImpl(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void insert(UserAccount user) {
        entityManager.persist(user);
        entityManager.flush();
    }
}
