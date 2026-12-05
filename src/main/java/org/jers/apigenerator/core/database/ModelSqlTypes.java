package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.model.Attribute;
import org.jers.apigenerator.core.model.AttributeConstraints;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.Entity;
import org.jers.apigenerator.core.model.IdSettings;
import org.jers.apigenerator.core.model.IssueSeverity;
import org.jers.apigenerator.core.model.ModelEnum;
import org.jers.apigenerator.core.model.ModelIssue;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.core.model.Superclass;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Tipos SQL de un modelo en un motor: cuál usa cada columna, qué problemas
 * tiene el modelo en ese motor y cómo se ajusta a otro.
 *
 * <p>Un atributo o un id sin tipo SQL usa el predeterminado de su tipo Java.
 * Los enums se guardan con el nombre de la constante, en el predeterminado
 * de {@code String} con la longitud del valor más largo. Las reglas que no
 * dependen del motor las revisa
 * {@link org.jers.apigenerator.core.model.ModelValidator}. No tiene estado.</p>
 */
public final class ModelSqlTypes {

	/** Tipo Java de los campos de auditoría. */
	public static final ScalarType AUDIT_TYPE = ScalarType.INSTANT;

	/** Tipo Java de la columna de un enum. */
	public static final ScalarType ENUM_TYPE = ScalarType.STRING;

	/** Ubicación de la configuración del id. */
	private static final String ID_LOCATION = "Id";

	/** Ubicación de la auditoría. */
	private static final String AUDIT_LOCATION = "Auditoría";

	/** Separador de la ubicación legible. */
	private static final String ARROW = " › ";

	/** Marcador de longitud. */
	private static final String LENGTH = "{length}";

	/** Marcador de precisión. */
	private static final String PRECISION = "{precision}";

	/** Marcador de escala. */
	private static final String SCALE = "{scale}";

	/**
	 * Bytes que admite una clave primaria en los motores de fábrica que la
	 * limitan, según su documentación oficial: 3072 en InnoDB (MySQL y
	 * MariaDB) y 900 en un índice agrupado de SQL Server.
	 */
	private static final Map<String, Integer> KEY_BYTE_LIMITS = Map.of(
			"mysql", 3072,
			"mariadb", 3072,
			"sql-server", 900);

	/** Motores de fábrica que guardan los textos en utf8mb4, hasta 4 bytes por carácter. */
	private static final Set<String> UTF8MB4_ENGINES = Set.of("mysql", "mariadb");

	/** Bytes por carácter en utf8mb4. */
	private static final int UTF8MB4_BYTES = 4;

	/** Bytes por carácter de un texto nacional ({@code nchar}, {@code nvarchar}) en SQL Server. */
	private static final int NATIONAL_BYTES = 2;

	/** Texto con longitud fija al inicio de un tipo, por ejemplo {@code nvarchar(450)}. */
	private static final Pattern TEXT_LENGTH =
			Pattern.compile("^\\s*(n?)(?:var)?char\\s*\\(\\s*(\\d{1,9})", Pattern.CASE_INSENSITIVE);

	/**
	 * Fila del motor que corresponde a un tipo Java y un tipo SQL elegido.
	 *
	 * @param engine   motor
	 * @param javaType tipo Java
	 * @param sqlType  plantilla elegida, o {@code null} para el predeterminado
	 * @return la fila, o vacío si el motor no la tiene
	 */
	public Optional<SqlType> resolve(final DatabaseEngine engine, final ScalarType javaType, final String sqlType) {
		Objects.requireNonNull(engine, "engine es obligatorio");
		if (sqlType == null) {
			return engine.defaultFor(javaType);
		}
		return engine.sqlTypesFor(javaType).stream().filter(type -> type.template().equals(sqlType)).findFirst();
	}

