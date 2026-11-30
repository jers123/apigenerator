package org.jers.apigenerator.core.diagram;

import org.jers.apigenerator.core.model.Cardinality;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.Entity;
import org.jers.apigenerator.core.model.Relation;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.testsupport.TestModels;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ClassDiagramRendererTest {

	private static final ClassDiagramRenderer RENDERER = new ClassDiagramRenderer();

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

	private static DomainModel model(final Entity... entities) {
		return new DomainModel(null, null, List.of(entities));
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
	}
}