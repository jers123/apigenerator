package org.jers.apigenerator.core.diagram;

import org.jers.apigenerator.core.database.DatabaseEngine;
import org.jers.apigenerator.core.database.ModelSqlTypes;
import org.jers.apigenerator.core.model.Attribute;
import org.jers.apigenerator.core.model.AuditFields;
import org.jers.apigenerator.core.model.Cardinality;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.Entity;
import org.jers.apigenerator.core.model.ModelDerivations;
import org.jers.apigenerator.core.model.ModelNaming;
import org.jers.apigenerator.core.model.Relation;
import org.jers.apigenerator.core.model.RelationMapping;
import org.jers.apigenerator.core.model.Superclass;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Dibuja el diagrama entidad‑relación de un modelo con los tipos SQL de un
 * motor, en Mermaid {@code erDiagram}.
 *
 * <p>Cada entidad es una tabla con el id, la auditoría, los atributos
 * heredados, los propios y las claves foráneas que caen en ella. Las
 * superclases no tienen tabla: sus columnas se repiten en cada tabla que
 * hereda de ellas. Las relaciones N‑N tienen su tabla intermedia. Los enums
 * no tienen tabla: son columnas de texto.</p>
 *
 * <p>Cada columna usa el tipo SQL elegido o, si no hay o el motor no lo
 * tiene, el predeterminado de su tipo Java. Los enums usan el
 * predeterminado de {@code String} con la longitud de su valor más largo.</p>
 *
 * <p>Es tolerante: omite las entidades sin nombre y las relaciones cuyo
 * destino no existe; esos errores los informa el validador. No tiene estado.</p>
 */
public final class ErDiagramRenderer {

	/** Tipo SQL válido como palabra de Mermaid. */
	private static final Pattern TYPE_TOKEN = Pattern.compile("[A-Za-z_][A-Za-z0-9_()\\[\\]-]*");

	/** Caracteres que no puede tener un tipo en Mermaid. */
	private static final Pattern INVALID_TYPE_CHAR = Pattern.compile("[^A-Za-z0-9_()\\[\\]-]");

	/** Tipos SQL del modelo en el motor; no tiene estado. */
	private static final ModelSqlTypes SQL_TYPES = new ModelSqlTypes();

	/** Sangría de las tablas y las líneas. */
	private static final String INDENT = "    ";

	/** Sangría de las columnas. */
	private static final String COLUMN_INDENT = INDENT + INDENT;

	/** Clave primaria. */
	private static final String PRIMARY_KEY = "PK";

	/** Clave foránea. */
	private static final String FOREIGN_KEY = "FK";

	/** Clave única. */
	private static final String UNIQUE_KEY = "UK";

	/** Columna de la tabla intermedia: es parte de la clave primaria y foránea. */
	private static final String JOIN_KEY = PRIMARY_KEY + "," + FOREIGN_KEY;

	/** Nota de las columnas obligatorias. */
	private static final String NOT_NULL = "NOT NULL";

	/** Nombre de la columna del id. */
	private static final String ID_COLUMN = "id";

	/** Línea punteada: la clave foránea no es parte de la clave primaria. */
	private static final String NON_IDENTIFYING = "..";

	/** Línea continua: la clave foránea es parte de la clave primaria. */
	private static final String IDENTIFYING = "--";

