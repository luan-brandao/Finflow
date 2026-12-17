package com.finflow.financeservice.mapper;

import com.finflow.financeservice.dto.GoalRequestDTO;
import com.finflow.financeservice.dto.GoalResponseDTO;
import com.finflow.financeservice.model.Goal;
import org.mapstruct.BeanMapping;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "spring")
public interface GoalMapper {

    Goal toEntity(GoalRequestDTO requestDTO);

    @Mapping(target = "archived", expression = "java(entity.getArchivedAt() != null)")
    GoalResponseDTO toDTO(Goal entity);

    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    void updateEntity(GoalRequestDTO requestDTO, @MappingTarget Goal entity);
}
