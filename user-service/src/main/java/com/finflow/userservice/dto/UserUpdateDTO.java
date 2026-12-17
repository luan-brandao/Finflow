package com.finflow.userservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UserUpdateDTO(

        @NotBlank(message = "O nome é obrigatório")
        @Size(max = 70)
        String name,

        @NotBlank(message = "A senha atual é obrigatória")
        String currentPassword,

        @Size(min = 8, max = 100, message = "A nova senha deve ter entre 8 e 100 caracteres")
        String newPassword
) {
}