package org.jers.apigenerator.core.diagram;

import org.jers.apigenerator.core.database.DatabaseEngine;
import org.jers.apigenerator.core.database.SqlType;
import org.jers.apigenerator.core.model.Attribute;
import org.jers.apigenerator.core.model.AttributeType;
import org.jers.apigenerator.core.model.Cardinality;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.Entity;
import org.jers.apigenerator.core.model.EnumValue;
import org.jers.apigenerator.core.model.IdGeneration;
import org.jers.apigenerator.core.model.IdPlacement;
import org.jers.apigenerator.core.model.IdSettings;
import org.jers.apigenerator.core.model.ModelEnum;
import org.jers.apigenerator.core.model.Relation;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.testsupport.InMemoryDatabaseEngineRepository;
import org.jers.apigenerator.testsupport.TestModels;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ErDiagramRendererTest {

	private static final ErDiagramRenderer RENDERER = new ErDiagramRenderer();

	/** PostgreSQL con los tipos ANSI. */
	private static final DatabaseEngine ENGINE = InMemoryDatabaseEngineRepository.postgresql();

	private static String render(final DomainModel model) {
		return RENDERER.render(model, ENGINE).source();
	}

	/** Entidad con un atributo opcional "nombre" y las relaciones dadas. */
	private static Entity entity(final String id, final String name, final Relation... relations) {
		return new Entity(id, name, null, null, null,
				List.of(TestModels.attribute(id + "-nombre", "nombre", ScalarType.STRING, false)), List.of(relations));
	}

	private static Relation relation(final String id, final String name, final String target,
									 final Cardinality cardinality, final boolean required, final String inverse) {
		return new Relation(id, name, target, cardinality, required, inverse, null, null);
	}

	private static DomainModel model(final Entity... entities) {
		return new DomainModel(null, null, List.of(entities));
	}

	/** Pedido con un estado obligatorio que usa el enum dado. */
	private static Entity orderWithStatus(final String enumId) {
		return new Entity("e-pedido", "Pedido", null, null, null, List.of(
				new Attribute("a-estado", "estado", null, new AttributeType(null, enumId), true, false, null)),
				List.of());
	}

	@Test
	void tablesHaveTheIdTheAttributesWithTheEngineTypesAndTheForeignKeys() {
		assertThat(render(TestModels.clientsAndOrders()))
				.startsWith("erDiagram\n")
				.contains("    cliente {\n",
						"        bigint id PK \"NOT NULL\"\n",
						"        varchar(255) nombre \"NOT NULL\"\n",
						"        varchar(255) email\n",
						"    pedido {\n",
						"        date fecha \"NOT NULL\"\n",
						"        numeric(38_2) total \"numeric(38,2), NOT NULL\"\n",
						"        bigint cliente_id FK \"NOT NULL\"\n");
	}

	@Test
	void aRequiredManyToOneIsDrawnFromTheOneSideWithADottedLine() {
		assertThat(render(TestModels.clientsAndOrders())).contains("    cliente ||..o{ pedido : \"cliente\"\n");
	}

	@Test
	void superclassesAreFlattenedIntoEveryTableAndHaveNoTableOfTheirOwn() {
		assertThat(render(TestModels.inheritance()))
				.contains("    factura {\n",
						"        timestamp_with_time_zone created_at \"timestamp with time zone, NOT NULL\"\n",
						"        timestamp_with_time_zone updated_at \"timestamp with time zone\"\n",
						"        boolean activo \"NOT NULL\"\n",
						"        varchar(255) numero \"NOT NULL\"\n",
						"    nota_credito {\n",
						"    cliente {\n")
				.doesNotContain("auditable {", "documento {");
	}

	@Test
	void aManyToManyHasItsJoinTableWithBothKeys() {
		Entity client = entity("e-cliente", "Cliente",
				relation("r-fav", "favoritos", "e-producto", Cardinality.MANY_TO_MANY, false, null));

		assertThat(render(model(client, entity("e-producto", "Producto"))))
				.contains("    cliente_producto {\n",
						"        bigint cliente_id PK,FK \"NOT NULL\"\n",
						"        bigint producto_id PK,FK \"NOT NULL\"\n",
						"    cliente ||--o{ cliente_producto : \"favoritos\"\n",
						"    producto ||--o{ cliente_producto : \"favoritos\"\n");
	}

	@Test
	void aOneToManyPutsAnOptionalForeignKeyInTheTargetTable() {
		Entity client = entity("e-cliente", "Cliente",
				relation("r-pedidos", "pedidos", "e-pedido", Cardinality.ONE_TO_MANY, false, null));

		assertThat(render(model(client, entity("e-pedido", "Pedido"))))
				.contains("        bigint cliente_id FK\n", "    cliente |o..o{ pedido : \"pedidos\"\n");
	}

	@Test
	void anOptionalOneToOneIsUniqueAndOptionalOnBothSides() {
		Entity order = entity("e-pedido", "Pedido",
				relation("r-factura", "factura", "e-factura", Cardinality.ONE_TO_ONE, false, null));

		assertThat(render(model(order, entity("e-factura", "Factura"))))
				.contains("        bigint factura_id FK,UK\n", "    factura |o..o| pedido : \"factura\"\n");
	}

	@Test
	void theTypesComeFromTheChosenEngine() {
		DatabaseEngine engine = ENGINE.withColumnTypes(Map.of(ScalarType.STRING, "text", ScalarType.LONG, "int8"));

		assertThat(RENDERER.render(TestModels.clientsAndOrders(), engine).source())
				.contains("        int8 id PK \"NOT NULL\"\n",
						"        text nombre \"NOT NULL\"\n",
						"        int8 cliente_id FK");
	}

	@Test
	void theChosenSqlTypesOfTheIdAndTheAttributesAreUsed() {
		List<SqlType> types = new ArrayList<>(ENGINE.sqlTypes());
		types.add(SqlType.alternativeOf(ScalarType.STRING, "text"));
		types.add(SqlType.alternativeOf(ScalarType.LONG, "int8"));
		DatabaseEngine engine = ENGINE.withSqlTypes(types);
		Entity client = new Entity("e-cliente", "Cliente", null, null, null, List.of(
				new Attribute("a-nombre", "nombre", null, AttributeType.of(ScalarType.STRING), true, false, null,
						"text"),
				new Attribute("a-email", "email", null, AttributeType.of(ScalarType.STRING), false, false, null,
						"citext")), List.of());
		DomainModel model = new DomainModel(
				new IdSettings(ScalarType.LONG, IdGeneration.IDENTITY, IdPlacement.ENTITY, "int8"), null,
				List.of(client));

		assertThat(RENDERER.render(model, engine).source())
				.as("un tipo que el motor no tiene se dibuja con el predeterminado")
				.contains("        int8 id PK \"NOT NULL\"\n",
						"        text nombre \"NOT NULL\"\n",
						"        varchar(255) email\n");
	}

	@Test
	void anEnumIsATextColumnAsLongAsItsLongestValue() {
		DatabaseEngine engine = ENGINE.withColumnTypes(Map.of(ScalarType.STRING, "nvarchar({length})"));
		ModelEnum status = new ModelEnum("n-estado", "EstadoPedido", List.of(
				new EnumValue("v-1", "PENDIENTE", null),
				new EnumValue("v-2", "CANCELADO_CLIENTE", null)));
		DomainModel model = new DomainModel(null, null, List.of(), List.of(orderWithStatus("n-estado")),
				List.of(status));

		assertThat(RENDERER.render(model, engine).source())
				.contains("        nvarchar(17) estado \"NOT NULL\"\n")
				.doesNotContain("estado_pedido {");
	}

	@Test
	void anEnumThatDoesNotExistUsesTheDefaultTextLength() {
		DatabaseEngine engine = ENGINE.withColumnTypes(Map.of(ScalarType.STRING, "nvarchar({length})"));

		assertThat(RENDERER.render(model(orderWithStatus("n-nada")), engine).source())
				.contains("        nvarchar(255) estado \"NOT NULL\"\n");
	}

	@Test
	void brokenPartsAreLeftOut() {
		Entity unnamed = new Entity("e-x", "", null, null, null, List.of(), List.of());
		Entity order = entity("e-pedido", "Pedido",
				relation("r-1", "cliente", "e-nada", Cardinality.MANY_TO_ONE, false, null));

		Diagram diagram = RENDERER.render(model(unnamed, order), ENGINE);

		assertThat(diagram.source()).contains("    pedido {\n").doesNotContain("cliente_id", "..o{");
		assertThat(diagram.nodes()).containsExactly(new DiagramNode("pedido", "e-pedido"));
	}

	@Test
	void everyTableIsLinkedToItsElement() {
		assertThat(RENDERER.render(TestModels.clientsAndOrders(), ENGINE).nodes())
				.containsExactly(new DiagramNode("cliente", "e-cliente"), new DiagramNode("pedido", "e-pedido"));
	}
}