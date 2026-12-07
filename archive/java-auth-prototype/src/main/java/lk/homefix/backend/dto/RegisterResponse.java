package lk.homefix.backend.dto;

public record RegisterResponse(
    String id,
    String firstName,
    String lastName,
    String email,
    String role
) {}