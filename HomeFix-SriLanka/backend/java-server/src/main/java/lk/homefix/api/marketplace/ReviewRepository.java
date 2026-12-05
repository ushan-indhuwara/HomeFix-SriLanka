package lk.homefix.api.marketplace;

import java.util.List;
import java.util.Optional;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface ReviewRepository extends MongoRepository<Review, String> {
    Optional<Review> findByBookingId(String bookingId);
    List<Review> findByProviderIdAndVisibleTrueOrderByCreatedAtDesc(String providerId);
    List<Review> findByVisibleTrue();
}
