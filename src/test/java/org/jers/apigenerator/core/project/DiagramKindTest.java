package org.jers.apigenerator.core.project;

import org.junit.jupiter.api.Test;

import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;

class DiagramKindTest {

	@Test
	void onlyTheEntityRelationshipDiagramNeedsADatabase() {
		assertThat(Arrays.stream(DiagramKind.values()).filter(DiagramKind::requiresDatabase))
				.containsExactly(DiagramKind.ENTITY_RELATIONSHIP);
	}

	@Test
	void eachDiagramHasItsOwnFileName() {
		assertThat(Arrays.stream(DiagramKind.values()).map(DiagramKind::fileName))
				.containsExactly("entidad-relacion", "clases", "secuencia", "paquetes");
	}
}