# Tipos de datos SQL → Java: H2, Db2, MariaDB, MySQL, Oracle, PostgreSQL, SQL Server

<!-- resumen: El tipo Java más preciso para cada tipo de columna de H2, Db2, MariaDB, MySQL, Oracle, PostgreSQL y SQL Server. -->
<!-- categoría: Bases de datos -->

Nov 22, 2026 · revisado Nov 29, 2026 · @Julian Enrique Rodriguez Saavedra

## Criterios

El tipo Java "más preciso" es el que guarda todo el rango y la precisión del tipo SQL sin pérdida. Para fechas y horas se usa `java.time` (JDBC 4.2, `rs.getObject(col, LocalDate.class)`) en lugar de `java.sql.Date/Time/Timestamp`.

- Usa el envoltorio (`Integer`, `Long`, `Boolean`…) si la columna admite NULL y el primitivo si es NOT NULL.
- Los tipos `UNSIGNED` (MySQL/MariaDB) suben un nivel en Java porque Java no tiene enteros sin signo.
- Cuando el driver no tiene una clase nativa (geometrías, rangos, redes), se indica la librería o clase habitual (JTS, `PGobject`, conversor JPA).
- Solo se listan tipos que pueden ir en columnas de tablas. Los tipos exclusivos de procedimientos (cursores, `ROW` de PL/SQL y de MariaDB, `table` de T-SQL) quedan fuera o marcados.
- Versiones revisadas: H2 2.x, Db2 LUW 12.1, MariaDB 11.x, MySQL 8.4 LTS y 9.x, Oracle 23ai/26ai, PostgreSQL 19, SQL Server 2025 / Azure SQL.

## H2 (2.x)

H2 tiene 29 tipos de columna, e INTERVAL tiene 13 variantes (3 de año y mes, 10 de día y hora). Su documentación indica el mapeo JDBC de cada uno y recomienda `java.time` para DATE, TIME y TIMESTAMP.

| Tipo SQL | Sinónimos / variantes | Tipo Java más preciso | Nota |
| --- | --- | --- | --- |
| CHARACTER(n) | CHAR, NATIONAL CHARACTER, NATIONAL CHAR, NCHAR | `String` | Longitud fija, rellena con espacios |
| CHARACTER VARYING(n) | VARCHAR, CHAR VARYING, NATIONAL CHARACTER VARYING, NATIONAL CHAR VARYING, NCHAR VARYING, VARCHAR\_CASESENSITIVE | `String` |  |
| VARCHAR\_IGNORECASE(n) | — | `String` | Compara sin distinguir mayúsculas |
| CHARACTER LARGE OBJECT | CLOB, CHAR LARGE OBJECT, NATIONAL CHARACTER LARGE OBJECT, NCHAR LARGE OBJECT, NCLOB | `String` (`java.sql.Clob` o `Reader` si es muy grande) |  |
| BINARY(n) | — | `byte[]` | Longitud fija |
| BINARY VARYING(n) | VARBINARY | `byte[]` |  |
| BINARY LARGE OBJECT | BLOB | `byte[]` (`java.sql.Blob` o `InputStream` si es muy grande) |  |
| BOOLEAN | — | `Boolean` |  |
| TINYINT | — | `Byte` | El driver devuelve `Integer` por defecto |
| SMALLINT | — | `Short` | El driver devuelve `Integer` por defecto |
| INTEGER | INT | `Integer` |  |
| BIGINT | — | `Long` |  |
| NUMERIC(p,s) | DECIMAL, DEC | `BigDecimal` | Hasta 100 000 dígitos |
| REAL | FLOAT(1–24) | `Float` |  |
| DOUBLE PRECISION | FLOAT, FLOAT(25–53) | `Double` |  |
| DECFLOAT(p) | — | `BigDecimal` | Escala variable; Infinity, -Infinity y NaN no caben en `BigDecimal` |
| DATE | — | `LocalDate` |  |
| TIME(p) | — | `LocalTime` |  |
| TIME(p) WITH TIME ZONE | — | `OffsetTime` |  |
| TIMESTAMP(p) | — | `LocalDateTime` |  |
| TIMESTAMP(p) WITH TIME ZONE | — | `OffsetDateTime` | También acepta `Instant` y `ZonedDateTime` |
| INTERVAL YEAR, MONTH, YEAR TO MONTH | — | `java.time.Period` | El driver usa `org.h2.api.Interval` |
| INTERVAL DAY, HOUR, MINUTE, SECOND, DAY TO HOUR, DAY TO MINUTE, DAY TO SECOND, HOUR TO MINUTE, HOUR TO SECOND, MINUTE TO SECOND | — | `java.time.Duration` | El driver usa `org.h2.api.Interval` |
| JAVA\_OBJECT | OBJECT, OTHER | La clase serializable concreta | Guarda objetos Java serializados |
| ENUM('a','b',…) | — | `enum` de Java (`@Enumerated(EnumType.STRING)`) | El driver devuelve `String` |
| GEOMETRY | — | `org.locationtech.jts.geom.Geometry` | Requiere JTS en el classpath |
| JSON | — | `String` (o `JsonNode` con un conversor) | El driver devuelve `byte[]` UTF-8 |
| UUID | — | `java.util.UUID` |  |
| `<tipo>` ARRAY\[n\] | — | Arreglo del tipo base (`Integer[]`, `String[]`…) | Vía `java.sql.Array` |
| ROW(campo tipo, …) | — | `record` propio | El driver devuelve `java.sql.ResultSet` |

