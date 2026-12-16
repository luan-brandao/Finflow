package com.finflow.userservice.mapper;

import com.finflow.userservice.model.User;
import com.finflow.userservice.dto.UserRequestDTO;
import com.finflow.userservice.dto.UserResponseDTO;
import com.finflow.userservice.dto.UserUpdateDTO;
import org.mapstruct.Mapper;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "spring")
public interface UserMapper {

    User toEntity(UserRequestDTO userRequestDTO);

    UserResponseDTO toDTO(User user);

    void updateEntity(
            UserUpdateDTO userUpdateDTO,
            @MappingTarget User user
    );
}