	/**
	 * Tipo SQL de una columna, sin fallar: si el motor no tiene el elegido
	 * usa el predeterminado y, si tampoco tiene, el ANSI.
	 *
	 * @param engine         motor
	 * @param javaType       tipo Java
	 * @param sqlType        plantilla elegida, o {@code null}
	 * @param maxLength      longitud máxima, o {@code null}
	 * @param integerDigits  dígitos enteros, o {@code null}
	 * @param fractionDigits dígitos decimales, o {@code null}
	 * @return el tipo, por ejemplo {@code varchar(120)}
	 */
	public String columnType(final DatabaseEngine engine, final ScalarType javaType, final String sqlType,
							 final Integer maxLength, final Integer integerDigits, final Integer fractionDigits) {
		String template = resolve(engine, javaType, sqlType)
				.or(() -> engine.defaultFor(javaType))
				.map(SqlType::template)
				.orElseGet(() -> engine.columnTypes().get(javaType));
		return ColumnTypeTemplates.render(template, maxLength, integerDigits, fractionDigits);
	}

	/**
	 * Tipo SQL de la columna del id y de las claves foráneas.
	 *
	 * @param engine motor
	 * @param id     configuración del id
	 * @return el tipo, por ejemplo {@code bigint}
	 */
	public String idColumnType(final DatabaseEngine engine, final IdSettings id) {
		return columnType(engine, id.type(), id.sqlType(), null, null, null);
	}

	/**
	 * Tipo SQL de la columna de un atributo, con sus restricciones.
	 *
	 * @param engine    motor
	 * @param model     modelo, para encontrar el enum de un atributo enum
	 * @param attribute atributo
	 * @return el tipo; un enum usa el predeterminado de {@code String} con la
	 *         longitud de su valor más largo, o la longitud por defecto si el
	 *         enum no existe o no tiene valores
	 */
	public String attributeColumnType(final DatabaseEngine engine, final DomainModel model,
									  final Attribute attribute) {
		if (attribute.type().usesEnum()) {
			Integer length = model.findEnum(attribute.type().enumId())
					.map(ModelEnum::longestValueLength)
					.filter(longest -> longest > 0)
					.orElse(null);
			return columnType(engine, ENUM_TYPE, null, length, null, null);
		}
		AttributeConstraints c = attribute.constraints();
		return columnType(engine, attribute.type().scalar(), attribute.sqlType(), c.maxLength(), c.integerDigits(),
				c.fractionDigits());
	}

	/**
	 * Revisa el modelo en un motor.
	 *
	 * @param model  modelo
	 * @param engine motor
	 * @return errores de tipos que no existen o no sirven, y avisos de
	 *         restricciones que la columna no usa o de un id de texto más
	 *         largo que la clave primaria que admite el motor
	 * @throws NullPointerException si falta el modelo o el motor
	 */
	public List<ModelIssue> validate(final DomainModel model, final DatabaseEngine engine) {
		Objects.requireNonNull(model, "model es obligatorio");
		Objects.requireNonNull(engine, "engine es obligatorio");
		List<ModelIssue> issues = new ArrayList<>();
		checkId(model.idSettings(), engine, issues);
		if (model.audit().any() && engine.defaultFor(AUDIT_TYPE).isEmpty()) {
			issues.add(issue(IssueSeverity.ERROR, null, AUDIT_LOCATION, engine.label() + " no tiene un tipo SQL "
					+ "para " + AUDIT_TYPE.getJavaType() + ", el de los campos de auditoría: agréguelo en Bases de "
					+ "datos"));
		}
		for (Superclass superclass : model.superclasses()) {
			for (Attribute attribute : superclass.attributes()) {
				checkAttribute(attribute, location(label(superclass), attribute.name()), engine, issues);
			}
		}
		for (Entity entity : model.entities()) {
			for (Attribute attribute : entity.attributes()) {
				checkAttribute(attribute, location(label(entity), attribute.name()), engine, issues);
			}
		}
		return List.copyOf(issues);
	}