## IBM Db2 (LUW 12.1)

Db2 admite estos tipos integrados en CREATE TABLE, además de tipos distintos, estructurados y REF definidos por el usuario. Su TIMESTAMP llega a 12 decimales (picosegundos), pero Java solo guarda hasta nanosegundos.

> Pendiente de verificar: en la revisión del 29 de noviembre no se pudo abrir la página oficial con la lista completa de tipos integrados; solo se confirmó DECFLOAT(16 o 34).

| Tipo SQL | Sinónimos / variantes | Tipo Java más preciso | Nota |
| --- | --- | --- | --- |
| SMALLINT | — | `Short` |  |
| INTEGER | INT | `Integer` |  |
| BIGINT | — | `Long` |  |
| DECIMAL(p,s) | DEC, NUMERIC, NUM | `BigDecimal` | Hasta 31 dígitos |
| REAL | FLOAT(1–24) | `Float` |  |
| DOUBLE | DOUBLE PRECISION, FLOAT, FLOAT(25–53) | `Double` |  |
| DECFLOAT(16 o 34) | — | `BigDecimal` | Usa `MathContext.DECIMAL64` o `DECIMAL128`; Infinity y NaN no caben en `BigDecimal` |
| CHARACTER(n) | CHAR | `String` |  |
| VARCHAR(n) | CHARACTER VARYING, CHAR VARYING | `String` |  |
| CHAR/VARCHAR … FOR BIT DATA | — | `byte[]` | Texto marcado como binario |
| CLOB(n) | CHARACTER LARGE OBJECT, CHAR LARGE OBJECT | `String` (`java.sql.Clob` si es muy grande) |  |
| GRAPHIC(n) | — | `String` | Cadena de doble byte |
| VARGRAPHIC(n) | — | `String` |  |
| DBCLOB(n) | — | `String` (`java.sql.Clob` si es muy grande) |  |
| NATIONAL CHARACTER(n) | NATIONAL CHAR, NCHAR | `String` |  |
| NATIONAL CHARACTER VARYING(n) | NATIONAL CHAR VARYING, NCHAR VARYING, NVARCHAR | `String` |  |
| NATIONAL CHARACTER LARGE OBJECT(n) | NCHAR LARGE OBJECT, NCLOB | `String` (`java.sql.NClob` si es muy grande) |  |
| BINARY(n) | — | `byte[]` |  |
| VARBINARY(n) | BINARY VARYING | `byte[]` |  |
| BLOB(n) | BINARY LARGE OBJECT | `byte[]` (`java.sql.Blob` si es muy grande) |  |
| DATE | — | `LocalDate` |  |
| TIME | — | `LocalTime` | Precisión de segundos |
| TIMESTAMP(p) | — | `LocalDateTime` | p de 0 a 12; Java trunca después de 9 |
| BOOLEAN | — | `Boolean` |  |
| XML | — | `java.sql.SQLXML` (o `String`) |  |
| SYSPROC.DB2SECURITYLABEL | — | `byte[]` | Tipo distinto integrado para la seguridad por filas (LBAC) |
| LONG VARCHAR / LONG VARGRAPHIC | — | `String` | Obsoletos; usa VARCHAR o CLOB |

