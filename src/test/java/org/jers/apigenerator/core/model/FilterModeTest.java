package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FilterModeTest {

	private static AttributeType of(final ScalarType scalar) {
		return AttributeType.of(scalar);
	}

	@Test
	void onlyNoneIsInactive() {
		assertThat(FilterMode.NONE.active()).isFalse();
		assertThat(FilterMode.EQUALS.active()).isTrue();
		assertThat(FilterMode.CONTAINS.active()).isTrue();
		assertThat(FilterMode.RANGE.active()).isTrue();
	}

	@Test
	void textsFilterByContains() {
		assertThat(FilterMode.allowedFor(of(ScalarType.STRING))).containsExactly(FilterMode.NONE, FilterMode.CONTAINS);
	}

	@Test
	void longTextsAndBytesAreNotFiltered() {
		assertThat(FilterMode.allowedFor(of(ScalarType.TEXT))).containsExactly(FilterMode.NONE);
		assertThat(FilterMode.allowedFor(of(ScalarType.BYTES))).containsExactly(FilterMode.NONE);
	}

	@Test
	void numbersDatesTimesAndDurationsChooseEqualsOrRange() {
		for (ScalarType scalar : new ScalarType[] {ScalarType.INTEGER, ScalarType.BIG_DECIMAL, ScalarType.DOUBLE,
				ScalarType.LOCAL_DATE, ScalarType.INSTANT, ScalarType.YEAR, ScalarType.LOCAL_TIME,
				ScalarType.DURATION}) {
			assertThat(FilterMode.allowedFor(of(scalar))).as(scalar.name())
					.containsExactly(FilterMode.NONE, FilterMode.EQUALS, FilterMode.RANGE);
		}
	}

	@Test
	void booleansUuidsAndEnumsFilterByEquals() {
		assertThat(FilterMode.allowedFor(of(ScalarType.BOOLEAN))).containsExactly(FilterMode.NONE, FilterMode.EQUALS);
		assertThat(FilterMode.allowedFor(of(ScalarType.UUID))).containsExactly(FilterMode.NONE, FilterMode.EQUALS);
		assertThat(FilterMode.allowedFor(new AttributeType(null, "n-estado")))
				.containsExactly(FilterMode.NONE, FilterMode.EQUALS);
	}

	@Test
	void theAllowedModesCannotBeChangedAndNeedAType() {
		assertThatThrownBy(() -> FilterMode.allowedFor(of(ScalarType.STRING)).add(FilterMode.RANGE))
				.isInstanceOf(UnsupportedOperationException.class);
		assertThatNullPointerException().isThrownBy(() -> FilterMode.allowedFor(null));
	}
}