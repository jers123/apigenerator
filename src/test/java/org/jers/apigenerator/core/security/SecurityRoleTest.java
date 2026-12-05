package org.jers.apigenerator.core.security;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import static org.assertj.core.api.Assertions.assertThat;

class SecurityRoleTest {

	@Test
	void onlyApiAuthenticationAndLoginMayRequireAnIssuer() {
		assertThat(SecurityRole.API_AUTHENTICATION.mayRequireIssuer()).isTrue();
		assertThat(SecurityRole.BROWSER_LOGIN.mayRequireIssuer()).isTrue();
		assertThat(SecurityRole.ADD_ON.mayRequireIssuer()).isFalse();
		assertThat(SecurityRole.AUTHORIZATION_SERVER.mayRequireIssuer()).isFalse();
	}

	@Test
	void theBrowserLoginDoesNotServeSoapByDefault() {
		assertThat(SecurityRole.BROWSER_LOGIN.soapByDefault()).isFalse();
	}

	@ParameterizedTest
	@EnumSource(value = SecurityRole.class, names = "BROWSER_LOGIN", mode = EnumSource.Mode.EXCLUDE)
	void everyOtherRoleServesSoapByDefault(final SecurityRole role) {
		assertThat(role.soapByDefault()).isTrue();
	}

	@ParameterizedTest
	@EnumSource(SecurityRole.class)
	void everyRoleHasALabel(final SecurityRole role) {
		assertThat(role.getLabel()).isNotBlank();
	}
}