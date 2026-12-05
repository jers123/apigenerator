package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNullPointerException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EntityApiTest {

	@Test
	void aNewEntityExposesEverythingButPatchAsAFullListWithoutLookups() {
		EntityApi api = EntityApi.defaults();

		assertThat(api.operations()).isEqualTo(ApiOperation.defaults());
		assertThat(api.exposes(ApiOperation.UPDATE)).isFalse();
		assertThat(api.listing()).isEqualTo(ListingMode.FULL);
		assertThat(api.lookupAttributeIds()).isEmpty();
		assertThat(api.hasOperations()).isTrue();
	}

	@Test
	void anEmptySetMeansNoOperations() {
		EntityApi api = new EntityApi(Set.of(), ListingMode.PAGED, List.of());

		assertThat(api.operations()).isEmpty();
		assertThat(api.listing()).isEqualTo(ListingMode.PAGED);
		assertThat(api.hasOperations()).isFalse();
	}

	@Test
	void aLookupAloneStillNeedsAController() {
		EntityApi api = new EntityApi(Set.of(), null, List.of("a-email"));

		assertThat(api.hasOperations()).isTrue();
		assertThat(api.looksUp("a-email")).isTrue();
		assertThat(api.looksUp("a-nombre")).isFalse();
	}

	@Test
	void lookupIdsAreStrippedWithoutBlanksOrRepeats() {
		EntityApi api = new EntityApi(null, null, Arrays.asList(" a-email ", "", null, "a-email", "a-codigo"));

		assertThat(api.lookupAttributeIds()).containsExactly("a-email", "a-codigo");
	}

	@Test
	void operationsKeepTheEnumOrderAndCannotBeChangedFromOutside() {
		List<ApiOperation> received = new ArrayList<>(List.of(ApiOperation.DELETE, ApiOperation.LIST));
		EntityApi api = new EntityApi(Set.copyOf(received), null, null);

		received.clear();

		assertThat(api.operations()).containsExactly(ApiOperation.LIST, ApiOperation.DELETE);
		assertThatThrownBy(() -> api.operations().add(ApiOperation.GET))
				.isInstanceOf(UnsupportedOperationException.class);
	}

	@Test
	void aNullOperationIsRejected() {
		assertThatNullPointerException()
				.isThrownBy(() -> new EntityApi(new java.util.HashSet<>(Arrays.asList(ApiOperation.GET, null)), null,
						null));
	}

	@Test
	void equalConfigurationsAreEqual() {
		assertThat(new EntityApi(Set.of(ApiOperation.LIST), ListingMode.FULL, List.of()))
				.isEqualTo(new EntityApi(java.util.EnumSet.of(ApiOperation.LIST), null, null));
	}
}