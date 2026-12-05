package org.jers.apigenerator.core.diagram;

import org.jers.apigenerator.core.model.Attribute;
import org.jers.apigenerator.core.model.AttributeType;
import org.jers.apigenerator.core.model.Cardinality;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.Entity;
import org.jers.apigenerator.core.model.EnumValue;
import org.jers.apigenerator.core.model.ModelEnum;
import org.jers.apigenerator.core.model.Relation;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.core.model.Superclass;
import org.jers.apigenerator.testsupport.TestModels;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ClassDiagramRendererTest {

	private static final ClassDiagramRenderer RENDERER = new ClassDiagramRenderer();

	/** Enum «EstadoPedido» con dos valores. */
	private static final ModelEnum STATUS = new ModelEnum("n-estado", "EstadoPedido", List.of(
			new EnumValue("v-1", "PENDIENTE", "Pendiente de pago"),
			new EnumValue("v-2", "PAGADO", null)));

	private static String render(final DomainModel model) {
		return RENDERER.render(model).source();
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

	private static Attribute enumAttribute(final String id, final String name, final String enumId) {
		return new Attribute(id, name, null, new AttributeType(null, enumId), false, false, null);
	}

	private static DomainModel model(final Entity... entities) {
		return new DomainModel(null, null, List.of(entities));
	}

	/** Pedido con dos atributos del mismo enum y uno de un enum que no existe. */
	private static DomainModel withEnums(final ModelEnum... enums) {
		Entity order = new Entity("e-pedido", "Pedido", null, null, null, List.of(
				enumAttribute("a-1", "estado", "n-estado"),
				enumAttribute("a-2", "estadoAnterior", "n-estado"),
				enumAttribute("a-3", "prioridad", "n-nada")), List.of());
		return new DomainModel(null, null, List.of(), List.of(order), List.of(enums));
	}

	@Test
	void membersUseTheUmlNotationNameColonType() {
		assertThat(render(TestModels.clientsAndOrders()))
				.startsWith("classDiagram\n")
				.contains("    class Cliente {\n",
						"        <<Entity>>\n",
						"        -id : Long\n",
						"        -nombre : String\n",
						"        -pedidos : List~Pedido~\n",
						"    class Pedido {\n",
						"        -total : BigDecimal\n",
						"        -cliente : Cliente\n")
				.doesNotContain("-String nombre", "-Long id");
	}

	@Test
	void aBidirectionalRelationIsOneLineWithBothNamesAndMultiplicities() {
		assertThat(render(TestModels.clientsAndOrders()))
				.contains("    Pedido \"*\" -- \"1\" Cliente : cliente / pedidos\n");
	}

	@Test
	void superclassesShowTheInheritanceTreeAndCarryTheIdAndAuditWhenTheyGoInTheRoot() {
		String diagram = render(TestModels.inheritance());

		assertThat(diagram)
				.contains("    class Auditable {\n",
						"        <<MappedSuperclass>>\n",
						"        -createdAt : Instant\n",
						"        -updatedAt : Instant\n",
						"    Auditable <|-- Documento\n",
						"    Documento <|-- Factura\n",
						"    Documento <|-- NotaCredito\n",
						"    Auditable <|-- Cliente\n");
		assertThat(diagram.split("-id : Long", -1)).hasSize(2);
	}

	@Test
	void aUnidirectionalRelationIsAnArrowWithItsMultiplicities() {
		Entity order = entity("e-pedido", "Pedido",
				relation("r-factura", "factura", "e-factura", Cardinality.ONE_TO_ONE, false, null));
		Entity client = entity("e-cliente", "Cliente",
				relation("r-fav", "favoritos", "e-producto", Cardinality.MANY_TO_MANY, false, null));

		assertThat(render(model(order, entity("e-factura", "Factura"), client, entity("e-producto", "Producto"))))
				.contains("    Pedido \"0..1\" --> \"0..1\" Factura : factura\n",
						"    Cliente \"*\" --> \"*\" Producto : favoritos\n",
						"        -favoritos : List~Producto~\n",
						"        -factura : Factura\n");
	}

	@Test
	void anEnumIsAnEnumerationWithItsValues() {
		assertThat(render(withEnums(STATUS)))
				.contains("    class EstadoPedido {\n",
						"        <<enumeration>>\n",
						"        PENDIENTE\n",
						"        PAGADO\n")
				.doesNotContain("Pendiente de pago");
	}

	@Test
	void anEnumAttributeHasTheEnumAsTypeAndItsClassDependsOnItOnce() {
		String diagram = render(withEnums(STATUS));

		assertThat(diagram)
				.contains("        -estado : EstadoPedido\n",
						"        -estadoAnterior : EstadoPedido\n",
						"        -prioridad : Enum\n",
						"    Pedido ..> EstadoPedido\n");
		assertThat(diagram.split("Pedido \\.\\.> EstadoPedido", -1)).hasSize(2);
	}

	@Test
	void aSuperclassThatUsesAnEnumAlsoDependsOnIt() {
		Superclass document = new Superclass("s-doc", "Documento", null,
				List.of(enumAttribute("a-1", "estado", "n-estado")));
		Entity invoice = new Entity("e-factura", "Factura", null, null, null, "s-doc",
				List.of(TestModels.attribute("a-2", "numero", ScalarType.STRING, true)), List.of());

		assertThat(render(new DomainModel(null, null, List.of(document), List.of(invoice), List.of(STATUS))))
				.contains("    Documento ..> EstadoPedido\n")
				.doesNotContain("Factura ..> EstadoPedido");
	}

	@Test
	void anUnnamedEnumIsLeftOutAndItsAttributesShowEnum() {
		ModelEnum unnamed = new ModelEnum("n-estado", "", List.of(new EnumValue("v-1", "PENDIENTE", null)));

		Diagram diagram = RENDERER.render(withEnums(unnamed));

		assertThat(diagram.source()).contains("        -estado : Enum\n").doesNotContain("<<enumeration>>", "..>");
		assertThat(diagram.nodes()).extracting(DiagramNode::elementId).containsExactly("e-pedido");
	}

	@Test
	void brokenPartsAreLeftOut() {
		Entity unnamed = new Entity("e-x", "", null, null, null, List.of(), List.of());
		Entity order = entity("e-pedido", "Pedido",
				relation("r-1", "cliente", "e-nada", Cardinality.MANY_TO_ONE, false, null));

		Diagram diagram = RENDERER.render(model(unnamed, order));

		assertThat(diagram.source()).doesNotContain("-->", "-cliente : ");
		assertThat(diagram.nodes()).containsExactly(new DiagramNode("Pedido", "e-pedido"));
	}

	@Test
	void everyClassIsLinkedToItsElement() {
		assertThat(RENDERER.render(TestModels.inheritance()).nodes())
				.contains(new DiagramNode("Auditable", "s-auditable"), new DiagramNode("Factura", "e-factura"));
		assertThat(RENDERER.render(withEnums(STATUS)).nodes())
				.contains(new DiagramNode("EstadoPedido", "n-estado"));
	}
}