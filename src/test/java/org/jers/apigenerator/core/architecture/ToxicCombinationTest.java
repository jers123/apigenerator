package org.jers.apigenerator.core.architecture;

import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class ToxicCombinationTest {

	private static ArchitectureSpec spec(final ArchitectureStyle style, final DesignPattern... chosen) {
		return new ArchitectureSpec(style, ModuleLayout.SINGLE_MODULE, Set.of(chosen));
	}

	@Test
	void aStyleOnItsOwnIsNeverToxic() {
		for (ArchitectureStyle style : ArchitectureStyle.values()) {
			assertThat(ToxicCombination.detect(spec(style))).as("%s", style).isEmpty();
		}
	}

	@Test
	void layersWithRepositoryAndFacadeIsALasagna() {
		assertThat(ToxicCombination.detect(spec(ArchitectureStyle.LAYERED, DesignPattern.REPOSITORY,
				DesignPattern.FACADE))).containsExactly(ToxicCombination.PERSISTENCE_LASAGNA);
		assertThat(ToxicCombination.detect(spec(ArchitectureStyle.LAYERED, DesignPattern.REPOSITORY))).isEmpty();
	}

	@Test
	void choosingCqrsWarnsButVerticalSliceBringsItByDesign() {
		assertThat(ToxicCombination.detect(spec(ArchitectureStyle.HEXAGONAL, DesignPattern.CQRS)))
				.containsExactly(ToxicCombination.CQRS_ON_CRUD);
		assertThat(ToxicCombination.detect(spec(ArchitectureStyle.VERTICAL_SLICE))).isEmpty();
	}

	@Test
	void eventSourcingWarns() {
		assertThat(ToxicCombination.detect(spec(ArchitectureStyle.MODULITH, DesignPattern.EVENT_SOURCING)))
				.containsExactly(ToxicCombination.EVENT_SOURCING_ON_CRUD);
	}

	@Test
	void severalCanApplyAtOnceInCatalogOrder() {
		assertThat(ToxicCombination.detect(spec(ArchitectureStyle.CLEAN, DesignPattern.EVENT_SOURCING,
				DesignPattern.CQRS))).containsExactly(ToxicCombination.CQRS_ON_CRUD,
				ToxicCombination.EVENT_SOURCING_ON_CRUD);
	}

	@Test
	void everyCombinationExplainsTheProblemAndTheRemedy() {
		assertThat(ToxicCombination.values()).allSatisfy(toxic -> {
			assertThat(toxic.getProblem()).isNotBlank();
			assertThat(toxic.getRemedy()).isNotBlank();
			assertThat(toxic.getPatterns()).isNotEmpty();
		});
	}
}