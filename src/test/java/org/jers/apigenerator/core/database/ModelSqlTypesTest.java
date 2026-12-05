package org.jers.apigenerator.core.database;

import org.jers.apigenerator.core.model.Attribute;
import org.jers.apigenerator.core.model.AttributeConstraints;
import org.jers.apigenerator.core.model.AttributeType;
import org.jers.apigenerator.core.model.AuditFields;
import org.jers.apigenerator.core.model.DomainModel;
import org.jers.apigenerator.core.model.Entity;
import org.jers.apigenerator.core.model.EnumValue;
import org.jers.apigenerator.core.model.IdGeneration;
import org.jers.apigenerator.core.model.IdPlacement;
import org.jers.apigenerator.core.model.IdSettings;
import org.jers.apigenerator.core.model.IssueSeverity;
import org.jers.apigenerator.core.model.ModelEnum;
import org.jers.apigenerator.core.model.ModelIssue;
import org.jers.apigenerator.core.model.ScalarType;
import org.jers.apigenerator.core.model.Superclass;
import org.jers.apigenerator.testsupport.InMemoryDatabaseEngineRepository;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ModelSqlTypesTest {

	private static final ModelSqlTypes SQL_TYPES = new ModelSqlTypes();

	/** PostgreSQL con alternativas; {@code text} y {@code numeric(19,0)} no sirven como id; sin Boolean. */
	private static final DatabaseEngine POSTGRESQL = InMemoryDatabaseEngineRepository.postgresql().withSqlTypes(List.of(
			SqlType.defaultOf(ScalarType.STRING, "varchar({length})"),
			new SqlType("text", ScalarType.STRING, false, false),
			SqlType.defaultOf(ScalarType.LONG, "bigint"),
			new SqlType("numeric(19,0)", ScalarType.LONG, false, false),
			SqlType.defaultOf(ScalarType.LOCAL_DATE, "date"),
			SqlType.defaultOf(ScalarType.BIG_DECIMAL, "numeric({precision},{scale})"),
			SqlType.alternativeOf(ScalarType.BIG_DECIMAL, "numeric"),
			SqlType.defaultOf(ScalarType.INSTANT, "timestamp with time zone")));

	/** Oracle sin varchar, sin Instant ni Boolean. */
	private static final DatabaseEngine ORACLE = new DatabaseEngine("oracle", "Oracle", "oracle-driver", false, 1521,
			"system", "jdbc:oracle:thin:@//{host}:{port}/{database}").withSqlTypes(List.of(
			SqlType.defaultOf(ScalarType.STRING, "varchar2({length} char)"),
			SqlType.defaultOf(ScalarType.LONG, "number(19,0)"),
			SqlType.defaultOf(ScalarType.LOCAL_DATE, "date"),
			SqlType.defaultOf(ScalarType.BIG_DECIMAL, "number({precision},{scale})")));

	/** Motor sin ningún tipo para String. */
	private static final DatabaseEngine WITHOUT_TEXT = POSTGRESQL.withSqlTypes(List.of(
			SqlType.defaultOf(ScalarType.LONG, "bigint")));

	/** MySQL con textos de id cortos y largos; en utf8mb4 la clave admite 768 caracteres. */
	private static final DatabaseEngine MYSQL = new DatabaseEngine("mysql", "MySQL", "mysql-driver", false, 3306,
			"root", "jdbc:mysql://{host}:{port}/{database}").withSqlTypes(List.of(
			new SqlType("varchar({length})", ScalarType.STRING, true, true),
			new SqlType("varchar(768)", ScalarType.STRING, false, true),
			new SqlType("varchar(1000)", ScalarType.STRING, false, true)));

	/** SQL Server: la clave admite 900 bytes, que son 450 caracteres nacionales. */
	private static final DatabaseEngine SQL_SERVER = new DatabaseEngine("sql-server", "SQL Server", "mssql-driver",
			false, 1433, "sa", "jdbc:sqlserver://{host}:{port};databaseName={database}").withSqlTypes(List.of(
			new SqlType("nvarchar({length})", ScalarType.STRING, true, true),
			new SqlType("nvarchar(500)", ScalarType.STRING, false, true),
			new SqlType("varchar(500)", ScalarType.STRING, false, true)));

	/** Enum con «CANCELADO» como valor más largo: 9 caracteres. */
	private static final ModelEnum STATUS = new ModelEnum("n-estado", "EstadoPedido", List.of(
			new EnumValue("v-1", "PENDIENTE", null),
			new EnumValue("v-2", "PAGADO", null),
			new EnumValue("v-3", "CANCELADO", null)));

	private static Attribute attribute(final String name, final ScalarType type, final String sqlType) {
		return new Attribute("a-" + name, name, null, AttributeType.of(type), false, false, null, sqlType);
	}

	private static Attribute withConstraints(final String name, final ScalarType type, final String sqlType,
											 final AttributeConstraints constraints) {
		return new Attribute("a-" + name, name, null, AttributeType.of(type), false, false, constraints, sqlType);
	}

	private static Attribute enumAttribute(final String enumId) {
		return new Attribute("a-estado", "estado", null, new AttributeType(null, enumId), false, false, null);
	}

	private static DomainModel model(final IdSettings id, final AuditFields audit, final Attribute... attributes) {
		return new DomainModel(id, audit, List.of(),
				List.of(new Entity("e-cliente", "Cliente", null, null, null, List.of(attributes), List.of())),
				List.of(STATUS));
	}

	private static DomainModel model(final Attribute... attributes) {
		return model(IdSettings.defaults(), AuditFields.none(), attributes);
	}

	private static IdSettings longId(final String sqlType) {
		return new IdSettings(ScalarType.LONG, IdGeneration.IDENTITY, IdPlacement.ENTITY, sqlType);
	}

	private static IdSettings stringId(final String sqlType) {
		return new IdSettings(ScalarType.STRING, IdGeneration.ASSIGNED, IdPlacement.ENTITY, sqlType);
	}

	// ── Resolver ─────────────────────────────────────────────────────

	@Test
	void withoutSqlTypeTheDefaultIsUsedAndWithOneItsRow() {
		assertThat(SQL_TYPES.resolve(POSTGRESQL, ScalarType.STRING, null)).map(SqlType::template)
				.contains("varchar({length})");
		assertThat(SQL_TYPES.resolve(POSTGRESQL, ScalarType.STRING, "text")).map(SqlType::template)
				.contains("text");
	}

	@Test
	void aSqlTypeOfAnotherJavaTypeOrUnknownIsNotFound() {
		assertThat(SQL_TYPES.resolve(POSTGRESQL, ScalarType.TEXT, "text")).isEmpty();
		assertThat(SQL_TYPES.resolve(POSTGRESQL, ScalarType.STRING, "citext")).isEmpty();
		assertThat(SQL_TYPES.resolve(POSTGRESQL, ScalarType.BOOLEAN, null)).isEmpty();
	}

	@Test
	void theColumnTypeFallsBackToTheDefaultAndThenToAnsi() {
		assertThat(SQL_TYPES.columnType(POSTGRESQL, ScalarType.STRING, "text", 80, null, null)).isEqualTo("text");
		assertThat(SQL_TYPES.columnType(POSTGRESQL, ScalarType.STRING, "citext", 80, null, null))
				.isEqualTo("varchar(80)");
		assertThat(SQL_TYPES.columnType(POSTGRESQL, ScalarType.BOOLEAN, null, null, null, null)).isEqualTo("boolean");
		assertThat(SQL_TYPES.idColumnType(POSTGRESQL, longId("numeric(19,0)"))).isEqualTo("numeric(19,0)");
	}

	@Test
	void anAttributeUsesItsChosenTypeWithItsConstraints() {
		Attribute bio = withConstraints("bio", ScalarType.STRING, null,
				new AttributeConstraints(null, 120, null, null, null, null, null, false, null));

		assertThat(SQL_TYPES.attributeColumnType(POSTGRESQL, model(bio), bio)).isEqualTo("varchar(120)");
	}

	@Test
	void anEnumIsStoredAsTextWithTheLengthOfItsLongestValue() {
		Attribute status = enumAttribute("n-estado");

		assertThat(SQL_TYPES.attributeColumnType(ORACLE, model(status), status)).isEqualTo("varchar2(9 char)");
		assertThat(SQL_TYPES.attributeColumnType(POSTGRESQL, model(status), status)).isEqualTo("varchar(9)");
	}

	@Test
	void anEnumThatDoesNotExistUsesTheDefaultLength() {
		Attribute status = enumAttribute("n-nada");

		assertThat(SQL_TYPES.attributeColumnType(ORACLE, model(status), status)).isEqualTo("varchar2(255 char)");
	}

	// ── Validar ──────────────────────────────────────────────────────

	@Test
	void aModelWithTypesOfTheEngineHasNoIssues() {
		DomainModel model = model(attribute("nombre", ScalarType.STRING, null),
				attribute("bio", ScalarType.STRING, "text"), attribute("fecha", ScalarType.LOCAL_DATE, "date"));

		assertThat(SQL_TYPES.validate(model, POSTGRESQL)).isEmpty();
	}

	@Test
	void aChosenSqlTypeThatTheEngineDoesNotHaveIsAnError() {
		assertThat(SQL_TYPES.validate(model(attribute("nombre", ScalarType.STRING, "citext")), POSTGRESQL))
				.singleElement()
				.satisfies(issue -> {
					assertThat(issue.severity()).isEqualTo(IssueSeverity.ERROR);
					assertThat(issue.elementId()).isEqualTo("a-nombre");
					assertThat(issue.location()).isEqualTo("Cliente › nombre");
					assertThat(issue.message()).contains("«citext» no existe en PostgreSQL");
				});
	}

	@Test
	void aJavaTypeWithoutSqlTypesInTheEngineIsAnError() {
		assertThat(SQL_TYPES.validate(model(attribute("activo", ScalarType.BOOLEAN, null)), POSTGRESQL))
				.singleElement()
				.extracting(ModelIssue::message).asString()
				.contains("PostgreSQL no tiene un tipo SQL para " + ScalarType.BOOLEAN.getJavaType());
	}

	@Test
	void theIdNeedsASqlTypeThatServesAsId() {
		assertThat(SQL_TYPES.validate(model(longId("numeric(19,0)"), AuditFields.none()), POSTGRESQL))
				.singleElement()
				.satisfies(issue -> {
					assertThat(issue.location()).isEqualTo("Id");
					assertThat(issue.message()).contains("no está marcado para servir como id");
				});
		assertThat(SQL_TYPES.validate(model(longId("serial8"), AuditFields.none()), POSTGRESQL))
				.singleElement()
				.extracting(ModelIssue::message).asString()
				.contains("«serial8» no existe en PostgreSQL");
	}

	@Test
	void aTextIdLongerThanTheKeyOfMysqlIsAWarning() {
		assertThat(SQL_TYPES.validate(model(stringId("varchar(1000)"), AuditFields.none()), MYSQL))
				.singleElement()
				.satisfies(issue -> {
					assertThat(issue.severity()).isEqualTo(IssueSeverity.WARNING);
					assertThat(issue.elementId()).isNull();
					assertThat(issue.location()).isEqualTo("Id");
					assertThat(issue.message()).contains("«varchar(1000)»").contains("768 caracteres")
							.contains("3072 bytes");
				});
		assertThat(SQL_TYPES.validate(model(stringId("varchar(768)"), AuditFields.none()), MYSQL)).isEmpty();
		assertThat(SQL_TYPES.validate(model(stringId(null), AuditFields.none()), MYSQL))
				.as("sin longitud escrita, el id usa 255 caracteres")
				.isEmpty();
	}

	@Test
	void inSqlServerTheLimitOfATextIdDependsOnWhetherItIsNational() {
		assertThat(SQL_TYPES.validate(model(stringId("nvarchar(500)"), AuditFields.none()), SQL_SERVER))
				.singleElement()
				.extracting(ModelIssue::message).asString()
				.contains("450 caracteres");
		assertThat(SQL_TYPES.validate(model(stringId("varchar(500)"), AuditFields.none()), SQL_SERVER)).isEmpty();
	}

	@Test
	void theKeyLimitOnlyAppliesToTextIdsOfTheEnginesThatHaveIt() {
		DatabaseEngine postgresqlWithLongText = InMemoryDatabaseEngineRepository.postgresql().withSqlTypes(List.of(
				new SqlType("varchar({length})", ScalarType.STRING, true, true),
				new SqlType("varchar(5000)", ScalarType.STRING, false, true)));

		assertThat(SQL_TYPES.validate(model(stringId("varchar(5000)"), AuditFields.none()), postgresqlWithLongText))
				.isEmpty();
		assertThat(SQL_TYPES.validate(model(longId(null), AuditFields.none()), POSTGRESQL)).isEmpty();
	}

	@Test
	void theAuditNeedsASqlTypeForInstant() {
		DomainModel model = model(IdSettings.defaults(), new AuditFields(true, false));

		assertThat(SQL_TYPES.validate(model, POSTGRESQL)).isEmpty();
		assertThat(SQL_TYPES.validate(model, ORACLE)).singleElement()
				.extracting(ModelIssue::location).isEqualTo("Auditoría");
	}

	@Test
	void constraintsThatTheColumnDoesNotUseAreWarnings() {
		DomainModel model = model(
				withConstraints("bio", ScalarType.STRING, "text",
						new AttributeConstraints(null, 500, null, null, null, null, null, false, null)),
				withConstraints("total", ScalarType.BIG_DECIMAL, "numeric",
						new AttributeConstraints(null, null, null, null, 10, 2, null, false, null)),
				withConstraints("nombre", ScalarType.STRING, null,
						new AttributeConstraints(null, 80, null, null, null, null, null, false, null)));

		assertThat(SQL_TYPES.validate(model, POSTGRESQL))
				.allMatch(issue -> issue.severity() == IssueSeverity.WARNING)
				.extracting(ModelIssue::elementId)
				.containsExactly("a-bio", "a-total");
	}

	@Test
	void anEnumOnlyNeedsATextTypeInTheEngine() {
		assertThat(SQL_TYPES.validate(model(enumAttribute("n-estado")), POSTGRESQL)).isEmpty();
		assertThat(SQL_TYPES.validate(model(enumAttribute("n-estado")), WITHOUT_TEXT))
				.singleElement()
				.satisfies(issue -> {
					assertThat(issue.severity()).isEqualTo(IssueSeverity.ERROR);
					assertThat(issue.elementId()).isEqualTo("a-estado");
					assertThat(issue.message()).contains("el de las columnas de los enums");
				});
	}

	@Test
	void attributesOfSuperclassesAreCheckedToo() {
		DomainModel model = new DomainModel(IdSettings.defaults(), AuditFields.none(),
				List.of(new Superclass("s-base", "Base", null, List.of(attribute("codigo", ScalarType.STRING, "citext")))),
				List.of());

		assertThat(SQL_TYPES.validate(model, POSTGRESQL)).singleElement()
				.extracting(ModelIssue::location).isEqualTo("Base › codigo");
	}

	// ── Ajustar ──────────────────────────────────────────────────────

	@Test
	void fitKeepsWhatTheEngineHasAndChangesTheRestToTheDefault() {
		DomainModel model = model(attribute("nombre", ScalarType.STRING, "varchar({length})"),
				attribute("fecha", ScalarType.LOCAL_DATE, "date"), attribute("email", ScalarType.STRING, null));

		SqlTypeFit fit = SQL_TYPES.fit(model, ORACLE);

		assertThat(fit.model().entities().getFirst().attributes()).extracting(Attribute::sqlType)
				.containsExactly("varchar2({length} char)", "date", null);
		assertThat(fit.changes()).singleElement().satisfies(change -> {
			assertThat(change.severity()).isEqualTo(IssueSeverity.WARNING);
			assertThat(change.elementId()).isEqualTo("a-nombre");
			assertThat(change.message()).contains("«varchar({length})» no existe en Oracle")
					.contains("«varchar2({length} char)»");
		});
	}

	@Test
	void fitGivesTheIdARowThatServesAsId() {
		SqlTypeFit samEngine = SQL_TYPES.fit(model(longId("numeric(19,0)"), AuditFields.none()), POSTGRESQL);
		SqlTypeFit otherEngine = SQL_TYPES.fit(model(longId("bigint"), AuditFields.none()), ORACLE);

		assertThat(samEngine.model().idSettings().sqlType()).isEqualTo("bigint");
		assertThat(samEngine.changes()).singleElement().extracting(ModelIssue::location).isEqualTo("Id");
		assertThat(otherEngine.model().idSettings().sqlType()).isEqualTo("number(19,0)");
	}

	@Test
	void fitKeepsTheEnumsAndTheirAttributes() {
		DomainModel model = model(attribute("nombre", ScalarType.STRING, "text"), enumAttribute("n-estado"));

		SqlTypeFit fit = SQL_TYPES.fit(model, ORACLE);

		assertThat(fit.model().enums()).containsExactly(STATUS);
		assertThat(fit.model().entities().getFirst().attributes().get(1)).isEqualTo(enumAttribute("n-estado"));
		assertThat(SQL_TYPES.fit(model, null).model().enums()).containsExactly(STATUS);
	}

	@Test
	void whatCannotBeChangedIsLeftForTheValidator() {
		DomainModel model = model(attribute("activo", ScalarType.BOOLEAN, "bit"));

		SqlTypeFit fit = SQL_TYPES.fit(model, ORACLE);

		assertThat(fit.model()).isEqualTo(model);
		assertThat(fit.changes()).isEmpty();
		assertThat(SQL_TYPES.validate(fit.model(), ORACLE)).singleElement()
				.extracting(ModelIssue::severity).isEqualTo(IssueSeverity.ERROR);
	}

	@Test
	void withoutAnEngineFitRemovesEverySqlType() {
		DomainModel model = new DomainModel(longId("bigint"), AuditFields.none(),
				List.of(new Superclass("s-base", "Base", null, List.of(attribute("codigo", ScalarType.STRING, "text")))),
				List.of(new Entity("e-cliente", "Cliente", null, null, null, "s-base",
						List.of(attribute("nombre", ScalarType.STRING, "text")), List.of())));

		SqlTypeFit fit = SQL_TYPES.fit(model, null);

		assertThat(fit.model().idSettings().sqlType()).isNull();
		assertThat(fit.model().superclasses().getFirst().attributes().getFirst().sqlType()).isNull();
		assertThat(fit.model().entities().getFirst().attributes().getFirst().sqlType()).isNull();
		assertThat(fit.model().entities().getFirst().superclassId()).isEqualTo("s-base");
		assertThat(fit.changes()).isEmpty();
	}

	@Test
	void aModelThatAlreadyFitsDoesNotChange() {
		DomainModel model = model(longId("bigint"), AuditFields.none(), attribute("bio", ScalarType.STRING, "text"));

		assertThat(SQL_TYPES.fit(model, POSTGRESQL).model()).isEqualTo(model);
	}

	// ── Bases del proyecto ───────────────────────────────────────────

	@Test
	void withoutADevelopmentDatabaseNothingIsChecked() {
		assertThat(SQL_TYPES.checkDatabases(model(attribute("nombre", ScalarType.STRING, "citext")), null, null))
				.isEqualTo(DatabaseTypesCheck.none());
	}

	@Test
	void theTestDatabaseGetsTheModelFittedToItsEngineAndItsOwnErrors() {
		DomainModel model = model(IdSettings.defaults(), new AuditFields(true, false),
				attribute("nombre", ScalarType.STRING, "text"));

		DatabaseTypesCheck check = SQL_TYPES.checkDatabases(model, POSTGRESQL, ORACLE);

		assertThat(check.testChanges()).singleElement().extracting(ModelIssue::elementId).isEqualTo("a-nombre");
		assertThat(check.errors()).singleElement().satisfies(error -> {
			assertThat(error.location()).isEqualTo("Auditoría");
			assertThat(error.message()).startsWith("En la base de pruebas (Oracle): ");
		});
	}

	@Test
	void theKeyLengthWarningDoesNotStopThePlan() {
		DatabaseTypesCheck check = SQL_TYPES.checkDatabases(model(stringId("varchar(1000)"), AuditFields.none()),
				MYSQL, null);

		assertThat(check.errors()).isEmpty();
	}

	@Test
	void aTestDatabaseWithTheSameEngineIsNotCheckedTwice() {
		DatabaseTypesCheck check = SQL_TYPES.checkDatabases(model(attribute("nombre", ScalarType.STRING, "citext")),
				POSTGRESQL, POSTGRESQL);

		assertThat(check.errors()).hasSize(1);
		assertThat(check.testChanges()).isEmpty();
	}
}