## MariaDB (10.x – 11.x)

MariaDB comparte casi todos los tipos con MySQL y añade UUID (desde 10.7), INET6 (desde 10.5), INET4 (desde 10.10) y VECTOR (desde 11.7). Con `sql_mode=ORACLE` acepta además nombres de Oracle como VARCHAR2, CLOB y RAW.

| Tipo SQL | Sinónimos / variantes | Tipo Java más preciso | Nota |
| --- | --- | --- | --- |
| TINYINT | INT1 | `Byte`; `Short` si es UNSIGNED |  |
| BOOLEAN | BOOL, TINYINT(1) | `Boolean` |  |
| SMALLINT | INT2 | `Short`; `Integer` si es UNSIGNED |  |
| MEDIUMINT | INT3, MIDDLEINT | `Integer` | 3 bytes; cabe en `Integer` aunque sea UNSIGNED |
| INT | INTEGER, INT4 | `Integer`; `Long` si es UNSIGNED |  |
| BIGINT | INT8 | `Long`; `BigInteger` si es UNSIGNED |  |
| SERIAL | — | `BigInteger` (en la práctica `Long`) | Alias de BIGINT UNSIGNED NOT NULL AUTO\_INCREMENT UNIQUE |
| DECIMAL(M,D) | DEC, NUMERIC, FIXED, NUMBER (modo Oracle) | `BigDecimal` | Hasta 65 dígitos |
| FLOAT(M,D) | FLOAT4 | `Float` |  |
| DOUBLE(M,D) | DOUBLE PRECISION, REAL, FLOAT8 | `Double` | REAL es FLOAT si `sql_mode` incluye REAL\_AS\_FLOAT |
| BIT(M) | — | BIT(1): `Boolean`; BIT(n): `byte[]` (o `Long` hasta 64 bits) |  |
| CHAR(M) | NCHAR, NATIONAL CHAR, NATIONAL CHARACTER, CHARACTER | `String` |  |
| VARCHAR(M) | VARCHARACTER, NVARCHAR, NATIONAL VARCHAR, NATIONAL CHARACTER VARYING, CHARACTER VARYING, CHAR VARYING, VARCHAR2 (modo Oracle) | `String` |  |
| BINARY(M) | CHAR BYTE | `byte[]` |  |
| VARBINARY(M) | RAW (modo Oracle) | `byte[]` |  |
| TINYTEXT, TEXT, MEDIUMTEXT, LONGTEXT | LONG, LONG VARCHAR, LONG CHAR VARYING, LONG CHARACTER VARYING, LONG VARCHARACTER (= MEDIUMTEXT); CLOB (modo Oracle) | `String` |  |
| TINYBLOB, BLOB, MEDIUMBLOB, LONGBLOB | LONG VARBINARY (= MEDIUMBLOB) | `byte[]` |  |
| ENUM('a','b',…) | — | `enum` de Java | El driver devuelve `String` |
| SET('a','b',…) | — | `EnumSet<TuEnum>` (con conversor) | El driver devuelve `String` separado por comas |
| JSON | — | `String` (o `JsonNode` con un conversor) | Alias de LONGTEXT con CHECK `json_valid()` |
| XMLTYPE | — | `java.sql.SQLXML` (o `String`) | Listado en la referencia oficial; versión mínima sin verificar |
| UUID | — | `java.util.UUID` | Desde 10.7 |
| INET4 | — | `java.net.Inet4Address` | Desde 10.10; el driver devuelve `String` |
| INET6 | — | `java.net.InetAddress` | Desde 10.5; el driver devuelve `String` |
| VECTOR(N) | — | `float[]` | Desde 11.7; N hasta 65 532; el driver devuelve `byte[]` |
| DATE | — | `LocalDate` |  |
| TIME(fsp) | — | `LocalTime`; `Duration` si guardas negativos o más de 24 h | Rango -838:59:59 a 838:59:59 |
| DATETIME(fsp) | — | `LocalDateTime` |  |
| TIMESTAMP(fsp) | — | `Instant` (o `OffsetDateTime`) | Se guarda en UTC; rango hasta 2038 (2106 desde 11.5 en 64 bits, sin verificar) |
| YEAR | — | `java.time.Year` | El driver devuelve `Short` o `Date` |
| GEOMETRY | — | `org.locationtech.jts.geom.Geometry` | El driver devuelve WKB en `byte[]` |
| POINT, LINESTRING, POLYGON | — | `Point`, `LineString`, `Polygon` de JTS |  |
| MULTIPOINT, MULTILINESTRING, MULTIPOLYGON, GEOMETRYCOLLECTION | — | `MultiPoint`, `MultiLineString`, `MultiPolygon`, `GeometryCollection` de JTS |  |

