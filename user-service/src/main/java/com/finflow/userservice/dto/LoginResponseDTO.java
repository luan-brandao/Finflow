package com.finflow.userservice.dto;

public record LoginResponseDTO(
        String token,
        String type
) {
}