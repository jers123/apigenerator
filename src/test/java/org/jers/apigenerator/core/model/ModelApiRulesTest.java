package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

class ModelApiRulesTest {

	/** Sin operaciones, paginado ni búsquedas. */
	private static final EntityApi NONE = new EntityApi(Set.of(), null, List.of());

	private static Attribute attribute(final String id, final String name, final ScalarType type,
									   final boolean required, final boolean unique, final AttributeAccess access,
									   final FilterMode filter) {
		return new Attribute(id, name, null, AttributeType.of(type), required, unique, null, null, access, filter);
	}

	private static Attribute plain(final String id, final String name, final ScalarType type) {
		return attribute(id, name, type, false, false, null, null);
	}

	private static Entity entity(final String id, final String name, final String superclassId,
								 final List<Attribute> attributes, final List<Relation> relations,
								 final EntityApi api) {
		return new Entity(id, name, null, null, null, superclassId, attributes, relations, api);
	}

	private static Relation relation(final String id, final String name, final String target,
									 final Cardinality cardinality, final String inverse) {
		return new Relation(id, name, target, cardinality, false, inverse, null, null, true);
	}

	private static List<ModelIssue> check(final Entity... entities) {
		return ModelApiRules.check(new DomainModel(null, null, List.of(entities)));
	}

	@Test
	void aModelWithTheDefaultApiHasNoIssues() {
		Entity client = entity("e-1", "Cliente", null, List.of(plain("a-1", "nombre", ScalarType.STRING)), List.of(),
				null);

		assertThat(check(client)).isEmpty();
	}

	@Test
	void anEntityWithoutOperationsIsGeneratedWithoutController() {
		List<ModelIssue> issues = check(entity("e-1", "Cliente", null, List.of(), List.of(), NONE));

		assertThat(issues).extracting(ModelIssue::severity, ModelIssue::elementId, ModelIssue::message)
				.containsExactly(tuple(IssueSeverity.WARNING, "e-1",
						"No expone ninguna operación: se genera sin controlador"));
	}

	@Test
	void aLookupOrAnIncomingSubresourceStillNeedsAController() {
		Attribute email = attribute("a-1", "email", ScalarType.STRING, true, true, null, null);
		Entity withLookup = entity("e-1", "Cliente", null, List.of(email), List.of(),
				new EntityApi(Set.of(), null, List.of("a-1")));
		Entity target = entity("e-2", "Pais", null, List.of(), List.of(), NONE);
		Entity order = entity("e-3", "Pedido", null, List.of(), List.of(relation("r-1", "pais", "e-2",
				Cardinality.MANY_TO_ONE, "pedidos")), null);

		assertThat(check(withLookup, target, order)).isEmpty();
	}

	@Test
	void aPagedListingWithoutListingWarns() {
		EntityApi api = new EntityApi(Set.of(ApiOperation.GET), ListingMode.PAGED, null);

		assertThat(check(entity("e-1", "Cliente", null, List.of(), List.of(), api)))
				.extracting(ModelIssue::severity, ModelIssue::message)
				.containsExactly(tuple(IssueSeverity.WARNING, "El listado paginado no se usa: «Listar» está apagado"));
	}

	@Test
	void aLookupMayUseAnInheritedUniqueAttributeButMustExist() {
		Superclass base = new Superclass("s-1", "Base", null, List.of(attribute("a-codigo", "codigo",
				ScalarType.STRING, true, true, null, null)));
		Entity client = entity("e-1", "Cliente", "s-1", List.of(), List.of(),
				new EntityApi(null, null, List.of("a-codigo", "a-nada")));

		List<ModelIssue> issues = ModelApiRules.check(new DomainModel(null, null, List.of(base), List.of(client)));

		assertThat(issues).extracting(ModelIssue::elementId, ModelIssue::message)
				.containsExactly(tuple("e-1", "Una búsqueda apunta a un atributo que no existe en la entidad ni en "
						+ "sus superclases: quítela"));
	}

	@Test
	void aLookupNeedsAUniqueAttributeThatIsReturned() {
		Attribute name = plain("a-1", "nombre", ScalarType.STRING);
		Attribute password = attribute("a-2", "clave", ScalarType.STRING, true, true, AttributeAccess.WRITE_ONLY, null);
		Entity client = entity("e-1", "Cliente", null, List.of(name, password), List.of(),
				new EntityApi(null, null, List.of("a-1", "a-2")));

		assertThat(check(client)).extracting(ModelIssue::elementId, ModelIssue::location, ModelIssue::message)
				.containsExactly(
						tuple("e-1", "Cliente › nombre", "Solo un atributo único puede tener búsqueda propia: "
								+ "márquelo como «Único» o quite la búsqueda"),
						tuple("e-1", "Cliente › clave", "No se puede buscar por un atributo de solo escritura"));
	}

