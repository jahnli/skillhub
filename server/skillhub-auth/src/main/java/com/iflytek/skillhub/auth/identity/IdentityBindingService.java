package com.iflytek.skillhub.auth.identity;

import com.iflytek.skillhub.auth.entity.IdentityBinding;
import com.iflytek.skillhub.auth.oauth.AccountDisabledException;
import com.iflytek.skillhub.auth.oauth.AccountMergedException;
import com.iflytek.skillhub.auth.oauth.AccountPendingException;
import com.iflytek.skillhub.auth.oauth.CasdoorProfileClaims;
import com.iflytek.skillhub.auth.oauth.CasdoorRegistration;
import com.iflytek.skillhub.auth.oauth.LocalizedOAuthLoginException;
import com.iflytek.skillhub.auth.oauth.OAuthClaims;
import com.iflytek.skillhub.auth.oauth.SystemAccountLoginException;
import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.auth.rbac.PlatformRoleDefaults;
import com.iflytek.skillhub.auth.repository.IdentityBindingRepository;
import com.iflytek.skillhub.auth.repository.UserRoleBindingRepository;
import com.iflytek.skillhub.auth.settings.InitialExternalRoleGrantService;
import com.iflytek.skillhub.domain.event.NamespaceEnrollmentIdentityEvent;
import com.iflytek.skillhub.domain.event.UserActivatedEvent;
import com.iflytek.skillhub.domain.namespace.GlobalNamespaceMembershipService;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import com.iflytek.skillhub.domain.user.UserStatus;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Resolves external OAuth identities to platform users, creating or updating
 * bindings and user records as needed.
 */
