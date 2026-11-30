package org.jers.apigenerator.core.diagram;

import org.jers.apigenerator.core.model.Attribute;
import org.jers.apigenerator.core.model.AuditFields;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.Entity;
import org.jers.apigenerator.core.model.IdPlacement;
import org.jers.apigenerator.core.model.InverseRelation;
import org.jers.apigenerator.core.model.ModelDerivations;
import org.jers.apigenerator.core.model.Relation;
import org.jers.apigenerator.core.model.Superclass;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Dibuja el diagrama de clases de un modelo con los tipos Java, en Mermaid
 * {@code classDiagram}.
 *
 * <p>Las superclases llevan {@code <<MappedSuperclass>>} y las entidades
 * {@code <<Entity>>}; la herencia se dibuja con flechas. El id y la
 * auditoría van en la superclase raíz o en cada entidad, según el modelo.
 * Los miembros siguen la notación UML {@code -nombre : Tipo}. Cada relación
 * aparece como campo en las dos clases si es bidireccional, y como una línea
 * con sus multiplicidades.</p>
 *
 * <p>Es tolerante: omite las clases sin nombre y las relaciones cuyo
 * destino no existe. No tiene estado.</p>
 */
public final class ClassDiagramRenderer {

	/** Estereotipo de las entidades. */
	static final String ENTITY = "Entity";

	/** Estereotipo de las superclases. */
	static final String MAPPED_SUPERCLASS = "MappedSuperclass";

	/** Sangría de las clases y las líneas. */
	private static final String INDENT = "    ";

	/** Sangría de los miembros. */
	private static final String MEMBER_INDENT = INDENT + INDENT;

	/** Visibilidad privada de UML. */
	private static final String PRIVATE = "-";

	/** Separador UML entre el nombre y el tipo. */
	private static final String TYPE_SEPARATOR = " : ";

	/** Tipo de un atributo enum; los enums aún no están disponibles. */
	private static final String ENUM_TYPE = "Enum";

	/**
	 * Dibuja el diagrama.
	 *
	 * @param model modelo, válido o no
	 * @return texto Mermaid y clases con su elemento del modelo
	 * @throws NullPointerException si falta el modelo
	 */
	public Diagram render(final DomainModel model) {
		Objects.requireNonNull(model, "model es obligatorio");
		ModelDerivations derivations = new ModelDerivations(model);
		Map<String, String> names = classNames(model);
		boolean idInRoot = model.idSettings().placement() == IdPlacement.ROOT_SUPERCLASS;
		StringBuilder out = new StringBuilder("classDiagram\n");
		List<DiagramNode> nodes = new ArrayList<>();

		for (Superclass superclass : model.superclasses()) {
			String name = names.get(superclass.id());
			if (name == null) {
				continue;
			}
			List<String> members = new ArrayList<>();
			if (idInRoot && superclass.parentId() == null) {
				members.addAll(baseMembers(model));
			}
			superclass.attributes().forEach(attribute -> addAttribute(members, attribute));
			writeClass(out, name, MAPPED_SUPERCLASS, members);
			nodes.add(new DiagramNode(name, superclass.id()));
		}

		for (Entity entity : model.entities()) {
			String name = names.get(entity.id());
			if (name == null) {
				continue;
			}
			List<String> members = new ArrayList<>();
			if (!idInRoot) {
				members.addAll(baseMembers(model));
			}
			entity.attributes().forEach(attribute -> addAttribute(members, attribute));
			for (Relation relation : entity.relations()) {
				String target = names.get(relation.targetEntityId());
				if (target != null && !relation.name().isEmpty()) {
					members.add(member(relation.name(), typeOf(target, relation.cardinality().toMany())));
				}
			}
			for (InverseRelation inverse : derivations.inversesOf(entity.id())) {
				String source = names.get(inverse.sourceEntityId());
				if (source != null) {
					members.add(member(inverse.name(), typeOf(source, inverse.cardinality().toMany())));
				}
			}
			writeClass(out, name, ENTITY, members);
			nodes.add(new DiagramNode(name, entity.id()));
		}

		for (Superclass superclass : model.superclasses()) {
			inheritance(out, names, superclass.parentId(), superclass.id());
		}
		for (Entity entity : model.entities()) {
			inheritance(out, names, entity.superclassId(), entity.id());
		}
		for (Entity declaring : model.entities()) {
			for (Relation relation : declaring.relations()) {
				String source = names.get(declaring.id());
				String target = names.get(relation.targetEntityId());
				if (source != null && target != null && derivations.mappingOf(relation.id()).isPresent()) {
					relationLine(out, relation, source, target);
				}
			}
		}
		return new Diagram(out.toString(), nodes);
	}

	/**
	 * Identificador de cada superclase y entidad con nombre.
	 *
	 * @param model modelo
	 * @return clase por id interno, en el orden del modelo
	 */
	private static Map<String, String> classNames(final DomainModel model) {
		Map<String, String> names = new LinkedHashMap<>();
		for (Superclass superclass : model.superclasses()) {
			if (!superclass.name().isEmpty()) {
				names.put(superclass.id(), MermaidText.identifier(superclass.name()));
			}
		}
		for (Entity entity : model.entities()) {
			if (!entity.name().isEmpty()) {
				names.put(entity.id(), MermaidText.identifier(entity.name()));
			}
		}
		return names;
	}

