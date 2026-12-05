package org.jers.apigenerator.core.project;

import org.jers.apigenerator.core.model.AuditFields;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.Entity;
import org.jers.apigenerator.core.model.IdSettings;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.testsupport.TestModels;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class TestStyleContextTest {

	/** Un modelo con una sola entidad de un atributo opcional del tipo indicado. */
	private static DomainModel single(final ScalarType type, final AuditFields audit) {
		Entity entity = new Entity("e-nota", "Nota", null, null, null,
				List.of(TestModels.attribute("a-valor", "valor", type, false)), List.of());
		return new DomainModel(IdSettings.defaults(), audit, List.of(), List.of(entity));
	}

	@Test
	void anEmptyModelHasNothingToTest() {
		TestStyleContext context = TestStyleContext.of(DomainModel.empty(), true);

		assertThat(context).isEqualTo(new TestStyleContext(false, false, false, false));
	}

	@Test
	void clientsAndOrdersHaveValidationsAndDatesButNoIntegrationWithoutADatabase() {
		TestStyleContext context = TestStyleContext.of(TestModels.clientsAndOrders(), false);

		assertThat(context).isEqualTo(new TestStyleContext(true, true, false, true));
	}

	@Test
	void withADatabaseTheEntitiesHaveIntegrationTests() {
		assertThat(TestStyleContext.of(TestModels.clientsAndOrders(), true).integrationTests()).isTrue();
	}

	@Test
	void optionalTextWithoutRulesHasNoValidationsNorDates() {
		TestStyleContext context = TestStyleContext.of(single(ScalarType.STRING, AuditFields.none()), true);

		assertThat(context.validations()).isFalse();
		assertThat(context.dates()).isFalse();
	}

	@Test
	void auditFieldsCountAsDates() {
		assertThat(TestStyleContext.of(single(ScalarType.STRING, new AuditFields(true, false)), false).dates())
				.isTrue();
	}

	@Test
	void timesCountAsDatesButDurationsDoNot() {
		assertThat(TestStyleContext.of(single(ScalarType.LOCAL_TIME, AuditFields.none()), false).dates()).isTrue();
		assertThat(TestStyleContext.of(single(ScalarType.DURATION, AuditFields.none()), false).dates()).isFalse();
	}

	@Test
	void inheritedAttributesCount() {
		TestStyleContext context = TestStyleContext.of(TestModels.inheritance(), false);

		assertThat(context.validations()).isTrue();
		assertThat(context.dates()).as("la auditoría de la raíz").isTrue();
	}

	@ParameterizedTest
	@EnumSource(TestFeature.Requirement.class)
	void aFullProjectMeetsEveryRequirementAndAnEmptyOneOnlyNone(final TestFeature.Requirement requirement) {
		assertThat(new TestStyleContext(true, true, true, true).meets(requirement)).isTrue();
		assertThat(new TestStyleContext(false, false, false, false).meets(requirement))
				.isEqualTo(requirement == TestFeature.Requirement.NONE);
	}
}