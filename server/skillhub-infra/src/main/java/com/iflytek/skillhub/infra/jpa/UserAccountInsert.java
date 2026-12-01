package com.iflytek.skillhub.infra.jpa;

import com.iflytek.skillhub.domain.user.UserAccount;

interface UserAccountInsert {
    void insert(UserAccount user);
}