	@Test
	void eachFilterMustFitTheTypeOfItsAttribute() {
		Entity product = entity("e-1", "Producto", null, List.of(
						attribute("a-1", "nombre", ScalarType.STRING, false, false, null, FilterMode.RANGE),
						attribute("a-2", "foto", ScalarType.BYTES, false, false, null, FilterMode.EQUALS),
						attribute("a-3", "precio", ScalarType.BIG_DECIMAL, false, false, null, FilterMode.RANGE),
						attribute("a-4", "activo", ScalarType.BOOLEAN, false, false, null, FilterMode.EQUALS)),
				List.of(), null);

		assertThat(check(product)).extracting(ModelIssue::elementId, ModelIssue::message)
				.containsExactly(
						tuple("a-1", "El filtro «rango» no aplica a String: use sin filtro o contiene"),
						tuple("a-2", "El filtro «igualdad» no aplica a byte[]: use sin filtro"));
	}

	@Test
	void anEnumFiltersByEquals() {
		Attribute state = new Attribute("a-1", "estado", null, new AttributeType(null, "n-1"), false, false, null,
				null, null, FilterMode.CONTAINS);

		assertThat(check(entity("e-1", "Pedido", null, List.of(state), List.of(), null)))
				.extracting(ModelIssue::message)
				.containsExactly("El filtro «contiene» no aplica a un enum: use sin filtro o igualdad");
	}

	@Test
	void aRequiredAttributeCannotBeReadOnlyNorAWriteOnlyOneFilter() {
		Entity client = entity("e-1", "Cliente", null, List.of(
						attribute("a-1", "codigo", ScalarType.STRING, true, false, AttributeAccess.READ_ONLY, null),
						attribute("a-2", "clave", ScalarType.STRING, false, false, AttributeAccess.WRITE_ONLY,
								FilterMode.CONTAINS)),
				List.of(), null);

		assertThat(check(client)).extracting(ModelIssue::elementId, ModelIssue::message)
				.containsExactly(
						tuple("a-1", "Un atributo obligatorio no puede ser de solo lectura: no se recibiría al crear"),
						tuple("a-2", "Un atributo de solo escritura no puede filtrar el listado"));
	}

	@Test
	void superclassAttributesFollowTheSameRules() {
		Superclass base = new Superclass("s-1", "Base", null, List.of(attribute("a-1", "codigo", ScalarType.UUID,
				false, false, null, FilterMode.RANGE)));
		Entity client = entity("e-1", "Cliente", "s-1", List.of(), List.of(), null);

		assertThat(ModelApiRules.check(new DomainModel(null, null, List.of(base), List.of(client))))
				.extracting(ModelIssue::elementId, ModelIssue::location)
				.containsExactly(tuple("a-1", "Base › codigo"));
	}

	@Test
	void aFilterWithoutListingWarns() {
		EntityApi noList = new EntityApi(Set.of(ApiOperation.GET), null, null);
		Entity client = entity("e-1", "Cliente", null, List.of(attribute("a-1", "nombre", ScalarType.STRING,
				false, false, null, FilterMode.CONTAINS)), List.of(), noList);

		assertThat(check(client)).extracting(ModelIssue::severity, ModelIssue::elementId, ModelIssue::message)
				.containsExactly(tuple(IssueSeverity.WARNING, "a-1",
						"Filtra el listado, pero «Listar» está apagado: el filtro no se usa"));
	}

	@Test
	void aSubresourceFitsOneToManyAndManyToOneWithInverse() {
		Entity client = entity("e-1", "Cliente", null, List.of(), List.of(
				relation("r-1", "pedidos", "e-2", Cardinality.ONE_TO_MANY, null),
				relation("r-2", "pais", "e-3", Cardinality.MANY_TO_ONE, "clientes"),
				relation("r-3", "region", "e-3", Cardinality.MANY_TO_ONE, null),
				relation("r-4", "perfil", "e-3", Cardinality.ONE_TO_ONE, null),
				relation("r-5", "grupos", "e-3", Cardinality.MANY_TO_MANY, null)), null);
		Entity order = entity("e-2", "Pedido", null, List.of(), List.of(), null);
		Entity country = entity("e-3", "Pais", null, List.of(), List.of(), null);

		assertThat(check(client, order, country)).extracting(ModelIssue::elementId, ModelIssue::message)
				.containsExactly(
						tuple("r-3", "El sub‑recurso de una relación N‑1 necesita nombre inverso: la ruta del "
								+ "destino usa ese nombre"),
						tuple("r-4", "El sub‑recurso solo aplica a relaciones 1‑N y N‑1, no a "
								+ Cardinality.ONE_TO_ONE.getLabel()),
						tuple("r-5", "El sub‑recurso solo aplica a relaciones 1‑N y N‑1, no a "
								+ Cardinality.MANY_TO_MANY.getLabel()));
	}
}