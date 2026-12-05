package lk.homefix.api.provider;

import java.util.List;
import java.util.Optional;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface ProviderProfileRepository extends MongoRepository<ProviderProfile, String> {
    Optional<ProviderProfile> findByUserId(String userId);
    List<ProviderProfile> findByVerificationStatusOrderByRatingAverageDesc(VerificationStatus status);
}
