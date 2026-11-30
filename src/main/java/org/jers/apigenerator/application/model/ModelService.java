package org.jers.apigenerator.application.model;

import org.jers.apigenerator.core.database.DatabaseEngine;
import org.jers.apigenerator.core.database.DatabaseEngineNotFoundException;
import org.jers.apigenerator.core.database.DatabaseEngineRepository;
import org.jers.apigenerator.core.database.ModelSqlTypes;
import org.jers.apigenerator.core.database.SqlTypeFit;
import org.jers.apigenerator.core.diagram.ClassDiagramRenderer;
import org.jers.apigenerator.core.diagram.ErDiagramRenderer;
import org.jers.apigenerator.core.diagram.ModelDiagrams;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.ModelDerivations;
import org.jers.apigenerator.core.model.ModelIssue;
import org.jers.apigenerator.core.model.ModelValidation;
import org.jers.apigenerator.core.model.ModelValidator;
import org.jers.apigenerator.core.project.ModelDependencyGroups;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Casos de uso del modelo de dominio: validarlo, ajustar sus tipos SQL a un
 * motor, calcular sus derivaciones, dibujar sus diagramas e informar qué
 * grupos del catálogo agrega al proyecto.
 */
@Service
public class ModelService {

	/** Validador del núcleo; no tiene estado y se reutiliza. */
	private final ModelValidator validator = new ModelValidator();

	/** Tipos SQL del modelo en un motor; no tiene estado. */
	private final ModelSqlTypes sqlTypes = new ModelSqlTypes();

	/** Dibujante del diagrama entidad‑relación; no tiene estado. */
	private final ErDiagramRenderer erRenderer = new ErDiagramRenderer();

	/** Dibujante del diagrama de clases; no tiene estado. */
	private final ClassDiagramRenderer classRenderer = new ClassDiagramRenderer();

	/** Motores, para los tipos SQL. */
	private final DatabaseEngineRepository engines;

	/** Grupos que el modelo agrega solo al proyecto. */
	private final ModelDependencyGroups dependencyGroups;

	/**
	 * Crea el servicio.
	 *
	 * @param engines          motores de base de datos
	 * @param persistenceGroup grupo de persistencia, de {@code app.model.persistence-group}
	 * @param validationGroup  grupo de validación, de {@code app.model.validation-group}
	 */
	public ModelService(final DatabaseEngineRepository engines,
						@Value("${app.model.persistence-group:spring-data}") final String persistenceGroup,
						@Value("${app.model.validation-group:validation}") final String validationGroup) {
		this.engines = engines;
		this.dependencyGroups = new ModelDependencyGroups(persistenceGroup, validationGroup);
	}

	/**
	 * Valida un modelo sin motor.
	 *
	 * @param model modelo a revisar
	 * @return todos los problemas encontrados
	 */
	public ModelValidation validate(final DomainModel model) {
		return validator.validate(model);
	}

	/**
	 * Valida un modelo y, si hay motor, sus tipos SQL en él.
	 *
	 * @param model    modelo a revisar
	 * @param engineId motor de la base de desarrollo, o {@code null}
	 * @return problemas del modelo seguidos de los de tipos SQL
	 * @throws DatabaseEngineNotFoundException si el motor no existe
	 */
	public ModelValidation validate(final DomainModel model, final String engineId) {
		ModelValidation base = validator.validate(model);
		Optional<DatabaseEngine> engine = engine(engineId);
		if (engine.isEmpty()) {
			return base;
		}
		List<ModelIssue> issues = new ArrayList<>(base.issues());
		issues.addAll(sqlTypes.validate(model, engine.get()));
		return new ModelValidation(issues);
	}

	/**
	 * Ajusta los tipos SQL del modelo a un motor.
	 *
	 * @param model    modelo
	 * @param engineId motor nuevo; sin él se quitan los tipos SQL
	 * @return modelo ajustado y un aviso por cada cambio
	 * @throws DatabaseEngineNotFoundException si el motor no existe
	 */
	public SqlTypeFit fit(final DomainModel model, final String engineId) {
		return sqlTypes.fit(model, engine(engineId).orElse(null));
	}

	/**
	 * Calcula los inversos y el mapeo relacional de un modelo.
	 *
	 * @param model modelo, válido o no
	 * @return derivaciones del modelo
	 */
	public ModelDerivations derive(final DomainModel model) {
		return new ModelDerivations(model);
	}

	/**
	 * Dibuja los diagramas de un modelo, válido o no.
	 *
	 * @param model    modelo
	 * @param engineId motor cuyos tipos SQL usa el diagrama entidad‑relación;
	 *                 sin él, ese diagrama no se dibuja
	 * @return diagrama de clases y, si hay motor, el entidad‑relación
	 * @throws DatabaseEngineNotFoundException si el motor no existe
	 */
	public ModelDiagrams diagrams(final DomainModel model, final String engineId) {
		return new ModelDiagrams(engine(engineId).map(engine -> erRenderer.render(model, engine)).orElse(null),
				classRenderer.render(model));
	}

	/**
	 * Grupos del catálogo que el modelo agrega solo al proyecto.
	 *
	 * @return ids de los grupos de persistencia y de validación
	 */
	public ModelDependencyGroups dependencyGroups() {
		return dependencyGroups;
	}

	/**
	 * Busca un motor.
	 *
	 * @param engineId id del motor, o {@code null} o en blanco si no hay
	 * @return el motor, o vacío si no se pidió ninguno
	 * @throws DatabaseEngineNotFoundException si se pidió uno que no existe
	 */
	private Optional<DatabaseEngine> engine(final String engineId) {
		if (engineId == null || engineId.isBlank()) {
			return Optional.empty();
		}
		return Optional.of(engines.findById(engineId).orElseThrow(() -> new DatabaseEngineNotFoundException(engineId)));
	}
}