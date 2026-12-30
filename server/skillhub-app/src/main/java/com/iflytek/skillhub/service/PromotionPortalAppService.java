package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.rbac.RbacService;
import com.iflytek.skillhub.domain.review.PromotionRequest;
import com.iflytek.skillhub.domain.review.PromotionRequestRepository;
import com.iflytek.skillhub.domain.review.ReviewPermissionChecker;
import com.iflytek.skillhub.domain.review.ReviewTaskStatus;
import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import com.iflytek.skillhub.domain.shared.exception.DomainForbiddenException;
import com.iflytek.skillhub.domain.shared.exception.DomainNotFoundException;
import com.iflytek.skillhub.dto.PageResponse;
import com.iflytek.skillhub.dto.PromotionResponseDto;
import com.iflytek.skillhub.repository.GovernanceQueryRepository;
import java.util.Locale;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

@Service
public class PromotionPortalAppService {

    private final ReviewPermissionChecker permissionChecker;
    private final PromotionRequestRepository promotionRequestRepository;
    private final GovernanceQueryRepository governanceQueryRepository;
    private final RbacService rbacService;

    public PromotionPortalAppService(ReviewPermissionChecker permissionChecker,
                                     PromotionRequestRepository promotionRequestRepository,
                                     GovernanceQueryRepository governanceQueryRepository,
                                     RbacService rbacService) {
        this.permissionChecker = permissionChecker;
        this.promotionRequestRepository = promotionRequestRepository;
        this.governanceQueryRepository = governanceQueryRepository;
        this.rbacService = rbacService;
    }

    public PageResponse<PromotionResponseDto> listPromotions(String status,
                                                             int page,
                                                             int size,
                                                             String sortBy,
                                                             String sortDirection,
                                                             String userId) {
        requirePromotionAdmin(userId);
        ReviewTaskStatus reviewStatus = parsePromotionStatus(status);
        Page<PromotionRequest> requests = findPromotionRequests(reviewStatus, page, size, sortBy, sortDirection);
        return PageResponse.from(new PageImpl<>(
                governanceQueryRepository.getPromotionResponses(requests.getContent()),
                requests.getPageable(),
                requests.getTotalElements()
        ));
    }

    public PageResponse<PromotionResponseDto> listPendingPromotions(int page, int size, String userId) {
        return listPromotions("PENDING", page, size, null, null, userId);
    }

    public PromotionResponseDto getPromotionDetail(Long promotionId, String userId) {
        PromotionRequest promotion = promotionRequestRepository.findById(promotionId)
                .orElseThrow(() -> new DomainNotFoundException("promotion.not_found", promotionId));
        if (!permissionChecker.canViewPromotion(promotion, userId, platformRoles(userId))) {
            throw new DomainForbiddenException("promotion.no_permission");
        }
        return governanceQueryRepository.getPromotionResponse(promotion);
    }

    private ReviewTaskStatus parsePromotionStatus(String status) {
        if (status == null) {
            return ReviewTaskStatus.PENDING;
        }
        if (status.isBlank()) {
            throw new DomainBadRequestException("promotion.status.invalid", status);
        }
        try {
            ReviewTaskStatus parsed = ReviewTaskStatus.valueOf(status.toUpperCase(Locale.ROOT));
            return switch (parsed) {
                case PENDING, APPROVED, REJECTED -> parsed;
                default -> throw new DomainBadRequestException("promotion.status.invalid", status);
            };
        } catch (IllegalArgumentException ex) {
            throw new DomainBadRequestException("promotion.status.invalid", status);
        }
    }

    private Page<PromotionRequest> findPromotionRequests(ReviewTaskStatus status,
                                                         int page,
                                                         int size,
                                                         String sortBy,
                                                         String sortDirection) {
        if (status == ReviewTaskStatus.PENDING) {
            if (sortBy != null || sortDirection != null) {
                throw new DomainBadRequestException("promotion.sort.pending_unsupported");
            }
            return Page.empty(PageRequest.of(page, size));
        }

        if (sortBy != null && (sortBy.isBlank() || !"reviewedAt".equals(sortBy))) {
            throw new DomainBadRequestException("promotion.sort.field.invalid", sortBy);
        }

        Sort.Direction direction = parsePromotionSortDirection(sortDirection);
        Pageable pageable = PageRequest.of(page, size);
        if (direction == Sort.Direction.ASC) {
            return promotionRequestRepository.findHistoryByStatusOrderByReviewedAtAsc(status, pageable);
        }
        return promotionRequestRepository.findHistoryByStatusOrderByReviewedAtDesc(status, pageable);
    }

    private Sort.Direction parsePromotionSortDirection(String sortDirection) {
        if (sortDirection == null) {
            return Sort.Direction.DESC;
        }
        if (sortDirection.isBlank()) {
            throw new DomainBadRequestException("promotion.sort.direction.invalid", sortDirection);
        }
        try {
            return Sort.Direction.valueOf(sortDirection.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new DomainBadRequestException("promotion.sort.direction.invalid", sortDirection);
        }
    }

    private void requirePromotionAdmin(String userId) {
        Set<String> platformRoles = platformRoles(userId);
        if (!platformRoles.contains("SKILL_ADMIN") && !platformRoles.contains("SUPER_ADMIN")) {
            throw new DomainForbiddenException("promotion.no_permission");
        }
    }

    private Set<String> platformRoles(String userId) {
        return rbacService.getUserRoleCodes(userId);
    }
}