## MySQL (8.4 LTS y 9.x)

MySQL agrupa sus tipos en numéricos, fecha y hora, cadenas, espaciales y JSON; VECTOR existe desde la 9.0 (no está en el capítulo de tipos de 8.4). Connector/J solo devuelve `java.time` de forma nativa para DATETIME, así que en los demás pide la clase con `getObject(col, X.class)`.

| Tipo SQL | Sinónimos / variantes | Tipo Java más preciso | Nota |
| --- | --- | --- | --- |
| TINYINT | INT1 | `Byte`; `Short` si es UNSIGNED | El driver devuelve `Integer` |
| BOOLEAN | BOOL, TINYINT(1) | `Boolean` | Con `tinyInt1isBit=true` (por defecto) |
| SMALLINT | INT2 | `Short`; `Integer` si es UNSIGNED |  |
| MEDIUMINT | INT3, MIDDLEINT | `Integer` |  |
| INT | INTEGER, INT4 | `Integer`; `Long` si es UNSIGNED |  |
| BIGINT | INT8 | `Long`; `BigInteger` si es UNSIGNED |  |
| SERIAL | — | `BigInteger` (en la práctica `Long`) | Alias de BIGINT UNSIGNED NOT NULL AUTO\_INCREMENT UNIQUE |
| DECIMAL(M,D) | DEC, NUMERIC, FIXED | `BigDecimal` | Hasta 65 dígitos |
| FLOAT | FLOAT4, FLOAT(0–24) | `Float` |  |
| DOUBLE | DOUBLE PRECISION, REAL, FLOAT8, FLOAT(25–53) | `Double` |  |
| BIT(M) | — | BIT(1): `Boolean`; BIT(n): `byte[]` |  |
| DATE | — | `LocalDate` | El driver devuelve `java.sql.Date` |
| DATETIME(fsp) | — | `LocalDateTime` | Mapeo nativo del driver |
| TIMESTAMP(fsp) | — | `Instant` (o `OffsetDateTime`) | Se guarda en UTC; rango 1970–2038 |
| TIME(fsp) | — | `LocalTime`; `Duration` si guardas negativos o más de 24 h | Rango -838:59:59 a 838:59:59 |
| YEAR | — | `java.time.Year` | El driver devuelve `Date` (o `Short` con `yearIsDateType=false`) |
| CHAR(M) | NCHAR, NATIONAL CHAR, CHARACTER | `String` |  |
| VARCHAR(M) | NVARCHAR, NATIONAL VARCHAR, CHARACTER VARYING | `String` |  |
| BINARY(M) | — | `byte[]` |  |
| VARBINARY(M) | — | `byte[]` |  |
| TINYTEXT, TEXT, MEDIUMTEXT, LONGTEXT | LONG, LONG VARCHAR (= MEDIUMTEXT) | `String` |  |
| TINYBLOB, BLOB, MEDIUMBLOB, LONGBLOB | LONG VARBINARY (= MEDIUMBLOB) | `byte[]` |  |
| ENUM('a','b',…) | — | `enum` de Java | El driver devuelve `String` |
| SET('a','b',…) | — | `EnumSet<TuEnum>` (con conversor) | El driver devuelve `String` |
| JSON | — | `String` (o `JsonNode` con un conversor) | Formato binario interno |
| VECTOR(N) | — | `float[]` | Desde 9.0; N hasta 16 383 (2 048 por defecto); el driver devuelve `byte[]` |
| GEOMETRY | — | `org.locationtech.jts.geom.Geometry` | El driver devuelve `byte[]` |
| POINT, LINESTRING, POLYGON | — | `Point`, `LineString`, `Polygon` de JTS |  |
| MULTIPOINT, MULTILINESTRING, MULTIPOLYGON, GEOMETRYCOLLECTION (GEOMCOLLECTION) | — | `MultiPoint`, `MultiLineString`, `MultiPolygon`, `GeometryCollection` de JTS |  |

