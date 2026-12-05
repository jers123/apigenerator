package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ApiOperationTest {

	@Test
	void eachOperationHasItsMethodPathAndStatus() {
		assertThat(ApiOperation.LIST.getHttpMethod()).isEqualTo("GET");
		assertThat(ApiOperation.LIST.getPathSuffix()).isEmpty();
		assertThat(ApiOperation.GET.getPathSuffix()).isEqualTo("/{id}");
		assertThat(ApiOperation.CREATE.getHttpMethod()).isEqualTo("POST");
		assertThat(ApiOperation.CREATE.getSuccessStatus()).isEqualTo(201);
		assertThat(ApiOperation.REPLACE.getHttpMethod()).isEqualTo("PUT");
		assertThat(ApiOperation.UPDATE.getHttpMethod()).isEqualTo("PATCH");
		assertThat(ApiOperation.UPDATE.getSuccessStatus()).isEqualTo(200);
		assertThat(ApiOperation.DELETE.getSuccessStatus()).isEqualTo(204);
	}

	@Test
	void onlyOperationsWithTheIdInTheirPathTargetOneRecord() {
		assertThat(ApiOperation.LIST.targetsOne()).isFalse();
		assertThat(ApiOperation.CREATE.targetsOne()).isFalse();
		assertThat(ApiOperation.GET.targetsOne()).isTrue();
		assertThat(ApiOperation.DELETE.targetsOne()).isTrue();
	}

	@Test
	void aNewEntityGetsEveryOperationButPatch() {
		assertThat(ApiOperation.defaults()).containsExactly(ApiOperation.LIST, ApiOperation.GET,
				ApiOperation.CREATE, ApiOperation.REPLACE, ApiOperation.DELETE);
		assertThatThrownBy(() -> ApiOperation.defaults().add(ApiOperation.UPDATE))
				.isInstanceOf(UnsupportedOperationException.class);
	}
}