package org.jers.apigenerator.core.project;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * Cómo expone el proyecto generado sus APIs.
 *
 * <p>SOAP usa Spring Web Services, que solo funciona sobre Spring MVC: no se
 * puede combinar con la pila reactiva.</p>
 */
@Getter
@RequiredArgsConstructor
public enum ApiStyle {

	/** Controladores {@code @RestController} con JSON. */
	REST("REST"),

	/** Endpoints {@code @Endpoint} de Spring Web Services con XML, contrato XSD y WSDL. */
	SOAP("SOAP"),

	/** Las dos: cada entidad se expone por REST y por SOAP, con los mismos servicios. */
	REST_AND_SOAP("REST y SOAP");

	/** Nombre legible. */
	private final String label;

	/**
	 * Indica si el proyecto tiene API REST.
	 *
	 * @return {@code true} para REST y para REST y SOAP
	 */
	public boolean rest() {
		return this != SOAP;
	}

	/**
	 * Indica si el proyecto tiene API SOAP.
	 *
	 * @return {@code true} para SOAP y para REST y SOAP
	 */
	public boolean soap() {
		return this != REST;
	}
}