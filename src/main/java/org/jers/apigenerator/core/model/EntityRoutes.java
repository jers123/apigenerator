package org.jers.apigenerator.core.model;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Calcula las rutas que expondrá la API de una entidad: sus operaciones, sus
 * búsquedas por atributo único y sus sub‑recursos. Es tolerante: omite las
 * búsquedas y sub‑recursos inválidos, que informa el validador. No tiene estado.
 */
public final class EntityRoutes {

	/** Método de las búsquedas y sub‑recursos. */
	private static final String GET = "GET";

	/** Código de las búsquedas y sub‑recursos. */
	private static final int OK = 200;

	/** Prefijo del segmento de una búsqueda. */
	private static final String LOOKUP_PREFIX = "/por-";

	/** Segmento del id de un sub‑recurso. */
	private static final String ID_SEGMENT = "/{id}/";

	/** Constructor privado: clase de utilidades sin estado. */
	private EntityRoutes() {
	}

	/**
	 * Rutas de una entidad.
	 *
	 * @param model  modelo, para los atributos heredados y los sub‑recursos que llegan
	 * @param entity entidad
	 * @return las operaciones activadas en el orden del enum; luego las
	 *         búsquedas, en su orden; luego los sub‑recursos 1‑N propios y los
	 *         N‑1 que le llegan, en el orden del modelo
	 * @throws NullPointerException si falta el modelo o la entidad
	 */
	public static List<ApiRoute> of(final DomainModel model, final Entity entity) {
		Objects.requireNonNull(model, "model es obligatorio");
		Objects.requireNonNull(entity, "entity es obligatoria");
		String base = entity.effectiveResourcePath();
		EntityApi api = entity.api();
		List<ApiRoute> routes = new ArrayList<>();
		for (ApiOperation operation : api.operations()) {
			String description = operation == ApiOperation.LIST && api.listing() == ListingMode.PAGED
					? operation.getLabel() + " (paginado)"
					: operation.getLabel();
			routes.add(new ApiRoute(operation.getHttpMethod(), base + operation.getPathSuffix(),
					operation.getSuccessStatus(), description, null));
		}
		Map<String, Attribute> attributes = attributesOf(model, entity);
		for (String attributeId : api.lookupAttributeIds()) {
			Attribute attribute = attributes.get(attributeId);
			if (attribute != null) {
				routes.add(new ApiRoute(GET, base + LOOKUP_PREFIX + ModelNaming.kebabCase(attribute.name()) + "/{"
						+ attribute.name() + "}", OK, "Buscar por " + attribute.name(), attribute.id()));
			}
		}
		for (Relation relation : entity.relations()) {
			if (relation.subresource() && relation.cardinality() == Cardinality.ONE_TO_MANY) {
				routes.add(subresource(base, relation.name(), relation.id()));
			}
		}
		for (Entity other : model.entities()) {
			for (Relation relation : other.relations()) {
				if (relation.subresource() && relation.cardinality() == Cardinality.MANY_TO_ONE
						&& relation.bidirectional() && relation.targetEntityId().equals(entity.id())) {
					routes.add(subresource(base, relation.inverseName(), relation.id()));
				}
			}
		}
		return List.copyOf(routes);
	}

	/**
	 * Atributos propios y heredados de una entidad, por id interno.
	 *
	 * @param model  modelo
	 * @param entity entidad
	 * @return mapa en orden: primero los heredados desde la raíz, luego los propios
	 */
	private static Map<String, Attribute> attributesOf(final DomainModel model, final Entity entity) {
		Map<String, Attribute> attributes = new LinkedHashMap<>();
		for (Superclass ancestor : model.lineage(entity.superclassId()).reversed()) {
			ancestor.attributes().forEach(attribute -> attributes.putIfAbsent(attribute.id(), attribute));
		}
		entity.attributes().forEach(attribute -> attributes.put(attribute.id(), attribute));
		return attributes;
	}

	/**
	 * Ruta de un sub‑recurso.
	 *
	 * @param base       ruta de la entidad del lado «uno»
	 * @param name       nombre del lado «muchos»: la relación 1‑N o el inverso de la N‑1
	 * @param relationId id interno de la relación
	 * @return por ejemplo {@code GET /clientes/{id}/pedidos}
	 */
	private static ApiRoute subresource(final String base, final String name, final String relationId) {
		return new ApiRoute(GET, base + ID_SEGMENT + ModelNaming.kebabCase(name), OK, "Listar " + name, relationId);
	}
}