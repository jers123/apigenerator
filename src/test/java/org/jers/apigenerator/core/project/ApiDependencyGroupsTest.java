package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class ApiDependencyGroupsTest {

	private static final ApiDependencyGroups GROUPS = ApiDependencyGroups.defaults();

	@Test
	void theDefaultsAreTheFactoryGroups() {
		assertThat(GROUPS).isEqualTo(new ApiDependencyGroups("spring-web-services", "springdoc-openapi"));
	}

	@Test
	void groupIdsMustBeSlugs() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new ApiDependencyGroups("Spring WS", "springdoc-openapi"))
				.withMessageContaining("soapGroupId");
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new ApiDependencyGroups("spring-web-services", " "))
				.withMessageContaining("openApiGroupId");
	}

	@Test
	void restAddsNoGroup() {
		assertThat(GROUPS.requiredBy(ApiStyle.REST)).isEmpty();
	}

	@Test
	void soapAndRestAndSoapAddSpringWebServices() {
		assertThat(GROUPS.requiredBy(ApiStyle.SOAP)).containsExactly("spring-web-services");
		assertThat(GROUPS.requiredBy(ApiStyle.REST_AND_SOAP)).containsExactly("spring-web-services");
	}

	@Test
	void springDocWithOnlySoapIsRejected() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> GROUPS.requireFits(ApiStyle.SOAP, Set.of("lombok", "springdoc-openapi")))
				.withMessageContaining("springdoc-openapi")
				.withMessageContaining("WSDL")
				.withMessageContaining("REST y SOAP");
	}

	@Test
	void springDocWorksWheneverThereIsRest() {
		assertThatCode(() -> GROUPS.requireFits(ApiStyle.REST, Set.of("springdoc-openapi")))
				.doesNotThrowAnyException();
		assertThatCode(() -> GROUPS.requireFits(ApiStyle.REST_AND_SOAP, Set.of("springdoc-openapi")))
				.doesNotThrowAnyException();
	}

	@Test
	void soapWithoutSpringDocIsAccepted() {
		assertThatCode(() -> GROUPS.requireFits(ApiStyle.SOAP, Set.of("lombok"))).doesNotThrowAnyException();
	}
}