package lk.homefix.api.provider;

import java.util.List;
import java.math.BigDecimal;
import java.time.Instant;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;
import lk.homefix.api.catalog.ServiceCategory;
import lk.homefix.api.catalog.ServiceCategoryRepository;
import lk.homefix.api.auth.UserAccountRepository;
import lk.homefix.api.auth.UserRole;
import lk.homefix.api.common.ApiException;
import lk.homefix.api.common.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import lk.homefix.api.common.AuditEvent;
import lk.homefix.api.common.AuditEventRepository;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ProviderController {
    private final ProviderProfileRepository providers;
    private final ServiceCategoryRepository categories;
    private final AuditEventRepository audit;
    private final UserAccountRepository users;

    public ProviderController(
            ProviderProfileRepository providers, ServiceCategoryRepository categories,
            AuditEventRepository audit, UserAccountRepository users) {
        this.providers = providers;
        this.categories = categories;
        this.audit = audit;
        this.users = users;
    }

    @PostMapping("/providers/profile")
    @PreAuthorize("hasRole('PROVIDER')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ProviderApplicationView> createProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateProviderProfileRequest request) {
        validateIndicativePriceRange(request);
        String userId = jwt.getSubject();
        if (providers.findByUserId(userId).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "This account already has a provider profile");
        }
        List<ServiceCategory> selected = categories.findAllById(request.categoryIds()).stream()
                .filter(ServiceCategory::isActive)
                .toList();
        if (selected.size() != request.categoryIds().stream().distinct().count()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose active service categories");
        }
        ProviderProfile profile = providers.save(new ProviderProfile(
                userId, request.businessName().trim(), request.description().trim(),
                request.categoryIds().stream().distinct().toList(),
                request.serviceAreas(), request.portfolioUrls(), request.verificationEvidenceUrls(),
                request.availabilityNote(), request.yearsExperience(),
                request.indicativePriceFromLkr(), request.indicativePriceToLkr()));
        audit.save(new AuditEvent(userId, "VERIFICATION_SUBMITTED", "PROVIDER", profile.getId(), null));
        return ApiResponse.success("Provider profile submitted for verification",
                ProviderApplicationView.from(profile));
    }

    @PutMapping("/providers/profile")
    @PreAuthorize("hasRole('PROVIDER')")
    public ApiResponse<ProviderApplicationView> updateProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateProviderProfileRequest request) {
        validateIndicativePriceRange(request);
        ProviderProfile profile = providers.findByUserId(jwt.getSubject())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Create a provider profile first"));
        List<ServiceCategory> selected = categories.findAllById(request.categoryIds()).stream()
                .filter(ServiceCategory::isActive)
                .toList();
        if (selected.size() != request.categoryIds().stream().distinct().count()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose active service categories");
        }
        profile.updateProfile(request.businessName().trim(), request.description().trim(),
                request.categoryIds().stream().distinct().toList(), request.serviceAreas(),
                request.portfolioUrls(), request.verificationEvidenceUrls(), request.availabilityNote(),
                request.yearsExperience(), request.indicativePriceFromLkr(), request.indicativePriceToLkr());
        ProviderProfile saved = providers.save(profile);
        audit.save(new AuditEvent(jwt.getSubject(), "VERIFICATION_RESUBMITTED", "PROVIDER", saved.getId(), null));
        return ApiResponse.success("Profile updated and submitted for verification",
                ProviderApplicationView.from(saved));
    }

    @GetMapping("/providers")
    public ApiResponse<List<ProviderView>> search(
            @RequestParam(required = false) String categoryId,
            @RequestParam(required = false) String area,
            @RequestParam(required = false) String availability,
            @RequestParam(required = false) Double minRating) {
        List<ProviderView> result = providers
                .findByVerificationStatusOrderByRatingAverageDesc(VerificationStatus.APPROVED)
                .stream()
                .filter(profile -> categoryId == null || categoryId.isBlank()
                        || profile.getCategoryIds().contains(categoryId))
                .filter(profile -> area == null || area.isBlank()
                        || profile.getServiceAreas().stream().anyMatch(a -> a.equalsIgnoreCase(area.trim())))
                .filter(profile -> availability == null || availability.isBlank()
                        || (profile.getAvailabilityNote() != null
                            && profile.getAvailabilityNote().toLowerCase().contains(availability.trim().toLowerCase())))
                .filter(profile -> minRating == null || profile.getRatingAverage() >= minRating)
                .filter(profile -> users.findById(profile.getUserId())
                        .filter(user -> user.isActive() && user.getRole() == UserRole.PROVIDER).isPresent())
                .map(ProviderView::from)
                .toList();
        return ApiResponse.success("Verified service providers", result);
    }

    @GetMapping("/providers/{id}")
    public ApiResponse<ProviderView> getVerifiedProfile(@PathVariable String id) {
        ProviderProfile profile = providers.findById(id)
                .filter(p -> p.getVerificationStatus() == VerificationStatus.APPROVED)
                .filter(p -> users.findById(p.getUserId())
                        .filter(user -> user.isActive() && user.getRole() == UserRole.PROVIDER).isPresent())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Provider not found"));
        return ApiResponse.success("Provider profile", ProviderView.from(profile));
    }

    @GetMapping("/providers/profile/me")
    @PreAuthorize("hasRole('PROVIDER')")
    public ApiResponse<ProviderApplicationView> ownProfile(@AuthenticationPrincipal Jwt jwt) {
        ProviderProfile profile = providers.findByUserId(jwt.getSubject())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Provider profile not found"));
        return ApiResponse.success("Your provider profile", ProviderApplicationView.from(profile));
    }

    @GetMapping("/admin/providers")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<List<AdminProviderView>> pendingProviders() {
        return ApiResponse.success("Provider verification applications",
                providers.findAll().stream()
                        .filter(profile -> profile.getVerificationStatus() != VerificationStatus.APPROVED)
                        .map(AdminProviderView::from)
                        .toList());
    }

    @PutMapping("/admin/providers/{id}/verification")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<AdminProviderView> decideVerification(
            @PathVariable String id,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody VerificationDecision request) {
        ProviderProfile profile = providers.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Provider profile not found"));
        if (request.status() == VerificationStatus.PENDING) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A verification decision is required");
        }
        profile.decideVerification(request.status(), request.reason().trim(), jwt.getSubject());
        ProviderProfile saved = providers.save(profile);
        audit.save(new AuditEvent(jwt.getSubject(), "VERIFICATION_DECIDED", "PROVIDER",
                saved.getId(), request.status() + ": " + request.reason().trim()));
        return ApiResponse.success("Provider verification updated", AdminProviderView.from(saved));
    }

    public record CreateProviderProfileRequest(
            @NotBlank @Size(max = 120) String businessName,
            @NotBlank @Size(max = 2000) String description,
            @NotEmpty @Size(max = 10) List<@NotBlank String> categoryIds,
            @NotEmpty @Size(max = 20) List<@NotBlank @Size(max = 100) String> serviceAreas,
            @Size(max = 12) List<@Pattern(regexp = "https?://.+") @Size(max = 2048) String> portfolioUrls,
            @NotEmpty @Size(max = 5)
            List<@NotBlank @Pattern(regexp = "https?://.+") @Size(max = 2048) String> verificationEvidenceUrls,
            @Size(max = 300) String availabilityNote,
            @jakarta.validation.constraints.Min(0) @jakarta.validation.constraints.Max(80) Integer yearsExperience,
            @jakarta.validation.constraints.DecimalMin("0.00") BigDecimal indicativePriceFromLkr,
            @jakarta.validation.constraints.DecimalMin("0.00") BigDecimal indicativePriceToLkr) {}

    public record VerificationDecision(
            VerificationStatus status,
            @NotBlank @Size(max = 500) String reason) {}

    public record ProviderView(
            String id, String businessName, String description, List<String> categoryIds,
            List<String> serviceAreas, List<String> portfolioUrls, String availabilityNote,
            Integer yearsExperience, BigDecimal indicativePriceFromLkr, BigDecimal indicativePriceToLkr,
            VerificationStatus verificationStatus, double ratingAverage, long reviewCount, Instant createdAt) {
        static ProviderView from(ProviderProfile profile) {
            return new ProviderView(profile.getId(), profile.getBusinessName(), profile.getDescription(),
                    profile.getCategoryIds(), profile.getServiceAreas(), profile.getPortfolioUrls(),
                    profile.getAvailabilityNote(), profile.getYearsExperience(),
                    profile.getIndicativePriceFromLkr(), profile.getIndicativePriceToLkr(),
                    profile.getVerificationStatus(), profile.getRatingAverage(), profile.getReviewCount(),
                    profile.getCreatedAt());
        }
    }

    public record ProviderApplicationView(
            String id, String businessName, String description, List<String> categoryIds,
            List<String> serviceAreas, List<String> portfolioUrls, List<String> verificationEvidenceUrls,
            String availabilityNote, Integer yearsExperience, BigDecimal indicativePriceFromLkr,
            BigDecimal indicativePriceToLkr, VerificationStatus verificationStatus,
            String verificationDecisionReason, Instant createdAt) {
        static ProviderApplicationView from(ProviderProfile profile) {
            return new ProviderApplicationView(profile.getId(), profile.getBusinessName(),
                    profile.getDescription(), profile.getCategoryIds(), profile.getServiceAreas(),
                    profile.getPortfolioUrls(), profile.getVerificationEvidenceUrls(),
                    profile.getAvailabilityNote(), profile.getYearsExperience(),
                    profile.getIndicativePriceFromLkr(), profile.getIndicativePriceToLkr(),
                    profile.getVerificationStatus(), profile.getVerificationDecisionReason(),
                    profile.getCreatedAt());
        }
    }

    public record AdminProviderView(
            String id, String userId, String businessName, String description, List<String> categoryIds,
            List<String> serviceAreas, List<String> portfolioUrls, List<String> verificationEvidenceUrls,
            String availabilityNote, VerificationStatus verificationStatus,
            String verificationDecisionReason, String verifiedBy, Instant verifiedAt, Instant createdAt) {
        static AdminProviderView from(ProviderProfile profile) {
            return new AdminProviderView(profile.getId(), profile.getUserId(), profile.getBusinessName(),
                    profile.getDescription(), profile.getCategoryIds(), profile.getServiceAreas(),
                    profile.getPortfolioUrls(), profile.getVerificationEvidenceUrls(),
                    profile.getAvailabilityNote(), profile.getVerificationStatus(),
                    profile.getVerificationDecisionReason(), profile.getVerifiedBy(),
                    profile.getVerifiedAt(), profile.getCreatedAt());
        }
    }

    private void validateIndicativePriceRange(CreateProviderProfileRequest request) {
        if (request.indicativePriceFromLkr() != null && request.indicativePriceToLkr() != null
                && request.indicativePriceFromLkr().compareTo(request.indicativePriceToLkr()) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Indicative maximum price must be greater than or equal to the minimum");
        }
    }
}
