package org.jers.apigenerator.core.project;

/**
 * Colección Postman para probar las APIs del proyecto generado.
 *
 * @param enabled         si se genera la colección
 * @param withEnvironment si además se genera un archivo de entorno con la URL
 *                        base y las credenciales; si no, van como variables
 *                        de la colección
 * @param statusChecks    si cada petición verifica el código de estado esperado
 */
public record PostmanOptions(boolean enabled, boolean withEnvironment, boolean statusChecks) {

	/**
	 * Sin colección, con las opciones por defecto listas por si se activa.
	 *
	 * @return colección desactivada, con entorno y verificaciones
	 */
	public static PostmanOptions disabled() {
		return new PostmanOptions(false, true, true);
	}
}