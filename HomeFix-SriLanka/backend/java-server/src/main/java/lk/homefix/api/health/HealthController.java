package lk.homefix.api.health;

import java.util.Map;

import lk.homefix.api.common.ApiResponse;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HealthController {
    private final MongoTemplate mongo;

    public HealthController(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @GetMapping("/api/health")
    public ResponseEntity<ApiResponse<Map<String, String>>> health() {
        mongo.executeCommand("{ ping: 1 }");
        return ResponseEntity.ok(ApiResponse.success("HomeFix API and database are healthy",
                Map.of("status", "UP", "database", "UP")));
    }

    @ExceptionHandler(org.springframework.dao.DataAccessException.class)
    public ResponseEntity<ApiResponse<Map<String, String>>> databaseUnavailable(
            org.springframework.dao.DataAccessException error) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(new ApiResponse<>(false, "Database is unavailable",
                        Map.of("status", "DOWN", "database", "DOWN")));
    }
}
