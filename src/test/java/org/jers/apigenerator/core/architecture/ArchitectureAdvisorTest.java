package org.jers.apigenerator.core.architecture;

import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.Entity;
import org.jers.apigenerator.core.model.IssueSeverity;
import org.jers.apigenerator.core.model.ModelIssue;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

class ArchitectureAdvisorTest {

	private static ArchitectureSpec architecture(final ArchitectureStyle style, final DesignPattern... chosen) {
		return new ArchitectureSpec(style, ModuleLayout.SINGLE_MODULE, Set.of(chosen));
	}

	private static DomainModel entities(final int count) {
		List<Entity> entities = IntStream.rangeClosed(1, count)
				.mapToObj(i -> new Entity("e-" + i, "Entidad" + i, null, null, null, List.of(), List.of()))
				.toList();
		return new DomainModel(null, null, entities);
	}

	@Test
	void aPlainStyleWithoutToxicPatternsHasNoWarnings() {
		assertThat(ArchitectureAdvisor.check(architecture(ArchitectureStyle.PACKAGE_BY_FEATURE), entities(2)))
				.isEmpty();
	}

	@Test
	void eachToxicCombinationBecomesAWarningWithItsRemedy() {
		List<ModelIssue> warnings = ArchitectureAdvisor.check(architecture(ArchitectureStyle.LAYERED,
				DesignPattern.REPOSITORY, DesignPattern.FACADE), entities(5));

		assertThat(warnings).singleElement().satisfies(warning -> {
			assertThat(warning.severity()).isEqualTo(IssueSeverity.WARNING);
			assertThat(warning.elementId()).isNull();
			assertThat(warning.location()).isEqualTo("Arquitectura");
			assertThat(warning.message()).startsWith("Lasaña de persistencia: ").contains(". Mejor: deja una sola");
		});
	}

	@Test
	void aDomainCenteredStyleForFewEntitiesSuggestsPackageByFeature() {
		assertThat(ArchitectureAdvisor.check(architecture(ArchitectureStyle.HEXAGONAL), entities(1)))
				.extracting(ModelIssue::message)
				.containsExactly("Hexagonal con 1 entidad: si solo hacen CRUD, son tres modelos y dos mapeos para "
						+ "leer una fila. Mejor: Package-by-feature (CRUD cohesionado)");
		assertThat(ArchitectureAdvisor.check(architecture(ArchitectureStyle.CLEAN), entities(3)))
				.extracting(ModelIssue::message)
				.singleElement().asString().startsWith("Clean con 3 entidades");
	}

	@Test
	void withoutEntitiesOrWithEnoughOfThemTheStyleIsNotQuestioned() {
		assertThat(ArchitectureAdvisor.check(architecture(ArchitectureStyle.ONION), entities(0))).isEmpty();
		assertThat(ArchitectureAdvisor.check(architecture(ArchitectureStyle.ONION), entities(4))).isEmpty();
	}

	@Test
	void toxicCombinationsComeBeforeTheModelSizeWarning() {
		assertThat(ArchitectureAdvisor.check(architecture(ArchitectureStyle.HEXAGONAL, DesignPattern.CQRS),
				entities(2)))
				.extracting(ModelIssue::message)
				.satisfiesExactly(
						first -> assertThat(first).startsWith("CQRS sobre un CRUD: "),
						second -> assertThat(second).startsWith("Hexagonal con 2 entidades"));
	}
}