	/**
	 * Ajusta el modelo a un motor: conserva cada tipo SQL que el motor tiene
	 * y cambia los demás por el predeterminado de su tipo Java. Lo que no se
	 * puede cambiar queda igual, para que lo informe {@link #validate}. Los
	 * enums, la API de cada entidad y el DTO de error no cambian.
	 *
	 * @param model  modelo
	 * @param engine motor, o {@code null} si el proyecto no tiene base de
	 *               datos: se quitan todos los tipos SQL
	 * @return modelo ajustado y un aviso por cada cambio
	 * @throws NullPointerException si falta el modelo
	 */
	public SqlTypeFit fit(final DomainModel model, final DatabaseEngine engine) {
		Objects.requireNonNull(model, "model es obligatorio");
		List<ModelIssue> changes = new ArrayList<>();
		IdSettings id = fitId(model.idSettings(), engine, changes);
		List<Superclass> superclasses = model.superclasses().stream()
				.map(superclass -> {
					List<Attribute> attributes = fitAll(superclass.attributes(), label(superclass), engine, changes);
					return attributes.equals(superclass.attributes())
							? superclass
							: new Superclass(superclass.id(), superclass.name(), superclass.parentId(), attributes);
				})
				.toList();
		List<Entity> entities = model.entities().stream()
				.map(entity -> {
					List<Attribute> attributes = fitAll(entity.attributes(), label(entity), engine, changes);
					return attributes.equals(entity.attributes()) ? entity : entity.withAttributes(attributes);
				})
				.toList();
		return new SqlTypeFit(new DomainModel(id, model.audit(), superclasses, entities, model.enums(),
				model.errorResponse()), changes);
	}

	/**
	 * Revisa los tipos SQL en las bases del proyecto. La de pruebas recibe el
	 * modelo ajustado a su motor, si es otro.
	 *
	 * @param model       modelo, ya válido
	 * @param development motor de desarrollo, o {@code null} si no hay base
	 * @param test        motor de pruebas, o {@code null} si no hay base de pruebas
	 * @return errores de las dos bases y cambios de la de pruebas
	 */
	public DatabaseTypesCheck checkDatabases(final DomainModel model, final DatabaseEngine development,
											 final DatabaseEngine test) {
		if (development == null) {
			return DatabaseTypesCheck.none();
		}
		List<ModelIssue> errors = new ArrayList<>(errorsOf(validate(model, development)));
		List<ModelIssue> testChanges = List.of();
		if (test != null && !test.id().equals(development.id())) {
			SqlTypeFit fitted = fit(model, test);
			testChanges = fitted.changes();
			String prefix = "En la base de pruebas (" + test.label() + "): ";
			errorsOf(validate(fitted.model(), test)).forEach(error -> errors.add(
					issue(error.severity(), error.elementId(), error.location(), prefix + error.message())));
		}
		return new DatabaseTypesCheck(errors, testChanges);
	}

	/**
	 * Revisa el tipo SQL del id: debe existir y servir como id. Si el id es
	 * un texto, avisa cuando su columna pasa la clave primaria del motor.
	 *
	 * @param id     configuración del id
	 * @param engine motor
	 * @param issues donde se anotan los problemas
	 */
	private void checkId(final IdSettings id, final DatabaseEngine engine, final List<ModelIssue> issues) {
		if (!id.type().isIdCapable()) {
			return;
		}
		Optional<SqlType> row = resolve(engine, id.type(), id.sqlType());
		if (row.isEmpty()) {
			issues.add(issue(IssueSeverity.ERROR, null, ID_LOCATION, missing(engine, id.type(), id.sqlType())));
		} else if (!row.get().idCapable()) {
			issues.add(issue(IssueSeverity.ERROR, null, ID_LOCATION, "El tipo SQL «" + row.get().template()
					+ "» de " + engine.label() + " no está marcado para servir como id: elija otro o márquelo en "
					+ "Bases de datos"));
		} else if (id.type() == ScalarType.STRING) {
			checkKeyLength(engine, idColumnType(engine, id), issues);
		}
	}

