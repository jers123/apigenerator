package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.model.IssueSeverity;
import org.jers.apigenerator.core.model.ModelIssue;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;

class DatabaseTypesCheckTest {

	@Test
	void noneHasNoErrorsNorChanges() {
		assertThat(DatabaseTypesCheck.none().errors()).isEmpty();
		assertThat(DatabaseTypesCheck.none().testChanges()).isEmpty();
	}

	@Test
	void theListsAreRequiredAndProtected() {
		List<ModelIssue> errors = new ArrayList<>(List.of(new ModelIssue(IssueSeverity.ERROR, null, "Id", "error")));
		DatabaseTypesCheck check = new DatabaseTypesCheck(errors, List.of());

		errors.clear();

		assertThat(check.errors()).hasSize(1);
		assertThatNullPointerException().isThrownBy(() -> new DatabaseTypesCheck(null, List.of()));
	}
}