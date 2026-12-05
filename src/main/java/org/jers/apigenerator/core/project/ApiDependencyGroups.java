package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.common.DomainValidationException;
import org.jers.apigenerator.core.common.Preconditions;

import java.util.Set;

/**
 * Grupos del catálogo que dependen de cómo se exponen las APIs.
 *
 * <p>El de Spring Web Services entra solo cuando hay API SOAP. El de
 * SpringDoc documenta la API REST: con solo SOAP no se puede elegir, porque
 * el contrato es el WSDL.</p>
 *
 * @param soapGroupId    grupo de Spring Web Services
 * @param openApiGroupId grupo de SpringDoc OpenAPI
 */
public record ApiDependencyGroups(String soapGroupId, String openApiGroupId) {

	/**
	 * Valida que ambos ids tengan formato de slug.
	 *
	 * @throws DomainValidationException si alguno no es válido
	 */
	public ApiDependencyGroups {
		Preconditions.requireSlug(soapGroupId, "soapGroupId");
		Preconditions.requireSlug(openApiGroupId, "openApiGroupId");
	}

	/**
	 * Grupos del catálogo de fábrica.
	 *
	 * @return {@code spring-web-services} y {@code springdoc-openapi}
	 */
	public static ApiDependencyGroups defaults() {
		return new ApiDependencyGroups("spring-web-services", "springdoc-openapi");
	}

	/**
	 * Grupos que agrega solo la forma de exponer las APIs.
	 *
	 * @param style forma elegida
	 * @return el de Spring Web Services si hay SOAP; si no, ninguno
	 */
	public Set<String> requiredBy(final ApiStyle style) {
		return style.soap() ? Set.of(soapGroupId) : Set.of();
	}

	/**
	 * Verifica que los grupos elegidos sirvan para la forma de exponer las APIs.
	 *
	 * @param style    forma elegida
	 * @param groupIds grupos que eligió el usuario
	 * @throws DomainValidationException si se eligió SpringDoc sin API REST
	 */
	public void requireFits(final ApiStyle style, final Set<String> groupIds) {
		if (!style.rest() && groupIds.contains(openApiGroupId)) {
			throw new DomainValidationException("El grupo '" + openApiGroupId + "' documenta la API REST, y el "
					+ "proyecto solo tiene SOAP, que se describe con su WSDL: desmárquelo en el paso Dependencias "
					+ "o elija «REST y SOAP»");
		}
	}
}