## Oracle (19c, 21c, 23ai/26ai)

Oracle tiene 23 tipos integrados en 19c y suma JSON (21c), BOOLEAN y VECTOR (23ai). Cuidado con DATE: en Oracle incluye la hora, así que su tipo Java es `LocalDateTime`, no `LocalDate`.

| Tipo SQL | Sinónimos / variantes | Tipo Java más preciso | Nota |
| --- | --- | --- | --- |
| VARCHAR2(n BYTE\|CHAR) | VARCHAR, CHARACTER VARYING, CHAR VARYING | `String` |  |
| NVARCHAR2(n) | NATIONAL CHARACTER VARYING, NCHAR VARYING | `String` |  |
| CHAR(n BYTE\|CHAR) | CHARACTER | `String` |  |
| NCHAR(n) | NATIONAL CHARACTER, NATIONAL CHAR | `String` |  |
| NUMBER(p,s) | NUMERIC, DECIMAL, DEC | `BigDecimal` | Con s = 0: p ≤ 4 `Short`, p ≤ 9 `Integer`, p ≤ 18 `Long`, p > 18 `BigInteger` |
| NUMBER(38) | INTEGER, INT, SMALLINT | `BigInteger` (en la práctica `Long`) | Los enteros ANSI se convierten en NUMBER(38) |
| FLOAT(p) | DOUBLE PRECISION (= FLOAT(126)), REAL (= FLOAT(63)) | `BigDecimal` | Es NUMBER con precisión binaria; `Double` puede perder dígitos |
| BINARY\_FLOAT | — | `Float` | IEEE 754 de 32 bits |
| BINARY\_DOUBLE | — | `Double` | IEEE 754 de 64 bits |
| LONG | — | `String` | Obsoleto; usa CLOB |
| DATE | — | `LocalDateTime` | Guarda fecha y hora hasta segundos |
| TIMESTAMP(p) | — | `LocalDateTime` | p de 0 a 9 |
| TIMESTAMP(p) WITH TIME ZONE | — | `ZonedDateTime` (o `OffsetDateTime`) | `ZonedDateTime` conserva nombres de zona como America/Bogota |
| TIMESTAMP(p) WITH LOCAL TIME ZONE | — | `Instant` | Se normaliza a la zona de la base de datos |
| INTERVAL YEAR(p) TO MONTH | — | `java.time.Period` | El driver usa `oracle.sql.INTERVALYM` |
| INTERVAL DAY(p) TO SECOND(s) | — | `java.time.Duration` | El driver usa `oracle.sql.INTERVALDS` |
| RAW(n) | — | `byte[]` | Con 16 bytes suele guardar un UUID |
| LONG RAW | — | `byte[]` | Obsoleto; usa BLOB |
| ROWID | — | `java.sql.RowId` |  |
| UROWID(n) | — | `java.sql.RowId` |  |
| CLOB | — | `String` (`java.sql.Clob` si es muy grande) |  |
| NCLOB | — | `String` (`java.sql.NClob` si es muy grande) |  |
| BLOB | — | `byte[]` (`java.sql.Blob` si es muy grande) |  |
| BFILE | — | `oracle.jdbc.OracleBfile` (leído como `InputStream`) | Archivo externo de solo lectura |
| BOOLEAN | BOOL | `Boolean` | Desde 23ai |
| JSON | — | `oracle.sql.json.OracleJsonValue` (o `String` / `JsonNode`) | Desde 21c, formato binario OSON |
| VECTOR(n, formato) | — | `float[]` (FLOAT32), `double[]` (FLOAT64), `byte[]` (INT8 y BINARY) | Desde 23ai; el driver también ofrece `oracle.sql.VECTOR` |
| XMLType | — | `java.sql.SQLXML` |  |
| URIType | — | `java.net.URI` (o `String`) |  |
| SYS.AnyData, SYS.AnyType, SYS.AnyDataSet | — | `oracle.sql.ANYDATA` y clases del driver | Valores de tipo dinámico |
| SDO\_GEOMETRY | — | `org.locationtech.jts.geom.Geometry` | Convierte con `oracle.spatial.geometry.JGeometry` |
| SDO\_TOPO\_GEOMETRY, SDO\_GEORASTER | — | `java.sql.Struct` | Tipos de Oracle Spatial |
| Tipos de objeto, VARRAY y tabla anidada (CREATE TYPE) | — | `java.sql.Struct` / `java.sql.Array` (o un `record` con `SQLData`) | Definidos por el usuario |

