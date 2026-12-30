package com.iflytek.skillhub.controller.portal;

import com.iflytek.skillhub.dto.ApiResponseFactory;
import com.iflytek.skillhub.domain.shared.exception.DomainForbiddenException;
import com.iflytek.skillhub.service.PromotionRevocationPortalAppService;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class PromotionRevocationControllerTest {
    @Mock PromotionRevocationPortalAppService appService;
    @Mock ApiResponseFactory responseFactory;
    @Mock HttpServletRequest request;

    @Test
    void retiredActionsAreForbidden() {
        var controller = new PromotionRevocationController(appService, responseFactory);
        assertThrows(DomainForbiddenException.class, () -> controller.submit(null, "owner", null, request));
        assertThrows(DomainForbiddenException.class, () -> controller.revokeDirect(10L, null, "admin", request));
        assertThrows(DomainForbiddenException.class, () -> controller.approve(10L, null, "admin", request));
        assertThrows(DomainForbiddenException.class, () -> controller.reject(10L, null, "admin", request));
        verifyNoInteractions(appService);
    }

    @Test
    void reviewedHistoryForwardsPaginationAndAuthenticatedUser() {
        PromotionRevocationController controller = new PromotionRevocationController(appService, responseFactory);

        controller.reviewedHistory("admin-1", 1, 25);

        verify(appService).reviewedHistory("admin-1", 1, 25);
    }
}
