package org.jers.apigenerator.infrastructure.version;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;

/**
 * Crea los clientes HTTP hacia las fuentes de versiones (el repositorio
 * Maven y los servicios de Gradle) y el reloj del sistema.
 */
@Configuration
public class MavenRepositoryClientConfig {

    /**
     * Cliente HTTP hacia el repositorio Maven.
     *
     * @param repositoryUrl  URL base del repositorio Maven
     * @param connectTimeout tiempo máximo para conectar
     * @param readTimeout    tiempo máximo para recibir la respuesta
     * @return cliente apuntando al repositorio
     */
    @Bean
    public RestClient mavenRepositoryClient(
            @Value("${app.versions.repository-url}") final String repositoryUrl,
            @Value("${app.versions.connect-timeout}") final Duration connectTimeout,
            @Value("${app.versions.read-timeout}") final Duration readTimeout) {
        return client(repositoryUrl, connectTimeout, readTimeout);
    }

    /**
     * Cliente HTTP hacia services.gradle.org, donde se publican las versiones
     * de la distribución de Gradle.
     *
     * @param servicesUrl    URL base de los servicios de Gradle
     * @param connectTimeout tiempo máximo para conectar
     * @param readTimeout    tiempo máximo para recibir la respuesta
     * @return cliente apuntando a los servicios de Gradle
     */
    @Bean
    public RestClient gradleServicesClient(
            @Value("${app.versions.gradle-services-url}") final String servicesUrl,
            @Value("${app.versions.connect-timeout}") final Duration connectTimeout,
            @Value("${app.versions.read-timeout}") final Duration readTimeout) {
        return client(servicesUrl, connectTimeout, readTimeout);
    }

    /**
     * Reloj del sistema en UTC; se inyecta para que los tests controlen el tiempo.
     *
     * @return reloj del sistema
     */
    @Bean
    public Clock clock() {
        return Clock.systemUTC();
    }

    /**
     * Cliente HTTP con tiempos límite, para que un servidor lento no
     * bloquee la aplicación.
     *
     * @param baseUrl        URL base
     * @param connectTimeout tiempo máximo para conectar
     * @param readTimeout    tiempo máximo para recibir la respuesta
     * @return cliente configurado
     */
    private static RestClient client(final String baseUrl, final Duration connectTimeout,
                                     final Duration readTimeout) {
        HttpClient http = HttpClient.newBuilder()
                .connectTimeout(connectTimeout)
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(http);
        requestFactory.setReadTimeout(readTimeout);
        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
    }
}