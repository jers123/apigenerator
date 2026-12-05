package org.jers.apigenerator.core.model;

import java.util.Collection;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Qué expone la API REST de una entidad.
 *
 * @param operations         operaciones activadas; {@code null} usa las de
 *                           una entidad nueva y un conjunto vacío significa
 *                           ninguna
 * @param listing            cómo se devuelve el listado; {@code null} es la
 *                           lista completa
 * @param lookupAttributeIds ids internos de los atributos únicos con
 *                           búsqueda propia, por ejemplo
 *                           {@code GET /clientes/por-email/{email}}, en orden
 */
public record EntityApi(Set<ApiOperation> operations, ListingMode listing, List<String> lookupAttributeIds) {

	/**
	 * Completa los valores por defecto y protege las colecciones. Quita los
	 * ids vacíos o repetidos.
	 *
	 * @throws NullPointerException si alguna operación es {@code null}
	 */
	public EntityApi {
		operations = operations == null ? ApiOperation.defaults() : copy(operations);
		listing = listing == null ? ListingMode.FULL : listing;
		lookupAttributeIds = lookupAttributeIds == null
				? List.of()
				: lookupAttributeIds.stream().map(ModelText::optional).filter(Objects::nonNull).distinct().toList();
	}

	/**
	 * Configuración de una entidad nueva.
	 *
	 * @return todas las operaciones menos {@code PATCH}, lista completa y sin búsquedas
	 */
	public static EntityApi defaults() {
		return new EntityApi(null, null, null);
	}

	/**
	 * Indica si la entidad expone una operación.
	 *
	 * @param operation operación
	 * @return {@code true} si está activada
	 */
	public boolean exposes(final ApiOperation operation) {
		return operations.contains(operation);
	}

	/**
	 * Indica si un atributo tiene búsqueda propia.
	 *
	 * @param attributeId id interno del atributo
	 * @return {@code true} si está en las búsquedas
	 */
	public boolean looksUp(final String attributeId) {
		return lookupAttributeIds.contains(attributeId);
	}

	/**
	 * Indica si la entidad tiene algo que exponer; sin nada, se genera sin controlador.
	 *
	 * @return {@code true} si tiene alguna operación o búsqueda
	 */
	public boolean hasOperations() {
		return !operations.isEmpty() || !lookupAttributeIds.isEmpty();
	}

	/**
	 * Copia protegida de las operaciones, en el orden del enum.
	 *
	 * @param operations operaciones recibidas
	 * @return conjunto que no se puede cambiar
	 */
	private static Set<ApiOperation> copy(final Collection<ApiOperation> operations) {
		EnumSet<ApiOperation> copy = EnumSet.noneOf(ApiOperation.class);
		operations.forEach(operation -> copy.add(Objects.requireNonNull(operation, "operación nula")));
		return Collections.unmodifiableSet(copy);
	}
}