package org.jers.apigenerator.infrastructure.model;

import org.jers.apigenerator.core.model.ApiOperation;
import org.jers.apigenerator.core.model.Attribute;
import org.jers.apigenerator.core.model.AttributeAccess;
import org.jers.apigenerator.core.model.AttributeType;
import org.jers.apigenerator.core.model.AttributeConstraints;
import org.jers.apigenerator.core.model.AuditFields;
import org.jers.apigenerator.core.model.Cardinality;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.Entity;
import org.jers.apigenerator.core.model.EntityApi;
import org.jers.apigenerator.core.model.EnumValue;
import org.jers.apigenerator.core.model.ErrorField;
import org.jers.apigenerator.core.model.ErrorFieldKind;
import org.jers.apigenerator.core.model.ErrorHandler;
import org.jers.apigenerator.core.model.ErrorHandlerKind;
import org.jers.apigenerator.core.model.ErrorResponse;
import org.jers.apigenerator.core.model.FilterMode;
import org.jers.apigenerator.core.model.IdGeneration;
import org.jers.apigenerator.core.model.IdPlacement;
import org.jers.apigenerator.core.model.IdSettings;
import org.jers.apigenerator.core.model.ListingMode;
import org.jers.apigenerator.core.model.ModelEnum;
import org.jers.apigenerator.core.model.Relation;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.core.model.Superclass;
import org.jers.apigenerator.core.model.TemporalRule;
import org.jers.apigenerator.testsupport.TestModels;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class DomainModelJsonTest {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    private static DomainModel roundTrip(final DomainModel model) {
        return MAPPER.readValue(MAPPER.writeValueAsString(model), DomainModel.class);
    }

    /** Pedido con un estado enum y el enum con dos valores, uno con etiqueta. */
    private static DomainModel withEnum() {
        ModelEnum status = new ModelEnum("n-estado", "EstadoPedido", List.of(
                new EnumValue("v-1", "PENDIENTE_PAGO", "Pendiente de pago"),
                new EnumValue("v-2", "PAGADO", null)));
        Attribute attribute = new Attribute("a-estado", "estado", null, new AttributeType(null, "n-estado"), true,
                false, null);
        return new DomainModel(null, null, List.of(),
                List.of(new Entity("e-pedido", "Pedido", null, null, null, List.of(attribute), List.of())),
                List.of(status));
    }

    /** Cliente paginado con búsqueda por email, clave de solo escritura y Pedido N‑1 Cliente con sub‑recurso. */
    private static DomainModel withApi() {
        Attribute email = new Attribute("a-email", "email", null, AttributeType.of(ScalarType.STRING), true, true,
                null, null, AttributeAccess.READ_WRITE, FilterMode.CONTAINS);
        Attribute password = new Attribute("a-clave", "clave", null, AttributeType.of(ScalarType.STRING), true,
                false, null, null, AttributeAccess.WRITE_ONLY, null);
        Entity client = new Entity("e-cliente", "Cliente", null, null, null, null, List.of(email, password),
                List.of(), new EntityApi(Set.of(ApiOperation.LIST, ApiOperation.GET, ApiOperation.UPDATE),
                ListingMode.PAGED, List.of("a-email")));
        Relation toClient = new Relation("r-cliente", "cliente", "e-cliente", Cardinality.MANY_TO_ONE, true,
                "pedidos", null, null, true);
        Entity order = new Entity("e-pedido", "Pedido", null, null, null, List.of(), List.of(toClient));
        return new DomainModel(null, null, List.of(client, order));
    }

    /** DTO de error ApiError con fecha OffsetDateTime, un campo propio y una excepción propia; conflicto apagado. */
    private static DomainModel withErrorResponse() {
        ErrorResponse errors = new ErrorResponse("ApiError", "campo", "mensaje",
                List.of(new ErrorField("f-1", "fecha", ErrorFieldKind.TIMESTAMP, ScalarType.OFFSET_DATE_TIME, null),
                        ErrorField.builtIn("f-2", ErrorFieldKind.MESSAGE),
                        new ErrorField("f-3", "codigo", ErrorFieldKind.CUSTOM, ScalarType.STRING, "API-ERR")),
                List.of(new ErrorHandler("h-1", ErrorHandlerKind.CONFLICT, false, null, "Repetido", null),
                        new ErrorHandler("h-2", ErrorHandlerKind.CUSTOM, true, 422, "Saldo insuficiente",
                                "SaldoInsuficienteException")));
        return new DomainModel(null, null, List.of(), List.of(), List.of(), errors);
    }

    @Test
    void aModelWithRelationsSurvivesAWriteAndReadRoundTrip() {
        DomainModel model = TestModels.clientsAndOrders();

        assertThat(roundTrip(model)).isEqualTo(model);
    }

    @Test
    void anInheritanceTreeSurvivesTheRoundTrip() {
        DomainModel model = TestModels.inheritance();

        assertThat(roundTrip(model)).isEqualTo(model);
    }

    @Test
    void idSettingsAuditSuperclassesAndConstraintsSurviveTheRoundTrip() {
        Attribute active = new Attribute("a-activo", "activo", null, AttributeType.of(ScalarType.BOOLEAN), true,
                false, null);
        Attribute birth = new Attribute("a-nac", "fechaNacimiento", "nacimiento",
                AttributeType.of(ScalarType.LOCAL_DATE), false, false,
                new AttributeConstraints(null, null, null, null, null, null, null, false, TemporalRule.PAST));
        Attribute price = new Attribute("a-precio", "precio", null, AttributeType.of(ScalarType.BIG_DECIMAL), true,
                false, new AttributeConstraints(null, null, BigDecimal.ZERO, new BigDecimal("999.99"), 5, 2, null,
                false, null));
        DomainModel model = new DomainModel(
                new IdSettings(ScalarType.UUID, IdGeneration.UUID, IdPlacement.ROOT_SUPERCLASS),
                new AuditFields(true, true),
                List.of(new Superclass("s-1", "Auditable", null, List.of(active))),
                List.of(new Entity("e-1", "Persona", null, null, null, "s-1", List.of(birth, price), List.of())));

        assertThat(roundTrip(model)).isEqualTo(model);
    }

    @Test
    void enumsAndTheirValuesSurviveTheRoundTrip() {
        DomainModel model = withEnum();

        assertThat(roundTrip(model)).isEqualTo(model);
    }

    @Test
    void theApiConfigurationSurvivesTheRoundTrip() {
        DomainModel model = withApi();

        assertThat(roundTrip(model)).isEqualTo(model);
    }

    @Test
    void aCustomErrorResponseSurvivesTheRoundTrip() {
        DomainModel model = withErrorResponse();

        assertThat(roundTrip(model)).isEqualTo(model);
    }

    @Test
    void aModelWithoutTheEnumsPropertyIsReadWithNone() {
        DomainModel model = MAPPER.readValue("{\"entities\": []}", DomainModel.class);

        assertThat(model.enums()).isEmpty();
    }

    @Test
    void aModelFromBeforeTheApiIsReadWithTheDefaults() {
        DomainModel model = MAPPER.readValue("""
                {"entities": [
                  {"id": "e-1", "name": "Cliente",
                   "attributes": [{"id": "a-1", "name": "nombre", "type": {"scalar": "STRING"},
                                   "required": false, "unique": false}],
                   "relations": [{"id": "r-1", "name": "padre", "targetEntityId": "e-1",
                                  "cardinality": "MANY_TO_ONE", "required": false}]}]}
                """, DomainModel.class);

        Entity entity = model.entities().getFirst();
        assertThat(entity.api()).isEqualTo(EntityApi.defaults());
        assertThat(entity.attributes().getFirst().access()).isEqualTo(AttributeAccess.READ_WRITE);
        assertThat(entity.attributes().getFirst().filter()).isEqualTo(FilterMode.NONE);
        assertThat(entity.relations().getFirst().subresource()).isFalse();
        assertThat(model.errorResponse()).isEqualTo(ErrorResponse.defaults());
    }

    @Test
    void theJsonHasNoExtraPropertiesFromHelperMethods() {
        String json = MAPPER.writeValueAsString(TestModels.inheritance());
        String withEnum = MAPPER.writeValueAsString(withEnum());
        String withApi = MAPPER.writeValueAsString(withApi());
        String withErrors = MAPPER.writeValueAsString(withErrorResponse());

        assertThat(json).doesNotContain("\"bidirectional\"", "\"usesEnum\"", "\"hasAny\"", "\"any\"",
                "\"lineage\"");
        assertThat(withEnum).contains("\"enums\"", "\"label\":\"Pendiente de pago\"")
                .doesNotContain("\"effectiveLabel\"", "\"longestValueLength\"");
        assertThat(withApi).contains("\"api\"", "\"listing\":\"PAGED\"", "\"access\":\"WRITE_ONLY\"",
                        "\"filter\":\"CONTAINS\"", "\"subresource\":true")
                .doesNotContain("\"hasOperations\"", "\"active\"", "\"targetsOne\"", "\"inRequest\"");
        assertThat(withErrors).contains("\"errorResponse\"", "\"className\":\"ApiError\"",
                        "\"exceptionClass\":\"SaldoInsuficienteException\"", "\"fixedValue\":\"API-ERR\"")
                .doesNotContain("\"builtIn\"", "\"optional\"", "\"placeholders\"", "\"allowedTypes\"");
    }
}