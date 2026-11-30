package org.jers.apigenerator.core.diagram;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class MermaidTextTest {

	@Test
	void identifiersOnlyKeepLettersDigitsAndUnderscores() {
		assertThat(MermaidText.identifier("detalle_pedido")).isEqualTo("detalle_pedido");
		assertThat(MermaidText.identifier(" Detalle Pedido ")).isEqualTo("Detalle_Pedido");
		assertThat(MermaidText.identifier("año{x}")).isEqualTo("a_o_x_");
	}

	@Test
	void anEmptyIdentifierOrOneStartingWithADigitGetsAnUnderscore() {
		assertThat(MermaidText.identifier("1cliente")).isEqualTo("_1cliente");
		assertThat(MermaidText.identifier("")).isEqualTo("_");
		assertThat(MermaidText.identifier(null)).isEqualTo("_");
	}

	@Test
	void labelsHaveNoDoubleQuotesOrLineBreaks() {
		assertThat(MermaidText.label("dice \"hola\"\nadiós")).isEqualTo("dice 'hola' adiós");
		assertThat(MermaidText.quoted("NOT NULL")).isEqualTo("\"NOT NULL\"");
		assertThat(MermaidText.quoted(null)).isEqualTo("\"\"");
	}
}