package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

class EntityRoutesTest {

	private static Attribute unique(final String id, final String name) {
		return new Attribute(id, name, null, AttributeType.of(ScalarType.STRING), true, true, null);
	}

	private static Entity client(final EntityApi api, final List<Relation> relations, final String superclassId) {
		return new Entity("e-cliente", "Cliente", null, null, null, superclassId,
				List.of(unique("a-correo", "correoElectronico")), relations, api);
	}

	private static Relation relation(final String id, final String name, final String target,
									 final Cardinality cardinality, final String inverse, final boolean subresource) {
		return new Relation(id, name, target, cardinality, false, inverse, null, null, subresource);
	}

	@Test
	void aNewEntityExposesItsFiveOperationsInOrder() {
		Entity entity = client(null, List.of(), null);

		assertThat(EntityRoutes.of(new DomainModel(null, null, List.of(entity)), entity))
				.extracting(ApiRoute::httpMethod, ApiRoute::path, ApiRoute::successStatus, ApiRoute::description,
						ApiRoute::sourceId)
				.containsExactly(
						tuple("GET", "/clientes", 200, "Listar", null),
						tuple("GET", "/clientes/{id}", 200, "Obtener por id", null),
						tuple("POST", "/clientes", 201, "Crear", null),
						tuple("PUT", "/clientes/{id}", 200, "Reemplazar", null),
						tuple("DELETE", "/clientes/{id}", 204, "Borrar", null));
	}

	@Test
	void aPagedListingSaysSoAndAWrittenPathIsUsed() {
		Entity entity = new Entity("e-1", "Pais", null, "/paises", null, null, List.of(), List.of(),
				new EntityApi(Set.of(ApiOperation.LIST, ApiOperation.UPDATE), ListingMode.PAGED, null));

		assertThat(EntityRoutes.of(new DomainModel(null, null, List.of(entity)), entity))
				.extracting(ApiRoute::httpMethod, ApiRoute::path, ApiRoute::description)
				.containsExactly(
						tuple("GET", "/paises", "Listar (paginado)"),
						tuple("PATCH", "/paises/{id}", "Actualizar en parte"));
	}

	@Test
	void lookupsUseTheAttributeInKebabCaseAlsoWhenInheritedAndSkipMissingOnes() {
		Superclass base = new Superclass("s-1", "Base", null, List.of(unique("a-codigo", "codigo")));
		EntityApi api = new EntityApi(Set.of(), null, List.of("a-correo", "a-nada", "a-codigo"));
		Entity entity = client(api, List.of(), "s-1");

		assertThat(EntityRoutes.of(new DomainModel(null, null, List.of(base), List.of(entity)), entity))
				.extracting(ApiRoute::path, ApiRoute::description, ApiRoute::sourceId)
				.containsExactly(
						tuple("/clientes/por-correo-electronico/{correoElectronico}", "Buscar por correoElectronico",
								"a-correo"),
						tuple("/clientes/por-codigo/{codigo}", "Buscar por codigo", "a-codigo"));
	}

	@Test
	void subresourcesComeFromOwnOneToManyAndIncomingManyToOneWithInverse() {
		EntityApi none = new EntityApi(Set.of(), null, null);
		Entity clientEntity = client(none, List.of(
				relation("r-1", "facturasPendientes", "e-factura", Cardinality.ONE_TO_MANY, null, true),
				relation("r-2", "notas", "e-factura", Cardinality.ONE_TO_MANY, null, false)), null);
		Entity invoice = new Entity("e-factura", "Factura", null, null, null, List.of(), List.of());
		Entity order = new Entity("e-pedido", "Pedido", null, null, null, null, List.of(), List.of(
				relation("r-3", "cliente", "e-cliente", Cardinality.MANY_TO_ONE, "pedidos", true),
				relation("r-4", "vendedor", "e-cliente", Cardinality.MANY_TO_ONE, null, true)), null);

		List<ApiRoute> routes = EntityRoutes.of(new DomainModel(null, null, List.of(clientEntity, invoice, order)),
				clientEntity);

		assertThat(routes).extracting(ApiRoute::httpMethod, ApiRoute::path, ApiRoute::description,
						ApiRoute::sourceId)
				.containsExactly(
						tuple("GET", "/clientes/{id}/facturas-pendientes", "Listar facturasPendientes", "r-1"),
						tuple("GET", "/clientes/{id}/pedidos", "Listar pedidos", "r-3"));
	}

	@Test
	void anEntityWithoutOperationsHasNoRoutes() {
		Entity entity = client(new EntityApi(Set.of(), null, null), List.of(), null);

		assertThat(EntityRoutes.of(new DomainModel(null, null, List.of(entity)), entity)).isEmpty();
	}
}