package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ContainerRuntimeTest {

	@Test
	void onlyDockerAndPodmanUseContainers() {
		assertThat(ContainerRuntime.NONE.enabled()).isFalse();
		assertThat(ContainerRuntime.DOCKER.enabled()).isTrue();
		assertThat(ContainerRuntime.PODMAN.enabled()).isTrue();
	}

	@Test
	void eachToolNamesItsImageFile() {
		assertThat(ContainerRuntime.NONE.getImageFileName()).isNull();
		assertThat(ContainerRuntime.DOCKER.getImageFileName()).isEqualTo("Dockerfile");
		assertThat(ContainerRuntime.PODMAN.getImageFileName()).isEqualTo("Containerfile");
	}
}