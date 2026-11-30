package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.IssueSeverity;
import org.jers.apigenerator.core.model.ModelIssue;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;

class SqlTypeFitTest {

	@Test
	void theModelIsRequired() {
		assertThatNullPointerException().isThrownBy(() -> new SqlTypeFit(null, List.of()));
	}

	@Test
	void theChangesAreProtected() {
		List<ModelIssue> changes = new ArrayList<>(List.of(
				new ModelIssue(IssueSeverity.WARNING, null, "Id", "cambio")));
		SqlTypeFit fit = new SqlTypeFit(DomainModel.empty(), changes);

		changes.clear();

		assertThat(fit.changes()).hasSize(1);
	}
}