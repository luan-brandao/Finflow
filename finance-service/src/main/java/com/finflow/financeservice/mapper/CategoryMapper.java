package com.finflow.financeservice.mapper;


import com.finflow.financeservice.dto.CategoryResponseDTO;
import com.finflow.financeservice.model.Category;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface CategoryMapper {

    @Mapping(target = "archived", expression = "java(category.getArchivedAt() != null)")
    CategoryResponseDTO toResponseDTO(Category category);
}