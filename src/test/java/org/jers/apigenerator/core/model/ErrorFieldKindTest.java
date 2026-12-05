package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ErrorFieldKindTest {

	@Test
	void eachFactoryFieldHasItsNameAndType() {
		assertThat(ErrorFieldKind.TIMESTAMP.getDefaultName()).isEqualTo("timestamp");
		assertThat(ErrorFieldKind.TIMESTAMP.getDefaultType()).isEqualTo(ScalarType.INSTANT);
		assertThat(ErrorFieldKind.STATUS.getDefaultType()).isEqualTo(ScalarType.INTEGER);
		assertThat(ErrorFieldKind.MESSAGE.getDefaultType()).isEqualTo(ScalarType.STRING);
		assertThat(ErrorFieldKind.DETAILS.getDefaultType()).isNull();
	}

	@Test
	void onlyTheTimestampAndTheStatusChangeType() {
		assertThat(ErrorFieldKind.TIMESTAMP.getAllowedTypes()).containsExactly(ScalarType.LOCAL_DATE_TIME,
				ScalarType.OFFSET_DATE_TIME, ScalarType.ZONED_DATE_TIME, ScalarType.INSTANT);
		assertThat(ErrorFieldKind.STATUS.getAllowedTypes()).containsExactly(ScalarType.STRING, ScalarType.INTEGER);
		assertThat(ErrorFieldKind.ERROR.getAllowedTypes()).containsExactly(ScalarType.STRING);
		assertThat(ErrorFieldKind.PATH.getAllowedTypes()).containsExactly(ScalarType.STRING);
		assertThat(ErrorFieldKind.DETAILS.getAllowedTypes()).isEmpty();
	}

	@Test
	void aCustomFieldOffersSimpleTypesAndHasNoName() {
		assertThat(ErrorFieldKind.CUSTOM.getDefaultName()).isEmpty();
		assertThat(ErrorFieldKind.CUSTOM.getAllowedTypes()).contains(ScalarType.STRING, ScalarType.BOOLEAN,
				ScalarType.UUID).doesNotContain(ScalarType.BYTES);
		assertThat(ErrorFieldKind.CUSTOM.builtIn()).isFalse();
		assertThat(ErrorFieldKind.TIMESTAMP.builtIn()).isTrue();
	}

	@Test
	void theAllowedTypesCannotBeChanged() {
		assertThatThrownBy(() -> ErrorFieldKind.ERROR.getAllowedTypes().add(ScalarType.LONG))
				.isInstanceOf(UnsupportedOperationException.class);
	}
}