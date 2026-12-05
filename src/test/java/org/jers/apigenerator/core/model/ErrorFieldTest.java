package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;

class ErrorFieldTest {

	@Test
	void withoutTypeItUsesTheOneOfItsKind() {
		ErrorField field = new ErrorField("f-1", " fecha ", ErrorFieldKind.TIMESTAMP, null, null);

		assertThat(field.name()).isEqualTo("fecha");
		assertThat(field.type()).isEqualTo(ScalarType.INSTANT);
	}

	@Test
	void aChosenTypeIsKept() {
		assertThat(new ErrorField("f-1", "fecha", ErrorFieldKind.TIMESTAMP, ScalarType.OFFSET_DATE_TIME, null).type())
				.isEqualTo(ScalarType.OFFSET_DATE_TIME);
	}

	@Test
	void theDetailsNeverHaveAType() {
		assertThat(new ErrorField("f-1", "details", ErrorFieldKind.DETAILS, ScalarType.STRING, null).type()).isNull();
	}

	@Test
	void onlyACustomFieldKeepsAFixedValue() {
		assertThat(new ErrorField("f-1", "codigo", ErrorFieldKind.CUSTOM, null, " API-ERR ").fixedValue())
				.isEqualTo("API-ERR");
		assertThat(new ErrorField("f-1", "codigo", ErrorFieldKind.CUSTOM, null, "  ").fixedValue()).isNull();
		assertThat(new ErrorField("f-2", "message", ErrorFieldKind.MESSAGE, null, "fijo").fixedValue()).isNull();
	}

	@Test
	void aFactoryFieldHasItsNameAndType() {
		ErrorField field = ErrorField.builtIn("ef-status", ErrorFieldKind.STATUS);

		assertThat(field).isEqualTo(new ErrorField("ef-status", "status", ErrorFieldKind.STATUS, ScalarType.INTEGER,
				null));
	}

	@Test
	void itNeedsAnInternalIdAndAKind() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new ErrorField(" ", "codigo", ErrorFieldKind.CUSTOM, null, null))
				.withMessageContaining("codigo");
		assertThatNullPointerException()
				.isThrownBy(() -> new ErrorField("f-1", "codigo", null, null, null))
				.withMessageContaining("kind");
	}
}