	/**
	 * Dibuja el diagrama.
	 *
	 * @param model  modelo, válido o no
	 * @param engine motor cuyos tipos SQL se usan
	 * @return texto Mermaid y tablas con su elemento del modelo
	 * @throws NullPointerException si falta el modelo o el motor
	 */
	public Diagram render(final DomainModel model, final DatabaseEngine engine) {
		Objects.requireNonNull(model, "model es obligatorio");
		Objects.requireNonNull(engine, "engine es obligatorio");
		ModelDerivations derivations = new ModelDerivations(model);
		String idType = SQL_TYPES.idColumnType(engine, model.idSettings());
		Map<String, String> tables = tableNames(model);
		StringBuilder out = new StringBuilder("erDiagram\n");
		List<DiagramNode> nodes = new ArrayList<>();
		for (Entity entity : model.entities()) {
			String table = tables.get(entity.id());
			if (table != null) {
				writeTable(out, table, columnsOf(model, entity, derivations, engine, idType));
				nodes.add(new DiagramNode(table, entity.id()));
			}
		}
		for (Entity declaring : model.entities()) {
			for (Relation relation : declaring.relations()) {
				String source = tables.get(declaring.id());
				String target = tables.get(relation.targetEntityId());
				Optional<RelationMapping> mapping = derivations.mappingOf(relation.id());
				if (source == null || target == null || mapping.isEmpty()) {
					continue;
				}
				if (mapping.get().usesJoinTable()) {
					String join = MermaidText.identifier(mapping.get().joinTable());
					writeTable(out, join, List.of(
							new Column(idType, mapping.get().joinColumn(), JOIN_KEY, true),
							new Column(idType, mapping.get().inverseJoinColumn(), JOIN_KEY, true)));
					nodes.add(new DiagramNode(join, declaring.id()));
					relationship(out, source, "||", IDENTIFYING, "o{", join, relation.name());
					relationship(out, target, "||", IDENTIFYING, "o{", join,
							relation.bidirectional() ? relation.inverseName() : relation.name());
				} else {
					foreignKeyRelationship(out, relation, source, target);
				}
			}
		}
		return new Diagram(out.toString(), nodes);
	}

	/**
	 * Identificador de la tabla de cada entidad con nombre.
	 *
	 * @param model modelo
	 * @return tabla por id interno de entidad, en el orden del modelo
	 */
	private static Map<String, String> tableNames(final DomainModel model) {
		Map<String, String> tables = new LinkedHashMap<>();
		for (Entity entity : model.entities()) {
			if (!entity.name().isEmpty()) {
				tables.put(entity.id(), MermaidText.identifier(entity.effectiveTableName()));
			}
		}
		return tables;
	}

	/**
	 * Columnas de la tabla de una entidad: id, auditoría, atributos
	 * heredados desde la raíz, atributos propios y claves foráneas.
	 *
	 * @param model       modelo
	 * @param entity      entidad
	 * @param derivations derivaciones del modelo
	 * @param engine      motor
	 * @param idType      tipo SQL del id
	 * @return columnas en orden
	 */
	private static List<Column> columnsOf(final DomainModel model, final Entity entity,
										  final ModelDerivations derivations, final DatabaseEngine engine,
										  final String idType) {
		List<Column> columns = new ArrayList<>();
		columns.add(new Column(idType, ID_COLUMN, PRIMARY_KEY, true));
		AuditFields audit = model.audit();
		String auditType = SQL_TYPES.columnType(engine, ModelSqlTypes.AUDIT_TYPE, null, null, null, null);
		if (audit.createdAt()) {
			columns.add(new Column(auditType, ModelNaming.snakeCase(AuditFields.CREATED_AT), "", true));
		}
		if (audit.updatedAt()) {
			columns.add(new Column(auditType, ModelNaming.snakeCase(AuditFields.UPDATED_AT), "", false));
		}
		for (Superclass ancestor : model.lineage(entity.superclassId()).reversed()) {
			ancestor.attributes().forEach(attribute -> addAttribute(columns, model, attribute, engine));
		}
		entity.attributes().forEach(attribute -> addAttribute(columns, model, attribute, engine));
		for (Entity declaring : model.entities()) {
			for (Relation relation : declaring.relations()) {
				derivations.mappingOf(relation.id())
						.filter(mapping -> !mapping.usesJoinTable() && mapping.ownerEntityId().equals(entity.id()))
						.ifPresent(mapping -> columns.add(new Column(idType, mapping.joinColumn(),
								relation.cardinality() == Cardinality.ONE_TO_ONE
										? FOREIGN_KEY + "," + UNIQUE_KEY
										: FOREIGN_KEY,
								relation.required() && relation.cardinality().allowsRequired())));
			}
		}
		return columns;
	}

	/**
	 * Agrega la columna de un atributo con el tipo del motor.
	 *
	 * @param columns   columnas de la tabla
	 * @param model     modelo, para la longitud de los enums
	 * @param attribute atributo; se omite si no tiene nombre
	 * @param engine    motor
	 */
	private static void addAttribute(final List<Column> columns, final DomainModel model, final Attribute attribute,
									 final DatabaseEngine engine) {
		if (attribute.name().isEmpty()) {
			return;
		}
		columns.add(new Column(SQL_TYPES.attributeColumnType(engine, model, attribute),
				attribute.effectiveColumnName(), attribute.unique() ? UNIQUE_KEY : "", attribute.required()));
	}

