package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.model.ScalarType;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;

class SqlTypeTest {

	@Test
	void showsTheSqlTypeWithItsJavaType() {
		assertThat(SqlType.defaultOf(ScalarType.STRING, "varchar({length})").label())
				.isEqualTo("varchar({length}) - (String)");
	}

	@Test
	void theTemplateIsStripped() {
		assertThat(new SqlType("  text ", ScalarType.TEXT, true, false).template()).isEqualTo("text");
	}

	@Test
	void aBlankTemplateIsRejected() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new SqlType(" ", ScalarType.STRING, true, true))
				.withMessageContaining("es obligatorio");
	}

	@Test
	void anUnknownPlaceholderIsRejectedNamingIt() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new SqlType("varchar({size})", ScalarType.STRING, true, true))
				.withMessageContaining("{size}");
	}

	@Test
	void onlyJavaTypesThatAcceptIdsCanServeAsId() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new SqlType("boolean", ScalarType.BOOLEAN, true, true))
				.withMessageContaining("no puede servir como id");

		assertThat(SqlType.defaultOf(ScalarType.LONG, "bigint").idCapable()).isTrue();
		assertThat(SqlType.alternativeOf(ScalarType.TEXT, "text").idCapable()).isFalse();
	}

	@Test
	void theJavaTypeIsRequired() {
		assertThatNullPointerException().isThrownBy(() -> new SqlType("text", null, true, false));
	}

	@Test
	void matchesTheSameTemplateAndJavaType() {
		SqlType type = SqlType.alternativeOf(ScalarType.STRING, "text");

		assertThat(type.matches("text", ScalarType.STRING)).isTrue();
		assertThat(type.matches("text", ScalarType.TEXT)).isFalse();
		assertThat(type.withDefault(true).defaultType()).isTrue();
	}
}