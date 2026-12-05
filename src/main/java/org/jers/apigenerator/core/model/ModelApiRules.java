package org.jers.apigenerator.core.model;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Reglas de la API REST de las entidades: operaciones, búsquedas por
 * atributo único, filtros del listado, visibilidad de los atributos y
 * sub‑recursos. Al final agrega las del DTO de error, que revisa
 * {@link ErrorResponseRules}. Las usa {@link ModelValidator}; no tiene estado.
 *
 * <p>Un sub‑recurso lista el lado «muchos» desde el lado «uno»: en una 1‑N
 * va en la entidad que la declara, con el nombre de la relación; en una N‑1
 * va en el destino, con el nombre inverso, que por eso es obligatorio.</p>
 */
final class ModelApiRules {

	/** Separador de la ubicación legible. */
	private static final String ARROW = " › ";

	/** Nombre legible de cada modo de filtro, para los mensajes. */
	private static final Map<FilterMode, String> FILTER_LABELS = Map.of(
			FilterMode.NONE, "sin filtro",
			FilterMode.EQUALS, "igualdad",
			FilterMode.CONTAINS, "contiene",
			FilterMode.RANGE, "rango");

	/** Constructor privado: clase de utilidades sin estado. */
	private ModelApiRules() {
	}

	/**
	 * Revisa la API de todo el modelo y su DTO de error.
	 *
	 * @param model modelo
	 * @return problemas encontrados, en el orden del modelo y luego los del DTO de error
	 */
	static List<ModelIssue> check(final DomainModel model) {
		List<ModelIssue> issues = new ArrayList<>();
		for (Superclass superclass : model.superclasses()) {
			for (Attribute attribute : superclass.attributes()) {
				checkAttribute(attribute, member(label(superclass), attribute.name()), issues);
			}
		}
		for (Entity entity : model.entities()) {
			checkOperations(model, entity, issues);
			for (Attribute attribute : entity.attributes()) {
				String at = member(label(entity), attribute.name());
				checkAttribute(attribute, at, issues);
				if (attribute.filter().active() && !entity.api().exposes(ApiOperation.LIST)) {
					warning(issues, attribute.id(), at, "Filtra el listado, pero «Listar» está apagado: el "
							+ "filtro no se usa");
				}
			}
			checkLookups(model, entity, issues);
			for (Relation relation : entity.relations()) {
				checkSubresource(relation, member(label(entity), relation.name()), issues);
			}
		}
		issues.addAll(ErrorResponseRules.check(model));
		return List.copyOf(issues);
	}

	/**
	 * Revisa las operaciones de una entidad.
	 *
	 * @param model  modelo
	 * @param entity entidad
	 * @param issues donde se anotan los problemas
	 */
	private static void checkOperations(final DomainModel model, final Entity entity, final List<ModelIssue> issues) {
		EntityApi api = entity.api();
		if (!api.hasOperations() && !hasSubresource(model, entity)) {
			warning(issues, entity.id(), label(entity), "No expone ninguna operación: se genera sin controlador");
		} else if (api.listing() == ListingMode.PAGED && !api.exposes(ApiOperation.LIST)) {
			warning(issues, entity.id(), label(entity), "El listado paginado no se usa: «Listar» está apagado");
		}
	}

	/**
	 * Indica si una entidad expone algún sub‑recurso: una 1‑N propia o una
	 * N‑1 de otra entidad que la apunta, con el sub‑recurso activado.
	 *
	 * @param model  modelo
	 * @param entity entidad
	 * @return {@code true} si tiene al menos uno
	 */
	private static boolean hasSubresource(final DomainModel model, final Entity entity) {
		boolean own = entity.relations().stream()
				.anyMatch(relation -> relation.subresource() && relation.cardinality() == Cardinality.ONE_TO_MANY);
		boolean incoming = model.entities().stream()
				.flatMap(other -> other.relations().stream())
				.anyMatch(relation -> relation.subresource() && relation.cardinality() == Cardinality.MANY_TO_ONE
						&& relation.targetEntityId().equals(entity.id()));
		return own || incoming;
	}

	/**
	 * Revisa las búsquedas de una entidad: cada una debe apuntar a un
	 * atributo propio o heredado, único y que salga en las respuestas.
	 *
	 * @param model  modelo
	 * @param entity entidad
	 * @param issues donde se anotan los problemas
	 */
	private static void checkLookups(final DomainModel model, final Entity entity, final List<ModelIssue> issues) {
		Map<String, Attribute> available = new LinkedHashMap<>();
		model.lineage(entity.superclassId())
				.forEach(superclass -> superclass.attributes().forEach(a -> available.putIfAbsent(a.id(), a)));
		entity.attributes().forEach(attribute -> available.put(attribute.id(), attribute));
		for (String attributeId : entity.api().lookupAttributeIds()) {
			Attribute attribute = available.get(attributeId);
			if (attribute == null) {
				error(issues, entity.id(), label(entity), "Una búsqueda apunta a un atributo que no existe en la "
						+ "entidad ni en sus superclases: quítela");
				continue;
			}
			String at = member(label(entity), attribute.name());
			if (!attribute.unique()) {
				error(issues, entity.id(), at, "Solo un atributo único puede tener búsqueda propia: márquelo como "
						+ "«Único» o quite la búsqueda");
			}
			if (attribute.access() == AttributeAccess.WRITE_ONLY) {
				error(issues, entity.id(), at, "No se puede buscar por un atributo de solo escritura");
			}
		}
	}

