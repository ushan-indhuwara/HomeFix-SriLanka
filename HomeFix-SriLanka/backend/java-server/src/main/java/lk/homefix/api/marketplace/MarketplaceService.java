package lk.homefix.api.marketplace;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import lk.homefix.api.auth.UserAccount;
import lk.homefix.api.auth.UserAccountRepository;
import lk.homefix.api.auth.UserRole;
import lk.homefix.api.catalog.ServiceCategory;
import lk.homefix.api.catalog.ServiceCategoryRepository;
import lk.homefix.api.common.ApiException;
import lk.homefix.api.common.AuditEvent;
import lk.homefix.api.common.AuditEventRepository;
import lk.homefix.api.marketplace.MarketplaceModels.BookingStatusInput;
import lk.homefix.api.marketplace.MarketplaceModels.BookingView;
import lk.homefix.api.marketplace.MarketplaceModels.BookingHistoryView;
import lk.homefix.api.marketplace.MarketplaceModels.CreateRequest;
import lk.homefix.api.marketplace.MarketplaceModels.QuotationInput;
import lk.homefix.api.marketplace.MarketplaceModels.QuotationView;
import lk.homefix.api.marketplace.MarketplaceModels.RequestView;
import lk.homefix.api.provider.ProviderProfile;
import lk.homefix.api.provider.ProviderProfileRepository;
import lk.homefix.api.provider.VerificationStatus;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class MarketplaceService {
    private final MongoTemplate mongo;
    private final ServiceRequestRepository requests;
    private final QuotationRepository quotations;
    private final ProviderProfileRepository providers;
    private final ServiceCategoryRepository categories;
    private final UserAccountRepository users;
    private final AuditEventRepository audit;

    public MarketplaceService(
            MongoTemplate mongo, ServiceRequestRepository requests, QuotationRepository quotations,
            ProviderProfileRepository providers, ServiceCategoryRepository categories,
            UserAccountRepository users, AuditEventRepository audit) {
        this.mongo = mongo;
        this.requests = requests;
        this.quotations = quotations;
        this.providers = providers;
        this.categories = categories;
        this.users = users;
        this.audit = audit;
    }

    public RequestView createRequest(String customerId, CreateRequest input) {
        UserAccount customer = requireActiveUser(customerId, UserRole.CUSTOMER);
        if (input.contactPreference() == ContactPreference.PHONE
                && (customer.getPhoneNumber() == null || customer.getPhoneNumber().isBlank())) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Add a phone number to your profile or choose email contact");
        }
        categories.findById(input.categoryId())
                .filter(ServiceCategory::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Choose an active service category"));
        ServiceRequest request = requests.save(new ServiceRequest(
                customerId, input.categoryId(), input.description().trim(), input.area().trim(),
                input.address().trim(), input.contactPreference(), input.preferredDateTime(), input.photoUrls()));
        audit.save(new AuditEvent(customerId, "REQUEST_CREATED", "REQUEST", request.getId(), null));
        return view(request, true);
    }

    public List<RequestView> customerRequests(String customerId) {
        requireActiveUser(customerId, UserRole.CUSTOMER);
        return mongo.find(Query.query(Criteria.where("customerId").is(customerId))
                .with(org.springframework.data.domain.Sort.by(
                        org.springframework.data.domain.Sort.Direction.DESC, "createdAt")), ServiceRequest.class)
                .stream().map(request -> view(request, true)).toList();
    }

    public List<RequestView> eligibleRequests(String providerUserId) {
        requireActiveUser(providerUserId, UserRole.PROVIDER);
        ProviderProfile provider = eligibleProvider(providerUserId, null, null);
        List<String> categoriesForProvider = provider.getCategoryIds();
        return mongo.find(Query.query(Criteria.where("status").is(RequestStatus.OPEN)
                        .and("categoryId").in(categoriesForProvider))
                .with(org.springframework.data.domain.Sort.by(
                        org.springframework.data.domain.Sort.Direction.DESC, "createdAt")), ServiceRequest.class)
                .stream()
                .filter(request -> provider.getServiceAreas().stream()
                        .anyMatch(area -> area.equalsIgnoreCase(request.getArea())))
                .map(request -> view(request, false))
                .toList();
    }

    public RequestView getRequest(String userId, String requestId) {
        ServiceRequest request = requireRequest(requestId);
        if (request.getCustomerId().equals(userId)) {
            return view(request, true);
        }
        if (request.getBooking() != null
                && request.getBooking().getProviderId() != null
                && providers.findById(request.getBooking().getProviderId())
                        .map(profile -> profile.getUserId().equals(userId)).orElse(false)) {
            return view(request, true);
        }
        ProviderProfile provider = eligibleProvider(userId, request.getCategoryId(), request.getArea());
        if (request.getStatus() != RequestStatus.OPEN
                || !provider.getCategoryIds().contains(request.getCategoryId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Service request not found");
        }
        return view(request, false);
    }

    public void cancelRequest(String customerId, String requestId, String reason) {
        requireActiveUser(customerId, UserRole.CUSTOMER);
        Query query = Query.query(Criteria.where("_id").is(requestId)
                .and("customerId").is(customerId)
                .and("status").is(RequestStatus.OPEN));
        ServiceRequest updated = mongo.findAndModify(query,
                new Update().set("status", RequestStatus.CLOSED).set("updatedAt", Instant.now()),
                FindAndModifyOptions.options().returnNew(true), ServiceRequest.class);
        if (updated == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Only an open request can be cancelled");
        }
        quotations.findByRequestIdOrderByCreatedAtAsc(requestId).stream()
                .filter(quote -> quote.getStatus() == QuotationStatus.ACTIVE)
                .forEach(quote -> {
                    quote.setStatus(QuotationStatus.WITHDRAWN);
                    quotations.save(quote);
                });
        audit.save(new AuditEvent(customerId, "REQUEST_CANCELLED", "REQUEST", requestId, reason));
    }

    public Quotation upsertQuotation(String providerUserId, String requestId, QuotationInput input) {
        ProviderProfile provider = eligibleProvider(providerUserId, null, null);
        ServiceRequest request = requireRequest(requestId);
        if (request.getStatus() != RequestStatus.OPEN
                || !provider.getCategoryIds().contains(request.getCategoryId())
                || provider.getServiceAreas().stream().noneMatch(a -> a.equalsIgnoreCase(request.getArea()))) {
            throw new ApiException(HttpStatus.CONFLICT, "This request is not open or eligible for your profile");
        }
        if (!input.expiresAt().isAfter(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Quotation expiry must be in the future");
        }
        Quotation quote = quotations.findByRequestIdAndProviderId(requestId, provider.getId())
                .orElse(null);
        if (quote == null) {
            quote = new Quotation(requestId, provider.getId(), input.priceLkr(),
                    input.workScope().trim(), input.proposedDateTime(),
                    clean(input.notes()), input.expiresAt(), providerUserId);
        } else {
            ensureEditable(quote);
            quote.revise(input.priceLkr(), input.workScope().trim(), input.proposedDateTime(),
                    clean(input.notes()), input.expiresAt(), providerUserId);
            quote.setStatus(QuotationStatus.ACTIVE);
        }
        Quotation saved;
        try {
            saved = quotations.save(quote);
        } catch (DuplicateKeyException duplicate) {
            if (!quote.getRevisions().stream().anyMatch(revision -> providerUserId.equals(revision.changedBy()))) {
                throw duplicate;
            }
            Quotation raced = quotations.findByRequestIdAndProviderId(requestId, provider.getId())
                    .orElseThrow(() -> duplicate);
            ensureEditable(raced);
            raced.revise(input.priceLkr(), input.workScope().trim(), input.proposedDateTime(),
                    clean(input.notes()), input.expiresAt(), providerUserId);
            saved = quotations.save(raced);
        }
        audit.save(new AuditEvent(providerUserId, "QUOTATION_SUBMITTED", "QUOTATION", saved.getId(), null));
        return saved;
    }

    public Quotation withdrawQuotation(String providerUserId, String quoteId) {
        Quotation quote = requireQuote(quoteId);
        ProviderProfile provider = requireProviderProfile(providerUserId);
        if (!quote.getProviderId().equals(provider.getId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Quotation not found");
        }
        ensureEditable(quote);
        quote.setStatus(QuotationStatus.WITHDRAWN);
        Quotation saved = quotations.save(quote);
        audit.save(new AuditEvent(providerUserId, "QUOTATION_WITHDRAWN", "QUOTATION", quoteId, null));
        return saved;
    }

    public List<Quotation> customerQuotations(String customerId, String requestId) {
        ServiceRequest request = requireRequest(requestId);
        if (!request.getCustomerId().equals(customerId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Service request not found");
        }
        return quotations.findByRequestIdOrderByCreatedAtAsc(requestId);
    }

    public List<Quotation> providerQuotations(String providerUserId) {
        ProviderProfile provider = requireProviderProfile(providerUserId);
        return quotations.findByProviderIdOrderByCreatedAtDesc(provider.getId());
    }

    public BookingView acceptQuotation(String customerId, String quoteId) {
        requireActiveUser(customerId, UserRole.CUSTOMER);
        Quotation quote = requireQuote(quoteId);
        ServiceRequest request = requireRequest(quote.getRequestId());
        if (!request.getCustomerId().equals(customerId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Quotation not found");
        }
        if (request.getStatus() != RequestStatus.OPEN
                || quote.getStatus() != QuotationStatus.ACTIVE
                || !quote.getExpiresAt().isAfter(Instant.now())) {
            throw new ApiException(HttpStatus.CONFLICT, "This quotation is no longer available");
        }
        ProviderProfile provider = providers.findById(quote.getProviderId())
                .filter(profile -> profile.getVerificationStatus() == VerificationStatus.APPROVED)
                .filter(profile -> users.findById(profile.getUserId())
                        .filter(account -> account.isActive() && account.getRole() == UserRole.PROVIDER).isPresent())
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "Provider is no longer verified"));
        ServiceRequest.BookingRecord booking = new ServiceRequest.BookingRecord(
                UUID.randomUUID().toString(), quote.getId(), customerId, provider.getId(), customerId);
        Query query = Query.query(Criteria.where("_id").is(request.getId())
                .and("customerId").is(customerId)
                .and("status").is(RequestStatus.OPEN)
                .and("acceptedQuotationId").is(null));
        ServiceRequest updated = mongo.findAndModify(query,
                new Update().set("status", RequestStatus.BOOKED)
                        .set("acceptedQuotationId", quote.getId())
                        .set("booking", booking)
                        .set("updatedAt", Instant.now()),
                FindAndModifyOptions.options().returnNew(true), ServiceRequest.class);
        if (updated == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Another quotation has already been accepted for this request");
        }
        quote.setStatus(QuotationStatus.ACCEPTED);
        quotations.save(quote);
        quotations.findByRequestIdOrderByCreatedAtAsc(request.getId()).stream()
                .filter(other -> !other.getId().equals(quote.getId()) && other.getStatus() == QuotationStatus.ACTIVE)
                .forEach(other -> {
                    other.setStatus(QuotationStatus.DECLINED);
                    quotations.save(other);
                });
        audit.save(new AuditEvent(customerId, "QUOTATION_ACCEPTED", "BOOKING", booking.getId(), null));
        return bookingView(updated, customerId);
    }

    public List<BookingView> bookings(String userId, UserRole role) {
        requireActiveUser(userId, role);
        String path = role == UserRole.CUSTOMER ? "booking.customerId" : "booking.providerId";
        String identity = userId;
        if (role == UserRole.PROVIDER) {
            identity = requireProviderProfile(userId).getId();
        }
        return mongo.find(Query.query(Criteria.where(path).is(identity))
                .with(org.springframework.data.domain.Sort.by(
                        org.springframework.data.domain.Sort.Direction.DESC, "booking.createdAt")),
                ServiceRequest.class).stream().map(request -> bookingView(request, userId)).toList();
    }

    public BookingView transitionBooking(
            String userId, String bookingId, UserRole role, BookingStatusInput input) {
        requireActiveUser(userId, role);
        ServiceRequest request = mongo.findOne(
                Query.query(Criteria.where("booking.id").is(bookingId)), ServiceRequest.class);
        if (request == null || request.getBooking() == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Booking not found");
        }
        ServiceRequest.BookingRecord booking = request.getBooking();
        boolean isCustomer = booking.getCustomerId().equals(userId);
        boolean isProvider = providers.findById(booking.getProviderId())
                .map(profile -> profile.getUserId().equals(userId)).orElse(false);
        if ((role == UserRole.CUSTOMER && !isCustomer) || (role == UserRole.PROVIDER && !isProvider)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Booking not found");
        }
        boolean allowed = role == UserRole.PROVIDER
                ? (booking.getStatus() == BookingStatus.CONFIRMED
                        && (input.status() == BookingStatus.SCHEDULED || input.status() == BookingStatus.CANCELLED))
                    || (booking.getStatus() == BookingStatus.SCHEDULED
                        && (input.status() == BookingStatus.IN_PROGRESS || input.status() == BookingStatus.CANCELLED))
                    || (booking.getStatus() == BookingStatus.IN_PROGRESS
                        && (input.status() == BookingStatus.AWAITING_CUSTOMER_CONFIRMATION
                            || input.status() == BookingStatus.CANCELLED))
                : (booking.getStatus() == BookingStatus.AWAITING_CUSTOMER_CONFIRMATION
                        && (input.status() == BookingStatus.COMPLETED || input.status() == BookingStatus.DISPUTED))
                    || ((booking.getStatus() == BookingStatus.CONFIRMED
                            || booking.getStatus() == BookingStatus.SCHEDULED)
                        && input.status() == BookingStatus.CANCELLED);
        if (!allowed) {
            throw new ApiException(HttpStatus.CONFLICT, "That booking status transition is not allowed");
        }
        ServiceRequest.BookingTransition transition = new ServiceRequest.BookingTransition(
                input.status(), userId, Instant.now(), input.reason().trim());
        Criteria criteria = Criteria.where("booking.id").is(bookingId)
                .and("booking.status").is(booking.getStatus());
        if (role == UserRole.CUSTOMER) {
            criteria.and("booking.customerId").is(userId);
        } else {
            criteria.and("booking.providerId").is(booking.getProviderId());
        }
        Update update = new Update()
                .set("booking.status", input.status())
                .set("updatedAt", Instant.now())
                .push("booking.history", transition);
        if (input.status() == BookingStatus.COMPLETED) {
            update.set("booking.completedAt", Instant.now());
        }
        ServiceRequest updated = mongo.findAndModify(
                Query.query(criteria), update, FindAndModifyOptions.options().returnNew(true), ServiceRequest.class);
        if (updated == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Booking status changed; reload and try again");
        }
        audit.save(new AuditEvent(userId, "BOOKING_STATUS_CHANGED", "BOOKING", bookingId, input.reason().trim()));
        return bookingView(updated, userId);
    }

    private BookingView bookingView(ServiceRequest request, String viewerId) {
        ServiceRequest.BookingRecord booking = request.getBooking();
        if (!viewerId.equals(booking.getCustomerId())
                && providers.findById(booking.getProviderId())
                        .map(profile -> !viewerId.equals(profile.getUserId())).orElse(true)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Booking not found");
        }
        Quotation quote = quotations.findById(booking.getQuotationId())
                .orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR,
                        "The accepted quotation for this booking is unavailable"));
        String providerUserId = providers.findById(booking.getProviderId())
                .map(ProviderProfile::getUserId)
                .orElse(null);
        List<BookingHistoryView> history = booking.getHistory().stream()
                .map(item -> new BookingHistoryView(
                        item.status(),
                        item.changedBy().equals(booking.getCustomerId()) ? "CUSTOMER"
                                : item.changedBy().equals(providerUserId) ? "PROVIDER" : "ADMIN",
                        item.changedAt(), item.reason()))
                .toList();
        UserAccount customer = users.findById(booking.getCustomerId())
                .orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR,
                        "The customer account for this booking is unavailable"));
        String customerContact = request.getContactPreference() == ContactPreference.PHONE
                ? customer.getPhoneNumber() : customer.getEmail();
        return new BookingView(booking.getId(), request.getId(), request.getCategoryId(),
                request.getDescription(), request.getArea(), request.getAddress(),
                request.getContactPreference(), customerContact,
                request.getPreferredDateTime(), booking.getStatus(), QuotationView.from(quote),
                history, booking.getCreatedAt(), booking.getCompletedAt());
    }

    private void ensureEditable(Quotation quote) {
        if (quote.getStatus() == QuotationStatus.ACCEPTED || quote.getStatus() == QuotationStatus.DECLINED) {
            throw new ApiException(HttpStatus.CONFLICT, "This quotation can no longer be changed");
        }
        ServiceRequest request = requireRequest(quote.getRequestId());
        if (request.getStatus() != RequestStatus.OPEN) {
            throw new ApiException(HttpStatus.CONFLICT, "The service request is no longer open");
        }
    }

    private ProviderProfile eligibleProvider(String userId, String categoryId, String area) {
        ProviderProfile provider = requireProviderProfile(userId);
        if (provider.getVerificationStatus() != VerificationStatus.APPROVED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Provider verification approval is required");
        }
        if (categoryId != null && !provider.getCategoryIds().contains(categoryId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Service request not found");
        }
        if (area != null && provider.getServiceAreas().stream().noneMatch(a -> a.equalsIgnoreCase(area))) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Service request not found");
        }
        return provider;
    }

    private ProviderProfile requireProviderProfile(String userId) {
        requireActiveUser(userId, UserRole.PROVIDER);
        return providers.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Provider profile not found"));
    }

    private UserAccount requireActiveUser(String userId, UserRole role) {
        UserAccount user = users.findById(userId)
                .filter(UserAccount::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Account is unavailable"));
        if (user.getRole() != role) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This operation is not available for your role");
        }
        return user;
    }

    private ServiceRequest requireRequest(String id) {
        return requests.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service request not found"));
    }

    private Quotation requireQuote(String id) {
        return quotations.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Quotation not found"));
    }

    private RequestView view(ServiceRequest request, boolean includeAddress) {
        return new RequestView(
                request.getId(), request.getCategoryId(), request.getDescription(), request.getArea(),
                includeAddress ? request.getAddress() : null,
                includeAddress ? request.getContactPreference() : null,
                request.getPreferredDateTime(),
                request.getPhotoUrls(), request.getStatus(), request.getAcceptedQuotationId(), request.getCreatedAt());
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