	/**
	 * Avisa si la columna de texto del id pasa los bytes que el motor admite
	 * en una clave primaria. Solo aplica a los motores de fábrica que tienen
	 * ese límite y a los tipos con longitud escrita.
	 *
	 * @param engine     motor
	 * @param columnType tipo de la columna del id, ya con su longitud
	 * @param issues     donde se anotan los problemas
	 */
	private static void checkKeyLength(final DatabaseEngine engine, final String columnType,
									   final List<ModelIssue> issues) {
		Integer maxBytes = KEY_BYTE_LIMITS.get(engine.id());
		Matcher matcher = TEXT_LENGTH.matcher(columnType);
		if (maxBytes == null || !matcher.find()) {
			return;
		}
		int bytesPerChar;
		if (UTF8MB4_ENGINES.contains(engine.id())) {
			bytesPerChar = UTF8MB4_BYTES;
		} else {
			bytesPerChar = matcher.group(1).isEmpty() ? 1 : NATIONAL_BYTES;
		}
		int maxChars = maxBytes / bytesPerChar;
		if (Integer.parseInt(matcher.group(2)) > maxChars) {
			issues.add(issue(IssueSeverity.WARNING, null, ID_LOCATION, "La columna del id «" + columnType
					+ "» pasa el límite de una clave primaria en " + engine.label() + " (" + maxChars
					+ " caracteres, " + maxBytes + " bytes): la base puede rechazar la tabla; elija un tipo "
					+ "más corto"));
		}
	}

	/**
	 * Revisa el tipo SQL de un atributo y las restricciones que su columna no
	 * usa. Un enum solo necesita que el motor tenga tipo para {@code String}.
	 *
	 * @param attribute atributo
	 * @param location  ubicación legible
	 * @param engine    motor
	 * @param issues    donde se anotan los problemas
	 */
	private void checkAttribute(final Attribute attribute, final String location, final DatabaseEngine engine,
								final List<ModelIssue> issues) {
		if (attribute.type().usesEnum()) {
			if (engine.defaultFor(ENUM_TYPE).isEmpty()) {
				issues.add(issue(IssueSeverity.ERROR, attribute.id(), location, engine.label() + " no tiene un "
						+ "tipo SQL para " + ENUM_TYPE.getJavaType() + ", el de las columnas de los enums: "
						+ "agréguelo en Bases de datos"));
			}
			return;
		}
		ScalarType type = attribute.type().scalar();
		Optional<SqlType> row = resolve(engine, type, attribute.sqlType());
		if (row.isEmpty()) {
			issues.add(issue(IssueSeverity.ERROR, attribute.id(), location, missing(engine, type,
					attribute.sqlType())));
			return;
		}
		String template = row.get().template();
		AttributeConstraints c = attribute.constraints();
		if (c.maxLength() != null && type.acceptsLength() && !template.contains(LENGTH)) {
			issues.add(issue(IssueSeverity.WARNING, attribute.id(), location, "La columna «" + template
					+ "» no usa la longitud: la longitud máxima solo se valida en Java"));
		}
		if ((c.integerDigits() != null || c.fractionDigits() != null) && type.acceptsDigits()
				&& !template.contains(PRECISION) && !template.contains(SCALE)) {
			issues.add(issue(IssueSeverity.WARNING, attribute.id(), location, "La columna «" + template
					+ "» no usa los dígitos: los dígitos enteros y decimales solo se validan en Java"));
		}
	}

	/**
	 * Ajusta el tipo SQL del id: debe existir y servir como id.
	 *
	 * @param id      configuración del id
	 * @param engine  motor, o {@code null}
	 * @param changes donde se anotan los cambios
	 * @return la misma configuración o una con otro tipo SQL
	 */
	private IdSettings fitId(final IdSettings id, final DatabaseEngine engine, final List<ModelIssue> changes) {
		if (id.sqlType() == null) {
			return id;
		}
		if (engine == null) {
			return id.withSqlType(null);
		}
		Optional<SqlType> row = resolve(engine, id.type(), id.sqlType());
		if (row.isPresent() && row.get().idCapable()) {
			return id;
		}
		List<SqlType> capable = engine.sqlTypesFor(id.type()).stream().filter(SqlType::idCapable).toList();
		Optional<SqlType> replacement = capable.stream().filter(SqlType::defaultType).findFirst()
				.or(() -> capable.stream().findFirst());
		if (replacement.isEmpty()) {
			return id;
		}
		changes.add(issue(IssueSeverity.WARNING, null, ID_LOCATION, "«" + id.sqlType() + "» no sirve como id en "
				+ engine.label() + ": se cambió por «" + replacement.get().template() + "»"));
		return id.withSqlType(replacement.get().template());
	}

