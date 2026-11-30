package org.jers.apigenerator.application.model;

import org.jers.apigenerator.core.database.DatabaseEngineNotFoundException;
import org.jers.apigenerator.core.database.SqlTypeFit;
import org.jers.apigenerator.core.diagram.ModelDiagrams;
import org.jers.apigenerator.core.model.Attribute;
import org.jers.apigenerator.core.model.AttributeType;
import org.jers.apigenerator.core.model.AuditFields;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.Entity;
import org.jers.apigenerator.core.model.IdSettings;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.core.project.ModelDependencyGroups;
import org.jers.apigenerator.testsupport.InMemoryDatabaseEngineRepository;
import org.jers.apigenerator.testsupport.TestModels;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ModelServiceTest {

	private static final InMemoryDatabaseEngineRepository ENGINES =
			new InMemoryDatabaseEngineRepository(InMemoryDatabaseEngineRepository.postgresql());

	private final ModelService service = new ModelService(ENGINES, "spring-data", "validation");

	/** Cliente con "nombre" en un tipo SQL que PostgreSQL (ANSI) no tiene. */
	private static DomainModel withUnknownSqlType() {
		return new DomainModel(IdSettings.defaults(), AuditFields.none(), List.of(new Entity("e-cliente", "Cliente",
				null, null, null, List.of(new Attribute("a-nombre", "nombre", null, AttributeType.of(ScalarType.STRING),
				true, false, null, "citext")), List.of())));
	}

	@Test
	void validatesWithTheCoreRules() {
		assertThat(service.validate(TestModels.clientsAndOrders()).issues()).isEmpty();
		assertThat(service.validate(new DomainModel(null, null, List.of(
				new Entity("e-1", "cliente", null, null, null, List.of(), List.of())))).hasErrors()).isTrue();
	}

	@Test
	void withAnEngineTheSqlTypesAreValidatedToo() {
		assertThat(service.validate(withUnknownSqlType(), null).hasErrors()).isFalse();
		assertThat(service.validate(withUnknownSqlType(), " ").hasErrors()).isFalse();
		assertThat(service.validate(withUnknownSqlType(), "postgresql").errors()).singleElement()
				.satisfies(issue -> assertThat(issue.message()).contains("«citext»"));
	}

	@Test
	void fitsTheSqlTypesToAnEngineOrRemovesThem() {
		SqlTypeFit fitted = service.fit(withUnknownSqlType(), "postgresql");
		SqlTypeFit removed = service.fit(withUnknownSqlType(), null);

		assertThat(fitted.model().entities().getFirst().attributes().getFirst().sqlType())
				.isEqualTo("varchar({length})");
		assertThat(fitted.changes()).hasSize(1);
		assertThat(removed.model().entities().getFirst().attributes().getFirst().sqlType()).isNull();
	}

	@Test
	void derivesInversesAndMappings() {
		var derivations = service.derive(TestModels.clientsAndOrders());

		assertThat(derivations.inversesOf("e-cliente")).hasSize(1);
		assertThat(derivations.mappingOf("r-cliente")).isPresent();
	}

	@Test
	void drawsTheErDiagramOnlyWithAnEngine() {
		ModelDiagrams withEngine = service.diagrams(TestModels.clientsAndOrders(), "postgresql");

		assertThat(withEngine.er().source()).startsWith("erDiagram");
		assertThat(withEngine.classes().source()).startsWith("classDiagram");
		assertThat(service.diagrams(TestModels.clientsAndOrders(), null).er()).isNull();
		assertThat(service.diagrams(TestModels.clientsAndOrders(), " ").er()).isNull();
	}

	@Test
	void anUnknownEngineFails() {
		assertThatThrownBy(() -> service.diagrams(TestModels.clientsAndOrders(), "motor-nada"))
				.isInstanceOf(DatabaseEngineNotFoundException.class);
		assertThatThrownBy(() -> service.validate(TestModels.clientsAndOrders(), "motor-nada"))
				.isInstanceOf(DatabaseEngineNotFoundException.class);
		assertThatThrownBy(() -> service.fit(TestModels.clientsAndOrders(), "motor-nada"))
				.isInstanceOf(DatabaseEngineNotFoundException.class);
	}

	@Test
	void reportsTheConfiguredDependencyGroups() {
		assertThat(service.dependencyGroups()).isEqualTo(ModelDependencyGroups.defaults());
		assertThat(new ModelService(ENGINES, "jpa", "bean-validation").dependencyGroups())
				.isEqualTo(new ModelDependencyGroups("jpa", "bean-validation"));
	}

	@Test
	void invalidGroupIdsStopTheStartup() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new ModelService(ENGINES, "Spring Data", "validation"))
				.withMessageContaining("persistenceGroupId");
	}
}