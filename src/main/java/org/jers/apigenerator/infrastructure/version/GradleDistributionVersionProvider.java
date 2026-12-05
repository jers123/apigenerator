package org.jers.apigenerator.infrastructure.version;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.extern.slf4j.Slf4j;
import org.jers.apigenerator.core.version.ArtifactCoordinates;
import org.jers.apigenerator.core.version.ArtifactVersions;
import org.jers.apigenerator.core.version.VersionProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;

/**
 * Consulta las versiones de la distribución de Gradle en
 * {@code services.gradle.org/versions/all}, con caché en memoria.
 *
 * <p>Gradle no publica su distribución en un repositorio Maven: el
 * documento lista cada versión con marcas que dicen si es snapshot,
 * nightly, candidata (rcFor), milestone (milestoneFor) o defectuosa. Solo se
 * ofrecen las versiones finales, de la más nueva a la más antigua.</p>
 *
 * <p>El documento es el mismo para cualquier consulta, así que se guarda
 * una sola entrada en caché, y solo si la consulta tuvo éxito.</p>
 */
@Slf4j
@Component
public class GradleDistributionVersionProvider implements VersionProvider {

	/** Ruta del documento con todas las versiones, relativa a la URL base. */
	static final String VERSIONS_PATH = "versions/all";

	/** Cantidad máxima de versiones que se ofrecen. */
	private static final int MAX_VERSIONS = 50;

	/** Lector del documento JSON; no tiene estado y se reutiliza. */
	private static final JsonMapper MAPPER = JsonMapper.builder().build();

	/** Cliente HTTP hacia los servicios de Gradle. */
	private final RestClient services;

	/** Reloj para calcular la caducidad de la caché. */
	private final Clock clock;

	/** Tiempo que una consulta exitosa se mantiene en caché. */
	private final Duration cacheTtl;

	/** Última consulta exitosa, o {@code null} si aún no hay. */
	private volatile CachedReleases cached;

	/**
	 * Crea el proveedor.
	 *
	 * @param gradleServicesClient cliente HTTP hacia services.gradle.org
	 * @param clock                reloj del sistema
	 * @param cacheTtl             duración de la caché
	 */
	public GradleDistributionVersionProvider(
			@Qualifier("gradleServicesClient") final RestClient gradleServicesClient,
			final Clock clock,
			@Value("${app.versions.cache-ttl}") final Duration cacheTtl) {
		this.services = gradleServicesClient;
		this.clock = clock;
		this.cacheTtl = cacheTtl;
	}

	/**
	 * Devuelve las versiones finales de Gradle desde la caché si sigue
	 * vigente; si no, las consulta.
	 *
	 * @param coordinates coordenadas con que se pidió; se devuelven tal cual
	 * @return versiones finales, o un resultado vacío si la consulta falla
	 */
	@Override
	public ArtifactVersions versions(final ArtifactCoordinates coordinates) {
		Instant now = clock.instant();
		CachedReleases current = cached;
		if (current != null && current.expiresAt().isAfter(now)) {
			return new ArtifactVersions(coordinates, current.versions());
		}
		List<String> fresh = fetch();
		if (fresh.isEmpty()) {
			return ArtifactVersions.unavailable(coordinates);
		}
		cached = new CachedReleases(fresh, now.plus(cacheTtl));
		return new ArtifactVersions(coordinates, fresh);
	}

	/**
	 * Descarga el documento y se queda con las versiones finales.
	 *
	 * @return versiones finales, de la más nueva a la más antigua; vacía si algo falla
	 */
	private List<String> fetch() {
		try {
			byte[] json = services.get().uri(VERSIONS_PATH).retrieve().body(byte[].class);
			if (json == null) {
				return List.of();
			}
			List<String> finals = Arrays.stream(MAPPER.readValue(json, GradleRelease[].class))
					.filter(Objects::nonNull)
					.filter(GradleRelease::isFinal)
					.map(GradleRelease::version)
					.toList();
			return StableVersions.newestFirst(finals, MAX_VERSIONS);
		} catch (RestClientException | JacksonException e) {
			log.warn("No se pudieron consultar las versiones de Gradle: {}", e.getMessage());
			return List.of();
		}
	}

	/**
	 * Una versión del documento de Gradle. Se ignoran los campos que no se usan.
	 *
	 * @param version        número de versión
	 * @param snapshot       si es una compilación snapshot
	 * @param nightly        si es una compilación nocturna
	 * @param releaseNightly si es una compilación nocturna de una rama de publicación
	 * @param broken         si se marcó como defectuosa
	 * @param rcFor          versión de la que es candidata; vacía si no lo es
	 * @param milestoneFor   versión de la que es milestone; vacía si no lo es
	 */
	@JsonIgnoreProperties(ignoreUnknown = true)
	record GradleRelease(String version, Boolean snapshot, Boolean nightly, Boolean releaseNightly,
						 Boolean broken, String rcFor, String milestoneFor) {

		/**
		 * Indica si es una versión final que se puede ofrecer.
		 *
		 * @return {@code true} si tiene número y no es snapshot, nightly,
		 *         candidata, milestone ni defectuosa
		 */
		boolean isFinal() {
			return version != null && !version.isBlank()
					&& !Boolean.TRUE.equals(snapshot)
					&& !Boolean.TRUE.equals(nightly)
					&& !Boolean.TRUE.equals(releaseNightly)
					&& !Boolean.TRUE.equals(broken)
					&& isEmpty(rcFor)
					&& isEmpty(milestoneFor);
		}

		/**
		 * Indica si una marca de texto está vacía.
		 *
		 * @param value valor del documento
		 * @return {@code true} si es {@code null} o está en blanco
		 */
		private static boolean isEmpty(final String value) {
			return value == null || value.isBlank();
		}
	}

	/**
	 * Entrada de la caché.
	 *
	 * @param versions  versiones finales
	 * @param expiresAt instante a partir del cual ya no es válida
	 */
	private record CachedReleases(List<String> versions, Instant expiresAt) {
	}
}