	/**
	 * Escribe una tabla con sus columnas. Si el tipo no es válido como
	 * palabra de Mermaid, se muestra adaptado y el exacto va en el comentario.
	 *
	 * @param out     texto del diagrama
	 * @param table   identificador de la tabla
	 * @param columns columnas en orden
	 */
	private static void writeTable(final StringBuilder out, final String table, final List<Column> columns) {
		out.append(INDENT).append(table).append(" {\n");
		for (Column column : columns) {
			if (column.name() == null || column.name().isEmpty()) {
				continue;
			}
			String token = typeToken(column.type());
			List<String> notes = new ArrayList<>();
			if (!token.equals(column.type())) {
				notes.add(column.type());
			}
			if (column.notNull()) {
				notes.add(NOT_NULL);
			}
			out.append(COLUMN_INDENT).append(token).append(' ').append(MermaidText.identifier(column.name()));
			if (!column.keys().isEmpty()) {
				out.append(' ').append(column.keys());
			}
			if (!notes.isEmpty()) {
				out.append(' ').append(MermaidText.quoted(String.join(", ", notes)));
			}
			out.append('\n');
		}
		out.append(INDENT).append("}\n");
	}

	/**
	 * Escribe la línea de una relación con clave foránea: N‑1 y 1‑1 desde el
	 * lado "uno" (el destino); 1‑N desde la entidad que la declara.
	 *
	 * @param out      texto del diagrama
	 * @param relation relación
	 * @param source   tabla de la entidad que la declara
	 * @param target   tabla de la entidad destino
	 */
	private static void foreignKeyRelationship(final StringBuilder out, final Relation relation,
											   final String source, final String target) {
		if (relation.cardinality() == Cardinality.ONE_TO_MANY) {
			relationship(out, source, "|o", NON_IDENTIFYING, "o{", target, relation.name());
			return;
		}
		String one = relation.required() ? "||" : "|o";
		String other = relation.cardinality() == Cardinality.ONE_TO_ONE ? "o|" : "o{";
		relationship(out, target, one, NON_IDENTIFYING, other, source, relation.name());
	}

	/**
	 * Escribe una línea entre dos tablas.
	 *
	 * @param out       texto del diagrama
	 * @param left      tabla de la izquierda
	 * @param leftCard  cardinalidad del lado izquierdo, por ejemplo <code>||</code>
	 * @param line      <code>--</code> o <code>..</code>
	 * @param rightCard cardinalidad del lado derecho, por ejemplo <code>o{</code>
	 * @param right     tabla de la derecha
	 * @param label     etiqueta
	 */
	private static void relationship(final StringBuilder out, final String left, final String leftCard,
									 final String line, final String rightCard, final String right,
									 final String label) {
		out.append(INDENT).append(left).append(' ').append(leftCard).append(line).append(rightCard)
				.append(' ').append(right).append(" : ").append(MermaidText.quoted(label)).append('\n');
	}

	/**
	 * Tipo SQL como palabra de Mermaid.
	 *
	 * @param type tipo exacto, por ejemplo {@code numeric(12,2)}
	 * @return el mismo tipo si es válido; si no, con {@code _} en lugar de
	 *         cada carácter no válido, por ejemplo {@code numeric(12_2)}
	 */
	private static String typeToken(final String type) {
		if (TYPE_TOKEN.matcher(type).matches()) {
			return type;
		}
		String token = INVALID_TYPE_CHAR.matcher(type).replaceAll("_");
		return Character.isLetter(token.charAt(0)) || token.charAt(0) == '_' ? token : "_" + token;
	}

	/**
	 * Columna de una tabla.
	 *
	 * @param type    tipo SQL exacto
	 * @param name    nombre de la columna
	 * @param keys    claves, por ejemplo {@code PK} o {@code FK,UK}; vacío si no tiene
	 * @param notNull si es obligatoria
	 */
	private record Column(String type, String name, String keys, boolean notNull) {
	}
}