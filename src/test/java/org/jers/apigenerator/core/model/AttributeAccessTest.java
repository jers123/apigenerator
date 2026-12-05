package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AttributeAccessTest {

	@Test
	void readWriteIsReceivedAndReturned() {
		assertThat(AttributeAccess.READ_WRITE.isInRequest()).isTrue();
		assertThat(AttributeAccess.READ_WRITE.isInResponse()).isTrue();
	}

	@Test
	void readOnlyIsOnlyReturned() {
		assertThat(AttributeAccess.READ_ONLY.isInRequest()).isFalse();
		assertThat(AttributeAccess.READ_ONLY.isInResponse()).isTrue();
	}

	@Test
	void writeOnlyIsOnlyReceived() {
		assertThat(AttributeAccess.WRITE_ONLY.isInRequest()).isTrue();
		assertThat(AttributeAccess.WRITE_ONLY.isInResponse()).isFalse();
	}
}