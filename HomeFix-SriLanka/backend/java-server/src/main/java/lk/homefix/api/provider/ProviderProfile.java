package lk.homefix.api.provider;

import java.time.Instant;
import java.util.List;
import java.math.BigDecimal;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("provider_profiles")
public class ProviderProfile {
    @Id
    private String id;
    @Indexed(unique = true)
    private String userId;
    private String businessName;
    private String description;
    private List<String> categoryIds;
    private List<String> serviceAreas;
    private List<String> portfolioUrls;
    private List<String> verificationEvidenceUrls;
    private String availabilityNote;
    private Integer yearsExperience;
    private BigDecimal indicativePriceFromLkr;
    private BigDecimal indicativePriceToLkr;
    private VerificationStatus verificationStatus;
    private String verificationDecisionReason;
    private String verifiedBy;
    private Instant verifiedAt;
    private double ratingAverage;
    private long reviewCount;
    private Instant createdAt;
    private Instant updatedAt;

    public ProviderProfile() {}

    public ProviderProfile(
            String userId, String businessName, String description,
            List<String> categoryIds, List<String> serviceAreas,
            List<String> portfolioUrls, List<String> verificationEvidenceUrls,
            String availabilityNote, Integer yearsExperience,
            BigDecimal indicativePriceFromLkr, BigDecimal indicativePriceToLkr) {
        this.userId = userId;
        this.businessName = businessName;
        this.description = description;
        this.categoryIds = List.copyOf(categoryIds);
        this.serviceAreas = serviceAreas.stream().map(String::trim).distinct().toList();
        this.portfolioUrls = portfolioUrls == null ? List.of() : List.copyOf(portfolioUrls);
        this.verificationEvidenceUrls = verificationEvidenceUrls == null
                ? List.of() : List.copyOf(verificationEvidenceUrls);
        this.availabilityNote = availabilityNote;
        this.yearsExperience = yearsExperience;
        this.indicativePriceFromLkr = indicativePriceFromLkr;
        this.indicativePriceToLkr = indicativePriceToLkr;
        this.verificationStatus = VerificationStatus.PENDING;
        this.ratingAverage = 0;
        this.reviewCount = 0;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getBusinessName() { return businessName; }
    public String getDescription() { return description; }
    public List<String> getCategoryIds() { return categoryIds; }
    public List<String> getServiceAreas() { return serviceAreas; }
    public List<String> getPortfolioUrls() { return portfolioUrls; }
    public List<String> getVerificationEvidenceUrls() { return verificationEvidenceUrls; }
    public String getAvailabilityNote() { return availabilityNote; }
    public Integer getYearsExperience() { return yearsExperience; }
    public BigDecimal getIndicativePriceFromLkr() { return indicativePriceFromLkr; }
    public BigDecimal getIndicativePriceToLkr() { return indicativePriceToLkr; }
    public VerificationStatus getVerificationStatus() { return verificationStatus; }
    public String getVerificationDecisionReason() { return verificationDecisionReason; }
    public String getVerifiedBy() { return verifiedBy; }
    public Instant getVerifiedAt() { return verifiedAt; }
    public double getRatingAverage() { return ratingAverage; }
    public long getReviewCount() { return reviewCount; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void updateProfile(
            String businessName, String description, List<String> categoryIds,
            List<String> serviceAreas, List<String> portfolioUrls,
            List<String> verificationEvidenceUrls, String availabilityNote,
            Integer yearsExperience, BigDecimal indicativePriceFromLkr,
            BigDecimal indicativePriceToLkr) {
        this.businessName = businessName;
        this.description = description;
        this.categoryIds = List.copyOf(categoryIds);
        this.serviceAreas = serviceAreas.stream().map(String::trim).distinct().toList();
        this.portfolioUrls = portfolioUrls == null ? List.of() : List.copyOf(portfolioUrls);
        this.verificationEvidenceUrls = verificationEvidenceUrls == null
                ? List.of() : List.copyOf(verificationEvidenceUrls);
        this.availabilityNote = availabilityNote;
        this.yearsExperience = yearsExperience;
        this.indicativePriceFromLkr = indicativePriceFromLkr;
        this.indicativePriceToLkr = indicativePriceToLkr;
        this.verificationStatus = VerificationStatus.PENDING;
        this.verificationDecisionReason = null;
        this.verifiedBy = null;
        this.verifiedAt = null;
        this.updatedAt = Instant.now();
    }

    public void setRatingSummary(double ratingAverage, long reviewCount) {
        this.ratingAverage = ratingAverage;
        this.reviewCount = reviewCount;
        this.updatedAt = Instant.now();
    }

    public void decideVerification(VerificationStatus status, String reason, String adminId) {
        this.verificationStatus = status;
        this.verificationDecisionReason = reason;
        this.verifiedBy = adminId;
        this.verifiedAt = Instant.now();
        this.updatedAt = this.verifiedAt;
    }
}