	/**
	 * Id y auditoría, en la clase que los declara.
	 *
	 * @param model modelo
	 * @return miembros en orden
	 */
	private static List<String> baseMembers(final DomainModel model) {
		List<String> members = new ArrayList<>();
		members.add(member("id", model.idSettings().type().getJavaType()));
		String auditType = ModelDiagrams.AUDIT_TYPE.getJavaType();
		if (model.audit().createdAt()) {
			members.add(member(AuditFields.CREATED_AT, auditType));
		}
		if (model.audit().updatedAt()) {
			members.add(member(AuditFields.UPDATED_AT, auditType));
		}
		return members;
	}

	/**
	 * Agrega el miembro de un atributo.
	 *
	 * @param members   miembros de la clase
	 * @param attribute atributo; se omite si no tiene nombre
	 */
	private static void addAttribute(final List<String> members, final Attribute attribute) {
		if (!attribute.name().isEmpty()) {
			members.add(member(attribute.name(),
					attribute.type().usesEnum() ? ENUM_TYPE : attribute.type().scalar().getJavaType()));
		}
	}

	/**
	 * Miembro privado en notación UML.
	 *
	 * @param name nombre
	 * @param type tipo Java
	 * @return por ejemplo {@code -nombre : String}
	 */
	private static String member(final String name, final String type) {
		return PRIVATE + MermaidText.identifier(name) + TYPE_SEPARATOR + type;
	}

	/**
	 * Tipo del campo de una relación.
	 *
	 * @param className clase del otro lado
	 * @param toMany    si es una colección
	 * @return la clase, o {@code List~Clase~} si es una colección; Mermaid
	 *         lo dibuja como {@code List<Clase>}
	 */
	private static String typeOf(final String className, final boolean toMany) {
		return toMany ? "List~" + className + "~" : className;
	}

	/**
	 * Escribe una clase con su estereotipo y sus miembros.
	 *
	 * @param out        texto del diagrama
	 * @param name       identificador de la clase
	 * @param stereotype estereotipo, sin los signos
	 * @param members    miembros en orden
	 */
	private static void writeClass(final StringBuilder out, final String name, final String stereotype,
								   final List<String> members) {
		out.append(INDENT).append("class ").append(name).append(" {\n");
		out.append(MEMBER_INDENT).append("<<").append(stereotype).append(">>\n");
		members.forEach(member -> out.append(MEMBER_INDENT).append(member).append('\n'));
		out.append(INDENT).append("}\n");
	}

	/**
	 * Escribe la flecha de herencia si las dos clases existen.
	 *
	 * @param out      texto del diagrama
	 * @param names    clases por id interno
	 * @param parentId id interno de la superclase padre, o {@code null}
	 * @param childId  id interno de la clase hija
	 */
	private static void inheritance(final StringBuilder out, final Map<String, String> names, final String parentId,
									final String childId) {
		String parent = parentId == null ? null : names.get(parentId);
		String child = names.get(childId);
		if (parent != null && child != null) {
			out.append(INDENT).append(parent).append(" <|-- ").append(child).append('\n');
		}
	}

	/**
	 * Escribe la línea de una relación: una flecha si es unidireccional, o
	 * una línea sin flecha con los dos nombres si es bidireccional.
	 *
	 * @param out      texto del diagrama
	 * @param relation relación
	 * @param source   clase que la declara
	 * @param target   clase destino
	 */
	private static void relationLine(final StringBuilder out, final Relation relation, final String source,
									 final String target) {
		String label = relation.bidirectional()
				? relation.name() + " / " + relation.inverseName()
				: relation.name();
		out.append(INDENT).append(source)
				.append(" \"").append(sourceEnd(relation)).append("\" ")
				.append(relation.bidirectional() ? "--" : "-->")
				.append(" \"").append(targetEnd(relation)).append("\" ")
				.append(target);
		if (!label.isBlank()) {
			out.append(" : ").append(MermaidText.label(label));
		}
		out.append('\n');
	}

	/**
	 * Multiplicidad del lado que declara la relación: cuántos hay por cada destino.
	 *
	 * @param relation relación
	 * @return {@code *} o {@code 0..1}
	 */
	private static String sourceEnd(final Relation relation) {
		return switch (relation.cardinality()) {
			case MANY_TO_ONE, MANY_TO_MANY -> "*";
			case ONE_TO_ONE, ONE_TO_MANY -> "0..1";
		};
	}

	/**
	 * Multiplicidad del lado destino: cuántos hay por cada uno que declara.
	 *
	 * @param relation relación
	 * @return {@code 1}, {@code 0..1} o {@code *}
	 */
	private static String targetEnd(final Relation relation) {
		return switch (relation.cardinality()) {
			case MANY_TO_ONE, ONE_TO_ONE -> relation.required() ? "1" : "0..1";
			case ONE_TO_MANY, MANY_TO_MANY -> "*";
		};
	}
}