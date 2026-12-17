package com.finflow.userservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AdminUserUpdateDTO(

        @NotBlank(message = "O nome é obrigatório")
        @Size(max = 70)
        String name
) {
}
