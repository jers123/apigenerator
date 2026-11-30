package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class ContainerDependencyGroupsTest {

	@Test
	void theDefaultsAreTheFactoryGroups() {
		assertThat(ContainerDependencyGroups.defaults())
				.isEqualTo(new ContainerDependencyGroups("docker-compose", "testcontainers"));
	}

	@Test
	void groupIdsMustBeSlugs() {
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new ContainerDependencyGroups("Docker Compose", "testcontainers"))
				.withMessageContaining("dockerComposeGroupId");
		assertThatIllegalArgumentException()
				.isThrownBy(() -> new ContainerDependencyGroups("docker-compose", " "))
				.withMessageContaining("testcontainersGroupId");
	}
}