package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class UserAccountInsertTest {
    @Autowired private UserAccountRepository users;
    @Autowired private PlatformTransactionManager transactionManager;

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void insertRejectsDuplicateIdWithoutUpdatingExistingUser() {
        var transaction = new TransactionTemplate(transactionManager);
        transaction.executeWithoutResult(status -> users.insert(new UserAccount("alice", "Original", null, null)));

        assertThatThrownBy(() -> transaction.executeWithoutResult(status ->
                users.insert(new UserAccount("alice", "Another External Account", null, null))))
                .isInstanceOf(DataIntegrityViolationException.class);

        assertThat(users.findById("alice")).get().extracting(UserAccount::getDisplayName).isEqualTo("Original");
    }
}
