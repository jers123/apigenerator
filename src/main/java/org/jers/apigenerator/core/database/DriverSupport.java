package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.catalog.Dependency;
import org.jers.apigenerator.core.catalog.DependencyGroup;

import java.util.ArrayList;
import java.util.List;

/**
 * Qué conexiones permite el grupo de driver de un motor: JDBC con sus
 * dependencias no reactivas y R2DBC con las reactivas.
 *
 * <p>Un proyecto no reactivo necesita JDBC; uno reactivo necesita JDBC y
 * R2DBC.</p>
 *
 * @param jdbc  si el grupo tiene alguna dependencia no reactiva
 * @param r2dbc si el grupo tiene alguna dependencia reactiva
 */
public record DriverSupport(boolean jdbc, boolean r2dbc) {

	/** Sin driver: el grupo no existe. */
	public static final DriverSupport NONE = new DriverSupport(false, false);

	/** Nombre del driver no reactivo. */
	public static final String JDBC = "JDBC";

	/** Nombre del driver reactivo. */
	public static final String R2DBC = "R2DBC";

	/**
	 * Calcula lo que permite un grupo de driver.
	 *
	 * @param group grupo de driver del motor
	 * @return qué conexiones tiene
	 */
	public static DriverSupport of(final DependencyGroup group) {
		boolean jdbc = group.dependencies().stream().anyMatch(dependency -> !dependency.reactive());
		boolean r2dbc = group.dependencies().stream().anyMatch(Dependency::reactive);
		return new DriverSupport(jdbc, r2dbc);
	}

	/**
	 * Drivers que faltan para un tipo de proyecto.
	 *
	 * @param reactive si el proyecto es reactivo
	 * @return {@code JDBC} y {@code R2DBC}, solo los que faltan; vacía si sirve
	 */
	public List<String> missingFor(final boolean reactive) {
		List<String> missing = new ArrayList<>();
		if (!jdbc) {
			missing.add(JDBC);
		}
		if (reactive && !r2dbc) {
			missing.add(R2DBC);
		}
		return List.copyOf(missing);
	}
}