## PostgreSQL (19)

La tabla 8.1 de la documentación oficial lista 43 tipos de propósito general; debajo están todos, más los tipos que se forman a partir de otros (arreglos, rangos, enum). El driver pgjdbc devuelve `OffsetDateTime` siempre en UTC para `timestamptz`.

| Tipo SQL | Sinónimos / variantes | Tipo Java más preciso | Nota |
| --- | --- | --- | --- |
| smallint | int2 | `Short` |  |
| integer | int, int4 | `Integer` |  |
| bigint | int8 | `Long` |  |
| smallserial | serial2 | `Short` | Autoincremental |
| serial | serial4 | `Integer` | Autoincremental |
| bigserial | serial8 | `Long` | Autoincremental |
| numeric(p,s) | decimal | `BigDecimal` | Hasta 131 072 dígitos antes del punto |
| real | float4, float(1–24) | `Float` |  |
| double precision | float, float8, float(25–53) | `Double` |  |
| money | — | `BigDecimal` | El driver lo lee como `Double`; mejor convertir a `numeric` en el SELECT |
| character(n) | char | `String` |  |
| character varying(n) | varchar | `String` |  |
| text | — | `String` |  |
| bytea | — | `byte[]` |  |
| boolean | bool | `Boolean` |  |
| date | — | `LocalDate` |  |
| time(p) \[without time zone\] | — | `LocalTime` |  |
| time(p) with time zone | timetz | `OffsetTime` | pgjdbc tiene soporte limitado; prueba antes de usarlo |
| timestamp(p) \[without time zone\] | — | `LocalDateTime` |  |
| timestamp(p) with time zone | timestamptz | `OffsetDateTime` (o `Instant`) | Se guarda en UTC |
| interval \[campos\] (p) | — | `Duration` y `Period` | El driver usa `org.postgresql.util.PGInterval` |
| bit(n) | — | bit(1): `Boolean`; bit(n): `java.util.BitSet` (con conversor) | El driver devuelve `Boolean` o `String` |
| bit varying(n) | varbit | `java.util.BitSet` (con conversor) |  |
| uuid | — | `java.util.UUID` |  |
| json | — | `String` (o `JsonNode` con un conversor) | Texto tal como se insertó; no se puede indexar con btree |
| jsonb | — | `String` (o `JsonNode` con un conversor) | Binario, indexable |
| xml | — | `java.sql.SQLXML` |  |
| inet | — | `java.net.InetAddress` (con conversor) | El driver devuelve `PGobject` |
| cidr | — | `String` o clase propia (dirección + máscara) | Red IPv4/IPv6 |
| macaddr | — | `String` | 6 bytes |
| macaddr8 | — | `String` | 8 bytes (EUI-64) |
| point | — | `org.postgresql.geometric.PGpoint` |  |
| line | — | `org.postgresql.geometric.PGline` |  |
| lseg | — | `org.postgresql.geometric.PGlseg` |  |
| box | — | `org.postgresql.geometric.PGbox` |  |
| path | — | `org.postgresql.geometric.PGpath` |  |
| polygon | — | `org.postgresql.geometric.PGpolygon` |  |
| circle | — | `org.postgresql.geometric.PGcircle` |  |
| tsvector | — | `String` | Búsqueda de texto |
| tsquery | — | `String` | Búsqueda de texto |
| pg\_lsn | — | `String` | Posición en el WAL |
| pg\_snapshot | — | `String` |  |
| txid\_snapshot | — | `String` | Obsoleto; usa pg\_snapshot |
| `<tipo>[]` | ARRAY | Arreglo del tipo base (`Integer[]`, `String[]`…) | Vía `java.sql.Array` |
| int4range, int8range, numrange, daterange, tsrange, tstzrange (y sus multirange) | — | Clase propia con límite inferior y superior | El driver devuelve `PGobject` |
| ENUM (CREATE TYPE … AS ENUM) | — | `enum` de Java | El driver devuelve `String` |
| Tipo compuesto (CREATE TYPE … AS) | — | `record` propio | El driver devuelve `PGobject` |
| Dominio (CREATE DOMAIN) | — | El tipo Java de su tipo base |  |
| oid, regclass y demás reg\* | — | `Long` (oid) / `String` | Uso interno del catálogo |
| geometry, geography (extensión PostGIS) | — | `org.locationtech.jts.geom.Geometry` | No es nativo; requiere PostGIS |

