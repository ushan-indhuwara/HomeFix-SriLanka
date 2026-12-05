package lk.homefix.api.catalog;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ServiceCategoryRepository extends MongoRepository<ServiceCategory, String> {
    List<ServiceCategory> findByActiveTrueOrderBySortOrderAscNameAsc();
    boolean existsBySlug(String slug);
}