@Service
public class IdentityBindingService {
    private static final Pattern CASDOOR_USERNAME = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._@+-]{0,127}");
    private static final Pattern LEGACY_USER_ID = Pattern.compile(
            "usr_[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}");
    private static final Set<String> RESERVED_IDS = Set.of(
            "local-admin", "local-user", "docker-admin", "builtin-skill-publisher", "github-sync-publisher");

    private final IdentityBindingRepository bindingRepo;
    private final UserAccountRepository userRepo;
    private final UserRoleBindingRepository roleBindingRepo;
    private final GlobalNamespaceMembershipService globalNamespaceMembershipService;
    private final ApplicationEventPublisher eventPublisher;
    private final TransactionOperations transactions;
    private final CasdoorRegistration casdoorRegistration;
    private final InitialExternalRoleGrantService initialRoleGrants;

    @Autowired
    public IdentityBindingService(IdentityBindingRepository bindingRepo,
                                  UserAccountRepository userRepo,
                                  UserRoleBindingRepository roleBindingRepo,
                                  GlobalNamespaceMembershipService globalNamespaceMembershipService,
                                  ApplicationEventPublisher eventPublisher,
                                  PlatformTransactionManager transactionManager,
                                  InitialExternalRoleGrantService initialRoleGrants,
                                  CasdoorRegistration casdoorRegistration) {
        this(bindingRepo, userRepo, roleBindingRepo, globalNamespaceMembershipService, eventPublisher,
                initialRoleGrants,
                requiresNewTransactions(transactionManager), casdoorRegistration);
    }

    IdentityBindingService(IdentityBindingRepository bindingRepo,
                           UserAccountRepository userRepo,
                           UserRoleBindingRepository roleBindingRepo,
                           GlobalNamespaceMembershipService globalNamespaceMembershipService,
                           ApplicationEventPublisher eventPublisher,
                           InitialExternalRoleGrantService initialRoleGrants,
                           TransactionOperations transactions,
                           CasdoorRegistration casdoorRegistration) {
        this.bindingRepo = bindingRepo;
        this.userRepo = userRepo;
        this.roleBindingRepo = roleBindingRepo;
        this.globalNamespaceMembershipService = globalNamespaceMembershipService;
        this.eventPublisher = eventPublisher;
        this.transactions = transactions;
        this.casdoorRegistration = casdoorRegistration;
        this.initialRoleGrants = initialRoleGrants;
    }

    public PlatformPrincipal bindOrCreate(OAuthClaims claims, UserStatus initialStatus) {
        try {
            return transactions.execute(status -> bindOrCreateInTransaction(claims, initialStatus));
        } catch (DataIntegrityViolationException conflict) {
            PlatformPrincipal winner = transactions.execute(status -> resolveConcurrentWinner(claims));
            if (winner != null) {
                return winner;
            }
            throw accountCreationFailure(claims, conflict);
        }
    }

    private PlatformPrincipal bindOrCreateInTransaction(OAuthClaims claims, UserStatus initialStatus) {
        IdentityBinding binding = bindingRepo
            .findByProviderCodeAndSubject(claims.provider(), claims.subject())
            .orElse(null);

        UserAccount user;
        if (binding != null) {
            user = userRepo.findLockedFreshById(binding.getUserId())
                .orElseThrow(() -> new IllegalStateException("User not found for binding"));
            ensureExternalLoginAllowed(user);
            updateReturningProfile(user, claims);
            user = userRepo.save(user);
        } else {
            user = createUser(claims, initialStatus);

            binding = newBinding(user, claims);
            // Force the unique identity coordinate to be checked before membership or events run.
            bindingRepo.saveAndFlush(binding);
            if (initialStatus == UserStatus.ACTIVE) {
                initialRoleGrants.grantForNewUser(claims, user.getId());
                globalNamespaceMembershipService.ensureMember(user.getId());
                eventPublisher.publishEvent(new NamespaceEnrollmentIdentityEvent.PublicRegistration(
                        user.getId(), claims.provider(), binding.getId(), true));
                eventPublisher.publishEvent(
                        new UserActivatedEvent(user.getId(), claims.providerLogin(), claims.email()));
            } else if (initialStatus == UserStatus.PENDING) {
                eventPublisher.publishEvent(new NamespaceEnrollmentIdentityEvent.PublicRegistration(
                        user.getId(), claims.provider(), binding.getId(), false));
            }
        }

        ensureExternalLoginAllowed(user);

        Set<String> roles = roleBindingRepo.findByUserId(user.getId()).stream()
            .map(rb -> rb.getRole().getCode())
            .collect(Collectors.toSet());
        roles = PlatformRoleDefaults.withDefaultUserRole(roles);

        return new PlatformPrincipal(
            user.getId(), user.getDisplayName(), user.getEmail(),
            user.getAvatarUrl(), claims.provider(), roles
        );
    }

    public void createPendingUserIfAbsent(OAuthClaims claims) {
        try {
            transactions.executeWithoutResult(status -> createPendingUserInTransaction(claims));
        } catch (DataIntegrityViolationException conflict) {
            transactions.executeWithoutResult(status -> handleConcurrentPendingWinner(claims));
            throw accountCreationFailure(claims, conflict);
        }
    }

    private void createPendingUserInTransaction(OAuthClaims claims) {
        IdentityBinding existingBinding = bindingRepo
            .findByProviderCodeAndSubject(claims.provider(), claims.subject())
            .orElse(null);
        if (existingBinding != null) {
            UserAccount existingUser = userRepo.findById(existingBinding.getUserId())
                .orElseThrow(() -> new IllegalStateException("User not found for binding"));
            ensureExternalLoginAllowed(existingUser);
            throw new AccountPendingException();
        }

        UserAccount user = createUser(claims, UserStatus.PENDING);

        IdentityBinding binding = newBinding(user, claims);
        bindingRepo.saveAndFlush(binding);
        eventPublisher.publishEvent(new NamespaceEnrollmentIdentityEvent.PublicRegistration(
                user.getId(), claims.provider(), binding.getId(), false));
    }

    private IdentityBinding newBinding(UserAccount user, OAuthClaims claims) {
        String login = casdoorRegistration.matches(claims.provider()) ? user.getId() : claims.providerLogin();
        return new IdentityBinding(user.getId(), claims.provider(), claims.subject(), login);
    }

    private UserAccount createUser(OAuthClaims claims, UserStatus status) {
        boolean casdoor = casdoorRegistration.matches(claims.provider());
        String id = casdoor ? casdoorUsername(claims) : "usr_" + UUID.randomUUID();
        UserAccount user = new UserAccount(id, claims.providerLogin(), profileEmail(claims),
                (String) claims.extra().get("avatar_url"));
        user.setStatus(status);
        if (casdoor) {
            if (status == UserStatus.ACTIVE) {
                updateCasdoorProfile(user, claims);
            } else if (status == UserStatus.PENDING) {
                CasdoorProfileClaims.applyPendingDepartment(user, claims.profileAttributes());
            }
            userRepo.insert(user);
            return user;
        }
        return userRepo.save(user);
    }

    private static String casdoorUsername(OAuthClaims claims) {
        String username = claims.oidcUsername();
        if (username == null || !CASDOOR_USERNAME.matcher(username).matches()) {
            throw new LocalizedOAuthLoginException("invalid_casdoor_username",
                    "error.auth.casdoor.invalidUsername", null);
        }
        String lower = username.toLowerCase(Locale.ROOT);
        if (RESERVED_IDS.contains(lower) || LEGACY_USER_ID.matcher(lower).matches()) {
            throw new LocalizedOAuthLoginException("casdoor_username_unavailable",
                    "error.auth.casdoor.reservedUsername", null);
        }
        return username;
    }

    private RuntimeException accountCreationFailure(OAuthClaims claims, DataIntegrityViolationException conflict) {
        if (casdoorRegistration.matches(claims.provider()) && userRepo.findById(casdoorUsername(claims)).isPresent()) {
            return new LocalizedOAuthLoginException("casdoor_username_unavailable",
                    "error.auth.casdoor.usernameTaken", conflict);
        }
        return conflict;
    }

    private PlatformPrincipal resolveConcurrentWinner(OAuthClaims claims) {
        IdentityBinding binding = bindingRepo
                .findByProviderCodeAndSubject(claims.provider(), claims.subject())
                .orElse(null);
        if (binding == null) {
            return null;
        }
        boolean casdoor = casdoorRegistration.matches(claims.provider());
        UserAccount user = (casdoor ? userRepo.findLockedFreshById(binding.getUserId()) : userRepo.findById(binding.getUserId()))
                .orElseThrow(() -> new IllegalStateException("User not found for binding"));
        ensureExternalLoginAllowed(user);
        if (casdoor) {
            updateReturningProfile(user, claims);
            userRepo.save(user);
        }
        Set<String> roles = roleBindingRepo.findByUserId(user.getId()).stream()
                .map(rb -> rb.getRole().getCode())
                .collect(Collectors.toSet());
        roles = PlatformRoleDefaults.withDefaultUserRole(roles);
        return new PlatformPrincipal(
                user.getId(), user.getDisplayName(), user.getEmail(),
                user.getAvatarUrl(), claims.provider(), roles
        );
    }

    private void handleConcurrentPendingWinner(OAuthClaims claims) {
        IdentityBinding binding = bindingRepo
                .findByProviderCodeAndSubject(claims.provider(), claims.subject())
                .orElse(null);
        if (binding == null) {
            return;
        }
        UserAccount user = userRepo.findById(binding.getUserId())
                .orElseThrow(() -> new IllegalStateException("User not found for binding"));
        ensureExternalLoginAllowed(user);
        throw new AccountPendingException();
    }

    private static TransactionOperations requiresNewTransactions(PlatformTransactionManager transactionManager) {
        TransactionTemplate template = new TransactionTemplate(transactionManager);
        template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        return template;
    }

    private void updateReturningProfile(UserAccount user, OAuthClaims claims) {
        String email = profileEmail(claims);
        if (email != null) user.setEmail(email);
        if (casdoorRegistration.matches(claims.provider())) {
            updateCasdoorProfile(user, claims);
        } else {
            user.setDisplayName(claims.providerLogin());
            if (claims.extra().get("avatar_url") != null) {
                user.setAvatarUrl((String) claims.extra().get("avatar_url"));
            }
        }
    }

    private void updateCasdoorProfile(UserAccount user, OAuthClaims claims) {
        if (!casdoorRegistration.matches(claims.provider())) return;
        CasdoorProfileClaims.applyTo(user, claims.profileAttributes());
    }

    private String profileEmail(OAuthClaims claims) {
        if (casdoorRegistration.matches(claims.provider())
                && claims.profileAttributes().get("email") instanceof String address) {
            String email = UserAccount.normalizeEmail(address.strip());
            if (email != null && email.codePointCount(0, email.length()) <= 256) return email;
        }
        return claims.emailVerified() ? claims.email() : null;
    }

    private void ensureExternalLoginAllowed(UserAccount user) {
        if (user.isSystemAccount()) {
            throw new SystemAccountLoginException();
        }
        if (user.getStatus() == UserStatus.PENDING) {
            throw new AccountPendingException();
        }
        if (user.getStatus() == UserStatus.DISABLED) {
            throw new AccountDisabledException();
        }
        if (user.getStatus() == UserStatus.MERGED) {
            throw new AccountMergedException();
        }
    }
}
