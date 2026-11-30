package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.model.ScalarType;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ColumnTypeTemplatesTest {

	@Test
	void ansiCoversEveryScalarType() {
		assertThat(ColumnTypeTemplates.ansi()).containsOnlyKeys(ScalarType.values());
	}

	@Test
	void missingOrNullTemplatesAreFilledWithAnsi() {
		Map<ScalarType, String> custom = new HashMap<>();
		custom.put(ScalarType.STRING, "text");
		custom.put(ScalarType.UUID, null);

		Map<ScalarType, String> complete = ColumnTypeTemplates.complete(custom);

		assertThat(complete)
				.hasSize(ScalarType.values().length)
				.containsEntry(ScalarType.STRING, "text")
				.containsEntry(ScalarType.UUID, "char(36)");
		assertThat(ColumnTypeTemplates.complete(null)).isEqualTo(ColumnTypeTemplates.ansi());
	}

	@Test
	void templatesAreStrippedAndTheResultCannotBeModified() {
		Map<ScalarType, String> complete = ColumnTypeTemplates.complete(Map.of(ScalarType.STRING, "  text "));

		assertThat(complete).containsEntry(ScalarType.STRING, "text");
		assertThatThrownBy(() -> complete.put(ScalarType.STRING, "x"))
				.isInstanceOf(UnsupportedOperationException.class);
	}

	@Test
	void aBlankTemplateIsRejectedNamingTheType() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> ColumnTypeTemplates.complete(Map.of(ScalarType.LONG, "  ")))
				.withMessageContaining("LONG");
	}

	@Test
	void anUnknownPlaceholderIsRejectedNamingIt() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> ColumnTypeTemplates.complete(Map.of(ScalarType.STRING, "varchar({size})")))
				.withMessageContaining("{size}")
				.withMessageContaining("STRING");
	}

	@ParameterizedTest(name = "{0} con {1}/{2}/{3} = {4}")
	@CsvSource(delimiter = ';', value = {
			"varchar({length});;;;varchar(255)",
			"varchar({length});120;;;varchar(120)",
			"numeric({precision},{scale});;;;numeric(38,2)",
			"numeric({precision},{scale});;10;2;numeric(12,2)",
			"numeric({precision},{scale});;8;;numeric(10,2)",
			"numeric({precision},{scale});;;4;numeric(38,4)",
			"uuid;;;;uuid"})
	void rendersWithTheAttributeConstraintsOrHibernateDefaults(final String template, final Integer maxLength,
															   final Integer integerDigits,
															   final Integer fractionDigits, final String expected) {
		assertThat(ColumnTypeTemplates.render(template, maxLength, integerDigits, fractionDigits))
				.isEqualTo(expected);
	}
}