	/**
	 * Revisa el filtro y la visibilidad de un atributo.
	 *
	 * @param attribute atributo
	 * @param location  ubicación legible
	 * @param issues    donde se anotan los problemas
	 */
	private static void checkAttribute(final Attribute attribute, final String location,
									   final List<ModelIssue> issues) {
		Set<FilterMode> allowed = FilterMode.allowedFor(attribute.type());
		if (!allowed.contains(attribute.filter())) {
			error(issues, attribute.id(), location, "El filtro «" + FILTER_LABELS.get(attribute.filter())
					+ "» no aplica a " + typeName(attribute) + ": use "
					+ allowed.stream().map(FILTER_LABELS::get).collect(Collectors.joining(" o ")));
		}
		if (attribute.required() && attribute.access() == AttributeAccess.READ_ONLY) {
			error(issues, attribute.id(), location, "Un atributo obligatorio no puede ser de solo lectura: no se "
					+ "recibiría al crear");
		}
		if (attribute.access() == AttributeAccess.WRITE_ONLY && attribute.filter().active()) {
			error(issues, attribute.id(), location, "Un atributo de solo escritura no puede filtrar el listado");
		}
	}

	/**
	 * Revisa el sub‑recurso de una relación.
	 *
	 * @param relation relación
	 * @param location ubicación legible
	 * @param issues   donde se anotan los problemas
	 */
	private static void checkSubresource(final Relation relation, final String location,
										 final List<ModelIssue> issues) {
		if (!relation.subresource()) {
			return;
		}
		Cardinality cardinality = relation.cardinality();
		if (cardinality == Cardinality.MANY_TO_ONE && !relation.bidirectional()) {
			error(issues, relation.id(), location, "El sub‑recurso de una relación N‑1 necesita nombre inverso: "
					+ "la ruta del destino usa ese nombre");
		} else if (cardinality != Cardinality.MANY_TO_ONE && cardinality != Cardinality.ONE_TO_MANY) {
			error(issues, relation.id(), location, "El sub‑recurso solo aplica a relaciones 1‑N y N‑1, no a "
					+ cardinality.getLabel());
		}
	}

	/**
	 * Nombre legible del tipo de un atributo.
	 *
	 * @param attribute atributo
	 * @return la clase Java, o {@code un enum}
	 */
	private static String typeName(final Attribute attribute) {
		return attribute.type().usesEnum() ? "un enum" : attribute.type().scalar().getJavaType();
	}

	/**
	 * Anota un error.
	 *
	 * @param issues    donde se anota
	 * @param elementId elemento afectado
	 * @param location  ubicación legible
	 * @param message   explicación
	 */
	private static void error(final List<ModelIssue> issues, final String elementId, final String location,
							  final String message) {
		issues.add(new ModelIssue(IssueSeverity.ERROR, elementId, location, message));
	}

	/**
	 * Anota un aviso.
	 *
	 * @param issues    donde se anota
	 * @param elementId elemento afectado
	 * @param location  ubicación legible
	 * @param message   explicación
	 */
	private static void warning(final List<ModelIssue> issues, final String elementId, final String location,
								final String message) {
		issues.add(new ModelIssue(IssueSeverity.WARNING, elementId, location, message));
	}

	/**
	 * Nombre legible de una entidad.
	 *
	 * @param entity entidad
	 * @return su nombre, o un texto que indica que no tiene
	 */
	private static String label(final Entity entity) {
		return entity.name().isEmpty() ? "(entidad sin nombre)" : entity.name();
	}

	/**
	 * Nombre legible de una superclase.
	 *
	 * @param superclass superclase
	 * @return su nombre, o un texto que indica que no tiene
	 */
	private static String label(final Superclass superclass) {
		return superclass.name().isEmpty() ? "(superclase sin nombre)" : superclass.name();
	}

	/**
	 * Ubicación legible de un atributo o relación.
	 *
	 * @param owner nombre legible de la clase
	 * @param name  nombre del atributo o relación
	 * @return por ejemplo {@code Cliente › email}
	 */
	private static String member(final String owner, final String name) {
		return owner + ARROW + (name.isEmpty() ? "(sin nombre)" : name);
	}
}