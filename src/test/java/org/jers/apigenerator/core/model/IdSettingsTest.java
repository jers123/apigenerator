package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;

class IdSettingsTest {

	@Test
	void theDefaultsAreLongWithIdentityInEachEntityAndTheDefaultSqlType() {
		assertThat(IdSettings.defaults())
				.isEqualTo(new IdSettings(ScalarType.LONG, IdGeneration.IDENTITY, IdPlacement.ENTITY));
		assertThat(IdSettings.defaults().sqlType()).isNull();
	}

	@Test
	void withoutPlacementTheIdGoesInEachEntity() {
		assertThat(new IdSettings(ScalarType.UUID, IdGeneration.UUID).placement()).isEqualTo(IdPlacement.ENTITY);
		assertThat(new IdSettings(ScalarType.UUID, IdGeneration.UUID, null).placement())
				.isEqualTo(IdPlacement.ENTITY);
	}

	@Test
	void typeAndGenerationAreRequired() {
		assertThatNullPointerException().isThrownBy(() -> new IdSettings(null, IdGeneration.IDENTITY));
		assertThatNullPointerException().isThrownBy(() -> new IdSettings(ScalarType.LONG, null));
	}

	@Test
	void theSqlTypeIsStrippedAndBlankMeansTheDefault() {
		assertThat(new IdSettings(ScalarType.LONG, IdGeneration.IDENTITY, null, " int8 ").sqlType())
				.isEqualTo("int8");
		assertThat(new IdSettings(ScalarType.LONG, IdGeneration.IDENTITY, null, " ").sqlType()).isNull();
	}

	@Test
	void withSqlTypeKeepsTheRest() {
		IdSettings changed = IdSettings.defaults().withSqlType("int8");

		assertThat(changed.sqlType()).isEqualTo("int8");
		assertThat(changed.withSqlType(null)).isEqualTo(IdSettings.defaults());
	}
}