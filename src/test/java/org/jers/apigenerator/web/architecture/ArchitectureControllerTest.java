package org.jers.apigenerator.web.architecture;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ArchitectureController.class)
class ArchitectureControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    @DisplayName("Lista los 7 estilos en orden, indicando cuáles admiten varios módulos")
    void listsStyles() throws Exception {
        mockMvc.perform(get("/api/v1/architectures"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.styles[*].id", contains("LAYERED", "PACKAGE_BY_FEATURE", "HEXAGONAL",
                        "ONION", "CLEAN", "VERTICAL_SLICE", "MODULITH")))
                .andExpect(jsonPath("$.styles[?(@.id == 'VERTICAL_SLICE')].multiModule", contains(false)))
                .andExpect(jsonPath("$.styles[?(@.id == 'HEXAGONAL')].multiModule", contains(true)))
                .andExpect(jsonPath("$.layouts[*].id", contains("SINGLE_MODULE", "MULTI_MODULE")));
    }

    @Test
    @DisplayName("Trae todos los patrones, incluso los que no se pueden elegir, con compatibilidad y motivo")
    void patternsCarryCompatibilityAndReason() throws Exception {
        mockMvc.perform(get("/api/v1/architectures"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.patterns[?(@.id == 'CQRS')].compatibility.LAYERED", contains("CONTRAINDICATED")))
                .andExpect(jsonPath("$.patterns[?(@.id == 'CQRS')].compatibility.VERTICAL_SLICE", contains("NATIVE")))
                .andExpect(jsonPath("$.patterns[?(@.id == 'CQRS')].reason", contains(containsString("único modelo"))))
                .andExpect(jsonPath("$.patterns[?(@.id == 'API_GATEWAY')].compatibility.HEXAGONAL",
                        contains("NOT_APPLICABLE")))
                .andExpect(jsonPath("$.patterns[?(@.id == 'STRATEGY')].familyLabel",
                        contains("De comportamiento (GoF)")))
                .andExpect(jsonPath("$.patterns[?(@.id == 'VALUE_OBJECT')].compatibility.HEXAGONAL",
                        contains("NATIVE")));
    }

    @Test
    @DisplayName("Trae las 6 combinaciones canónicas con su estilo y sus patrones opcionales")
    void listsCanonicalCombinations() throws Exception {
        mockMvc.perform(get("/api/v1/architectures"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.combinations[*].id", contains("CRUD_ENTERPRISE", "CRUD_COHESIVE",
                        "PROTECTED_DOMAIN", "USE_CASES_WITH_BUS", "AUTONOMOUS_SLICES", "MODULAR_MONOLITH")))
                .andExpect(jsonPath("$.combinations[?(@.id == 'USE_CASES_WITH_BUS')].style", contains("CLEAN")))
                .andExpect(jsonPath("$.combinations[3].patterns", contains("CQRS", "CHAIN_OF_RESPONSIBILITY",
                        "MEDIATOR", "STRATEGY")))
                .andExpect(jsonPath("$.combinations[0].formula", containsString("Capas")));
    }

    @Test
    @DisplayName("Trae las combinaciones tóxicas con sus patrones, el problema y qué hacer")
    void listsToxicCombinations() throws Exception {
        mockMvc.perform(get("/api/v1/architectures"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.toxicCombinations", hasSize(3)))
                .andExpect(jsonPath("$.toxicCombinations[0].id").value("PERSISTENCE_LASAGNA"))
                .andExpect(jsonPath("$.toxicCombinations[0].patterns", contains("SERVICE_LAYER", "REPOSITORY",
                        "SPRING_DATA_REPOSITORY", "FACADE")))
                .andExpect(jsonPath("$.toxicCombinations[1].remedy", containsString("un solo modelo")));
    }
}