package org.jers.apigenerator.core.architecture;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

class CanonicalCombinationTest {

	@Test
	void everyCombinationIsAValidArchitectureInOneModule() {
		for (CanonicalCombination combination : CanonicalCombination.values()) {
			assertThatCode(() -> new ArchitectureSpec(combination.getStyle(), ModuleLayout.SINGLE_MODULE,
					combination.getPatterns())).as("%s", combination).doesNotThrowAnyException();
		}
	}

	@Test
	void everyCombinationExplainsItself() {
		assertThat(CanonicalCombination.values()).allSatisfy(combination -> {
			assertThat(combination.getLabel()).isNotBlank();
			assertThat(combination.getFormula()).isNotBlank();
			assertThat(combination.getWhenToUse()).isNotBlank();
		});
	}

	@Test
	void useCasesWithBusMarksTheBusAndItsMiddlewares() {
		CanonicalCombination bus = CanonicalCombination.USE_CASES_WITH_BUS;

		assertThat(bus.getStyle()).isEqualTo(ArchitectureStyle.CLEAN);
		assertThat(bus.getPatterns()).containsExactly(DesignPattern.CQRS, DesignPattern.CHAIN_OF_RESPONSIBILITY,
				DesignPattern.MEDIATOR, DesignPattern.STRATEGY);
	}

	@Test
	void theOthersRelyOnlyOnTheNativePatternsOfTheirStyle() {
		assertThat(CanonicalCombination.values())
				.filteredOn(combination -> combination != CanonicalCombination.USE_CASES_WITH_BUS)
				.allSatisfy(combination -> assertThat(combination.getPatterns()).as("%s", combination).isEmpty());
	}

	@Test
	void theRecommendedStructureOfSpringIsTheCohesiveCrud() {
		assertThat(CanonicalCombination.CRUD_COHESIVE.getStyle()).isEqualTo(ArchitectureStyle.PACKAGE_BY_FEATURE);
		assertThat(CanonicalCombination.CRUD_COHESIVE.getWhenToUse()).contains("Spring Boot");
	}
}