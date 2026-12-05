package lk.homefix.api.marketplace;

import java.util.List;

import jakarta.validation.Valid;
import lk.homefix.api.common.ApiResponse;
import lk.homefix.api.marketplace.MarketplaceModels.BookingStatusInput;
import lk.homefix.api.marketplace.MarketplaceModels.BookingView;
import lk.homefix.api.marketplace.MarketplaceModels.CreateRequest;
import lk.homefix.api.marketplace.MarketplaceModels.QuotationInput;
import lk.homefix.api.marketplace.MarketplaceModels.QuotationView;
import lk.homefix.api.marketplace.MarketplaceModels.RequestView;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class MarketplaceController {
    private final MarketplaceService marketplace;

    public MarketplaceController(MarketplaceService marketplace) {
        this.marketplace = marketplace;
    }

    @PostMapping("/requests")
    @PreAuthorize("hasRole('CUSTOMER')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<RequestView> createRequest(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateRequest request) {
        return ApiResponse.success("Service request submitted", marketplace.createRequest(jwt.getSubject(), request));
    }

    @GetMapping("/requests/mine")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<List<RequestView>> myRequests(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.success("Your service requests", marketplace.customerRequests(jwt.getSubject()));
    }

    @GetMapping("/provider/requests")
    @PreAuthorize("hasRole('PROVIDER')")
    public ApiResponse<List<RequestView>> eligibleRequests(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.success("Open requests in your service areas",
                marketplace.eligibleRequests(jwt.getSubject()));
    }

    @GetMapping("/requests/{id}")
    @PreAuthorize("hasAnyRole('CUSTOMER','PROVIDER')")
    public ApiResponse<RequestView> getRequest(
            @AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return ApiResponse.success("Service request", marketplace.getRequest(jwt.getSubject(), id));
    }

    @PostMapping("/requests/{id}/cancel")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<Void> cancelRequest(
            @AuthenticationPrincipal Jwt jwt, @PathVariable String id, @Valid @RequestBody ReasonInput body) {
        marketplace.cancelRequest(jwt.getSubject(), id, body.reason());
        return ApiResponse.success("Service request cancelled", null);
    }

    @PostMapping("/requests/{id}/quotations")
    @PreAuthorize("hasRole('PROVIDER')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<QuotationView> submitQuotation(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String id,
            @Valid @RequestBody QuotationInput request) {
        return ApiResponse.success("Quotation submitted", QuotationView.from(
                marketplace.upsertQuotation(jwt.getSubject(), id, request)));
    }

    @GetMapping("/requests/{id}/quotations")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ApiResponse<List<QuotationView>> quotationsForRequest(
            @AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return ApiResponse.success("Quotations for your request",
                marketplace.customerQuotations(jwt.getSubject(), id).stream()
                        .map(QuotationView::from).toList());
    }

    @GetMapping("/provider/quotations")
    @PreAuthorize("hasRole('PROVIDER')")
    public ApiResponse<List<QuotationView>> myQuotations(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.success("Your quotations", marketplace.providerQuotations(jwt.getSubject()).stream()
                .map(QuotationView::from).toList());
    }

    @PostMapping("/quotations/{id}/withdraw")
    @PreAuthorize("hasRole('PROVIDER')")
    public ApiResponse<QuotationView> withdrawQuotation(
            @AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return ApiResponse.success("Quotation withdrawn",
                QuotationView.from(marketplace.withdrawQuotation(jwt.getSubject(), id)));
    }

    @PostMapping("/quotations/{id}/accept")
    @PreAuthorize("hasRole('CUSTOMER')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<BookingView> acceptQuotation(
            @AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return ApiResponse.success("Booking confirmed",
                marketplace.acceptQuotation(jwt.getSubject(), id));
    }

    @GetMapping("/bookings/mine")
    @PreAuthorize("hasAnyRole('CUSTOMER','PROVIDER')")
    public ApiResponse<List<BookingView>> bookings(@AuthenticationPrincipal Jwt jwt) {
        lk.homefix.api.auth.UserRole role = jwt.getClaimAsStringList("roles")
                .contains(lk.homefix.api.auth.UserRole.PROVIDER.name())
                ? lk.homefix.api.auth.UserRole.PROVIDER : lk.homefix.api.auth.UserRole.CUSTOMER;
        return ApiResponse.success("Your bookings", marketplace.bookings(jwt.getSubject(), role));
    }

    @PatchMapping("/bookings/{id}/status")
    @PreAuthorize("hasAnyRole('CUSTOMER','PROVIDER')")
    public ApiResponse<BookingView> changeBookingStatus(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String id,
            @Valid @RequestBody BookingStatusInput request) {
        lk.homefix.api.auth.UserRole role = jwt.getClaimAsStringList("roles")
                .contains(lk.homefix.api.auth.UserRole.PROVIDER.name())
                ? lk.homefix.api.auth.UserRole.PROVIDER : lk.homefix.api.auth.UserRole.CUSTOMER;
        return ApiResponse.success("Booking status updated",
                marketplace.transitionBooking(jwt.getSubject(), id, role, request));
    }

    public record ReasonInput(@jakarta.validation.constraints.NotBlank
            @jakarta.validation.constraints.Size(max = 500) String reason) {}
}
