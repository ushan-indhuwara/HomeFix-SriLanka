package lk.homefix.backend.dto;

public record LoginResponse(
    String id,
    String firstName,
    String lastName,
    String email,
    String role
) {}