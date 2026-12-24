package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.oauth.CasdoorRegistration;
import com.iflytek.skillhub.domain.event.NamespaceEnrollmentIdentityEvent;
import jakarta.persistence.EntityManager;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Only first activation, never profile refresh or re-enabling a disabled account. */
@Component
public class DepartmentRegistrationListener {
    private final EntityManager entities;
    private final CasdoorRegistration casdoor;
    private final DepartmentMembershipService memberships;

    public DepartmentRegistrationListener(EntityManager entities, CasdoorRegistration casdoor,
                                          DepartmentMembershipService memberships) {
        this.entities = entities;
        this.casdoor = casdoor;
        this.memberships = memberships;
    }

    @EventListener
    @Transactional(propagation = Propagation.MANDATORY)
    public void onRegistration(NamespaceEnrollmentIdentityEvent event) {
        boolean activated = switch (event) {
            case NamespaceEnrollmentIdentityEvent.PublicRegistration registration ->
                    registration.activated() && casdoor.matches(registration.providerCode());
            case NamespaceEnrollmentIdentityEvent.Approved approved -> approved.wasPending();
            default -> false;
        };
        if (!activated) return;
        entities.flush();
        memberships.register(casdoor.id(), event.userId());
    }
}
