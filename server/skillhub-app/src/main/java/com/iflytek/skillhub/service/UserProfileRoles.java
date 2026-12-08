package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.entity.UserRoleBinding;
import com.iflytek.skillhub.auth.rbac.PlatformRoleDefaults;
import com.iflytek.skillhub.auth.repository.UserRoleBindingRepository;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

final class UserProfileRoles {
    private UserProfileRoles() {}

    static Map<String, List<String>> load(UserRoleBindingRepository repository, List<String> userIds) {
        if (userIds.isEmpty()) {
            return Map.of();
        }
        Map<String, List<String>> explicitRolesByUserId = repository.findByUserIdIn(userIds).stream()
                .collect(Collectors.groupingBy(
                        UserRoleBinding::getUserId,
                        Collectors.mapping(binding -> binding.getRole().getCode(), Collectors.toList())));
        return userIds.stream().collect(Collectors.toMap(
                userId -> userId,
                userId -> PlatformRoleDefaults.withDefaultUserRole(explicitRolesByUserId.getOrDefault(userId, List.of())).stream()
                        .sorted()
                        .toList()
        ));
    }
}
