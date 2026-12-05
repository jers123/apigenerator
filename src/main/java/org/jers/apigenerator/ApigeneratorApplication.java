package org.jers.apigenerator;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Punto de entrada de API Generator: arranca la aplicación Spring Boot que
 * sirve la API y la interfaz web del generador.
 */
@SpringBootApplication
public class ApigeneratorApplication {

	/**
	 * Inicializa la aplicación.
	 *
	 * @param args argumentos de la línea de comandos
	 */
	public static void main(String[] args) {
		SpringApplication.run(ApigeneratorApplication.class, args);
	}
}