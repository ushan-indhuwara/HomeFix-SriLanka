package lk.homefix.api.catalog;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lk.homefix.api.common.ApiException;
import lk.homefix.api.common.ApiResponse;
import lk.homefix.api.common.AuditEvent;
import lk.homefix.api.common.AuditEventRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class ServiceCategoryController {
    private final ServiceCategoryRepository categories;
    private final AuditEventRepository audit;

    public ServiceCategoryController(ServiceCategoryRepository categories, AuditEventRepository audit) {
        this.categories = categories;
        this.audit = audit;
    }

    @GetMapping("/api/services")
    public ApiResponse<List<ServiceCategory>> listActive() {
        return ApiResponse.success("Service categories", categories.findByActiveTrueOrderBySortOrderAscNameAsc());
    }

    @PostMapping("/api/admin/services")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ServiceCategory> create(
            @AuthenticationPrincipal org.springframework.security.oauth2.jwt.Jwt jwt,
            @Valid @RequestBody CreateCategoryRequest request) {
        String slug = slugify(request.slug() == null || request.slug().isBlank()
                ? request.name() : request.slug());
        if (categories.existsBySlug(slug)) {
            throw new ApiException(HttpStatus.CONFLICT, "That service category already exists");
        }
        ServiceCategory category = categories.save(new ServiceCategory(
                slug, request.name().trim(), request.description(), request.sortOrder()));
        audit.save(new AuditEvent(jwt.getSubject(), "CATEGORY_CREATED", "CATEGORY", category.getId(), null));
        return ApiResponse.success("Service category created", category);
    }

    @PatchMapping("/api/admin/services/{id}/active")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ServiceCategory> setActive(
            @PathVariable String id, @AuthenticationPrincipal org.springframework.security.oauth2.jwt.Jwt jwt,
            @Valid @RequestBody ActiveRequest request) {
        ServiceCategory category = categories.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service category not found"));
        category.setActive(request.active());
        ServiceCategory saved = categories.save(category);
        audit.save(new AuditEvent(jwt.getSubject(), "CATEGORY_STATUS_CHANGED", "CATEGORY",
                id, Boolean.toString(request.active())));
        return ApiResponse.success("Service category updated", saved);
    }

    @PutMapping("/api/admin/services/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ServiceCategory> update(
            @PathVariable String id, @AuthenticationPrincipal org.springframework.security.oauth2.jwt.Jwt jwt,
            @Valid @RequestBody UpdateCategoryRequest request) {
        ServiceCategory category = categories.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service category not found"));
        String slug = request.slug() == null ? null : slugify(request.slug());
        if (request.name() != null && request.name().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Category name cannot be blank");
        }
        if (request.name() == null && request.description() == null && slug == null && request.sortOrder() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Provide at least one category field to update");
        }
        if (slug != null && !slug.equals(category.getSlug()) && categories.existsBySlug(slug)) {
            throw new ApiException(HttpStatus.CONFLICT, "That service category already exists");
        }
        category.update(slug, request.name() == null ? null : request.name().trim(),
                request.description(), request.sortOrder());
        ServiceCategory saved = categories.save(category);
        audit.save(new AuditEvent(jwt.getSubject(), "CATEGORY_UPDATED", "CATEGORY", id, null));
        return ApiResponse.success("Service category updated", saved);
    }

    private String slugify(String value) {
        String ascii = Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        if (ascii.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Category slug must contain English letters or numbers");
        }
        return ascii;
    }

    public record CreateCategoryRequest(
            @NotBlank @Size(max = 80) String name,
            @Size(max = 500) String description,
            @Size(max = 100) String slug,
            int sortOrder) {}
    public record ActiveRequest(@jakarta.validation.constraints.NotNull Boolean active) {}
    public record UpdateCategoryRequest(
            @Size(max = 80) String name,
            @Size(max = 500) String description,
            @Size(max = 100) String slug,
            Integer sortOrder) {}
}