	/**
	 * Ajusta los atributos de una clase.
	 *
	 * @param attributes atributos
	 * @param owner      nombre legible de la clase
	 * @param engine     motor, o {@code null}
	 * @param changes    donde se anotan los cambios
	 * @return atributos ajustados, en el mismo orden
	 */
	private List<Attribute> fitAll(final List<Attribute> attributes, final String owner,
								   final DatabaseEngine engine, final List<ModelIssue> changes) {
		return attributes.stream()
				.map(attribute -> fitAttribute(attribute, location(owner, attribute.name()), engine, changes))
				.toList();
	}

	/**
	 * Ajusta el tipo SQL de un atributo. Un enum no tiene tipo SQL elegido,
	 * así que no cambia.
	 *
	 * @param attribute atributo
	 * @param location  ubicación legible
	 * @param engine    motor, o {@code null}
	 * @param changes   donde se anotan los cambios
	 * @return el mismo atributo o uno con otro tipo SQL
	 */
	private Attribute fitAttribute(final Attribute attribute, final String location, final DatabaseEngine engine,
								   final List<ModelIssue> changes) {
		if (attribute.sqlType() == null) {
			return attribute;
		}
		if (engine == null) {
			return attribute.withSqlType(null);
		}
		ScalarType type = attribute.type().scalar();
		if (engine.hasSqlType(attribute.sqlType(), type)) {
			return attribute;
		}
		Optional<SqlType> replacement = engine.defaultFor(type);
		if (replacement.isEmpty()) {
			return attribute;
		}
		changes.add(issue(IssueSeverity.WARNING, attribute.id(), location, "«" + attribute.sqlType()
				+ "» no existe en " + engine.label() + " para " + type.getJavaType() + ": se cambió por «"
				+ replacement.get().template() + "»"));
		return attribute.withSqlType(replacement.get().template());
	}

	/**
	 * Mensaje de un tipo SQL que el motor no tiene.
	 *
	 * @param engine   motor
	 * @param javaType tipo Java
	 * @param sqlType  plantilla elegida, o {@code null}
	 * @return explicación para el usuario
	 */
	private static String missing(final DatabaseEngine engine, final ScalarType javaType, final String sqlType) {
		if (sqlType == null) {
			return engine.label() + " no tiene un tipo SQL para " + javaType.getJavaType()
					+ ": agréguelo en Bases de datos o elija otro tipo";
		}
		return "El tipo SQL «" + sqlType + "» no existe en " + engine.label() + " para " + javaType.getJavaType()
				+ ": elija uno de la lista";
	}

	/**
	 * Solo los errores.
	 *
	 * @param issues problemas
	 * @return los que son errores, en orden
	 */
	private static List<ModelIssue> errorsOf(final List<ModelIssue> issues) {
		return issues.stream().filter(issue -> issue.severity() == IssueSeverity.ERROR).toList();
	}

	/**
	 * Crea un problema.
	 *
	 * @param severity  gravedad
	 * @param elementId elemento afectado, o {@code null}
	 * @param location  ubicación legible
	 * @param message   explicación
	 * @return el problema
	 */
	private static ModelIssue issue(final IssueSeverity severity, final String elementId, final String location,
									final String message) {
		return new ModelIssue(severity, elementId, location, message);
	}

	/**
	 * Ubicación legible de un atributo.
	 *
	 * @param owner nombre legible de la clase
	 * @param name  nombre del atributo
	 * @return por ejemplo {@code Cliente › nombre}
	 */
	private static String location(final String owner, final String name) {
		return owner + ARROW + (name.isEmpty() ? "(sin nombre)" : name);
	}

	/**
	 * Nombre legible de una entidad.
	 *
	 * @param entity entidad
	 * @return su nombre, o un texto que indica que no tiene
	 */
	private static String label(final Entity entity) {
		return entity.name().isEmpty() ? "(entidad sin nombre)" : entity.name();
	}

	/**
	 * Nombre legible de una superclase.
	 *
	 * @param superclass superclase
	 * @return su nombre, o un texto que indica que no tiene
	 */
	private static String label(final Superclass superclass) {
		return superclass.name().isEmpty() ? "(superclase sin nombre)" : superclass.name();
	}
}