## SQL Server (2025 / Azure SQL)

La documentación oficial lista 36 nombres de tipos del sistema; son 35 distintos porque decimal y numeric son el mismo. `cursor` y `table` no pueden usarse en columnas. Ojo: `tinyint` va de 0 a 255, así que no cabe en `Byte` de Java.

| Tipo SQL | Sinónimos / variantes | Tipo Java más preciso | Nota |
| --- | --- | --- | --- |
| tinyint | — | `Short` | Sin signo, 0–255 |
| smallint | — | `Short` |  |
| int | integer | `Integer` |  |
| bigint | — | `Long` |  |
| bit | — | `Boolean` |  |
| decimal(p,s) | dec, numeric | `BigDecimal` | Hasta 38 dígitos |
| money | — | `BigDecimal` | 4 decimales |
| smallmoney | — | `BigDecimal` |  |
| float(n) | double precision (= float(53)) | n de 1 a 24: `Float`; n de 25 a 53: `Double` | Sin n equivale a float(53) |
| real | float(24) | `Float` |  |
| date | — | `LocalDate` |  |
| time(n) | — | `LocalTime` | Requiere `sendTimeAsDatetime=false` |
| datetime2(n) | — | `LocalDateTime` | Precisión de 100 ns |
| datetimeoffset(n) | — | `OffsetDateTime` | El driver también ofrece `microsoft.sql.DateTimeOffset` |
| datetime | — | `LocalDateTime` | Precisión de 1/300 s; mejor usar datetime2 |
| smalldatetime | — | `LocalDateTime` | Precisión de 1 minuto |
| char(n) | character | `String` |  |
| varchar(n \| max) | char varying, character varying | `String` |  |
| text | — | `String` | Obsoleto; usa varchar(max) |
| nchar(n) | national char, national character | `String` |  |
| nvarchar(n \| max) | national char varying, national character varying | `String` |  |
| ntext | national text | `String` | Obsoleto; usa nvarchar(max) |
| binary(n) | — | `byte[]` |  |
| varbinary(n \| max) | binary varying | `byte[]` |  |
| image | — | `byte[]` | Obsoleto; usa varbinary(max) |
| rowversion | timestamp | `byte[]` (8 bytes) | Control de concurrencia, no es fecha |
| uniqueidentifier | — | `java.util.UUID` | El driver devuelve `String` |
| xml | — | `java.sql.SQLXML` (o `String`) |  |
| json | — | `String` (o `JsonNode` con un conversor) | Nativo desde SQL Server 2025 y Azure SQL |
| vector(n) | — | `float[]` | El driver devuelve `microsoft.sql.Vector` |
| geometry | — | `com.microsoft.sqlserver.jdbc.Geometry` (o JTS) | El driver devuelve `byte[]` por defecto |
| geography | — | `com.microsoft.sqlserver.jdbc.Geography` (o JTS) | El driver devuelve `byte[]` por defecto |
| hierarchyid | — | `byte[]` (o `String` con `ToString()` en el SELECT) | Rutas de árbol |
| sql\_variant | — | `Object` | Valor de tipo variable |
| Tipos CLR definidos por el usuario | — | `byte[]` | El driver los trata como VARBINARY |

