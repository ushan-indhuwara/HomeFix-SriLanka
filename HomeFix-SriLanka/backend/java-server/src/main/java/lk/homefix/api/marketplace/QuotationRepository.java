package lk.homefix.api.marketplace;

import java.util.List;
import java.util.Optional;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface QuotationRepository extends MongoRepository<Quotation, String> {
    Optional<Quotation> findByRequestIdAndProviderId(String requestId, String providerId);
    List<Quotation> findByRequestIdOrderByCreatedAtAsc(String requestId);
    List<Quotation> findByProviderIdOrderByCreatedAtDesc(String providerId);
}