## Tipos que no pueden ser clave primaria

Según la documentación oficial de cada motor:

| Motor | No pueden ser clave primaria | Límite de tamaño de la clave |
| --- | --- | --- |
| H2 | CLOB, BLOB (salvo en bases en memoria) | — |
| Db2 | LOB (BLOB, CLOB, DBCLOB, NCLOB), XML, LONG VARCHAR, LONG VARGRAPHIC | Según el tamaño de página |
| MariaDB / MySQL | BLOB y TEXT sin longitud de prefijo; JSON | 3072 bytes (InnoDB, página de 16 KB): con utf8mb4, hasta VARCHAR(768) |
| Oracle | LOB, LONG, LONG RAW, VARRAY, tabla anidada, BFILE, REF, TIMESTAMP WITH TIME ZONE (sí se permite WITH LOCAL TIME ZONE) | Aproximadamente un bloque |
| PostgreSQL | Tipos sin clase de operador btree, como json, point o box | — |
| SQL Server | text, ntext, image, varchar(max), nvarchar(max), varbinary(max), xml | 900 bytes en índice agrupado (nvarchar(450)); 1700 en no agrupado |

## Fuentes

- [H2 — Data Types](https://h2database.github.io/html/datatypes.html)
- [IBM Db2 12.1 — Numbers](https://www.ibm.com/docs/en/SSEPGG_12.1.0/com.ibm.db2.luw.sql.ref.doc/doc/r0008469.html) y [CREATE TABLE (built-in-type)](https://www.ibm.com/docs/SSHRBY/com.ibm.swg.im.dashdb.sql.ref.doc/doc/r0000927.html)
- [MariaDB — String Data Types](https://mariadb.com/docs/server/reference/data-types/string-data-types), [UUID](https://mariadb.com/docs/server/reference/data-types/string-data-types/uuid-data-type), [INET4](https://mariadb.com/docs/server-1/reference/data-types/string-data-types/inet4) y [Vectors](https://www.mariadb.com/docs/server/reference/sql-structure/vectors)
- [MySQL 8.4 — Data Types](https://dev.mysql.com/doc/refman/8.4/en/data-types.html), [Using Data Types from Other Database Engines](https://dev.mysql.com/doc/en/other-vendor-data-types.html), [InnoDB Limits](https://dev.mysql.com/doc/refman/8.4/en/innodb-limits.html) y [The VECTOR Type](https://dev.mysql.com/doc/refman/en/vector.html)
- [MySQL Connector/J — Java, JDBC, and MySQL Types](https://dev.mysql.com/doc/connector-j/en/connector-j-reference-type-conversions.html)
- [Oracle 26ai — Data Types (SQL Quick Reference)](https://docs.oracle.com/en/database/oracle/oracle-database/26/sqlqr/Data-Types.html), [constraint](https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/constraint.html) y [Oracle 23ai — Changes in This Release (BOOLEAN, VECTOR)](https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/Changes-in-This-Release-for-Oracle-Database-SQL-Language-Reference.html)
- [PostgreSQL — Chapter 8. Data Types](https://www.postgresql.org/docs/current/datatype.html)
- [SQL Server — Data types (Transact-SQL)](https://learn.microsoft.com/en-us/sql/t-sql/data-types/data-types-transact-sql?view=sql-server-ver17), [CREATE INDEX](https://learn.microsoft.com/en-us/sql/t-sql/statements/create-index-transact-sql) y [JDBC Driver — Using basic data types](https://learn.microsoft.com/en-us/sql/connect/jdbc/using-basic-data-types)

