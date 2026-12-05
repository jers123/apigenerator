# Guía completa de anotaciones para pruebas en Java y Spring Boot

<!-- resumen: Anotaciones de JUnit, Mockito, Spring Boot, Spring Security Test y Testcontainers, cómo probar cada tipo de clase (REST y SOAP incluidos) y lo que genera el generador. -->
<!-- categoría: Spring Boot -->

> **Versiones de referencia (diciembre 2026):** JUnit **6.0.x** (Spring Boot 4.0 y 4.1) y **6.1.x** (Spring Boot 4.2), Mockito **5.x**, Spring Framework **7.x**, Spring Boot **4.x** (con notas para Spring Boot 3.x).
> Todo lo de JUnit Jupiter que aparece aquí funciona igual en JUnit 5.10+ salvo que se indique lo contrario.

---

## Tabla de contenido

1. [Aclaraciones iniciales (@Describe, @Before, @After)](#1-aclaraciones-iniciales)
2. [Dependencias según la versión de Spring Boot](#2-dependencias)
3. [JUnit Jupiter — anotaciones del núcleo](#3-junit-jupiter--anotaciones-del-núcleo)
4. [JUnit Jupiter — ciclo de vida](#4-junit-jupiter--ciclo-de-vida)
5. [JUnit Jupiter — orden, agrupación y nombres](#5-junit-jupiter--orden-agrupación-y-nombres)
6. [JUnit Jupiter — pruebas parametrizadas](#6-junit-jupiter--pruebas-parametrizadas)
7. [JUnit Jupiter — ejecución condicional](#7-junit-jupiter--ejecución-condicional)
8. [JUnit Jupiter — extensiones, recursos y paralelismo](#8-junit-jupiter--extensiones-recursos-y-paralelismo)
9. [JUnit Platform Suite](#9-junit-platform-suite)
10. [JUnit 4 (legado) y su equivalente en JUnit 5/6](#10-junit-4-legado-y-su-equivalente)
11. [Mockito](#11-mockito)
12. [Spring TestContext Framework](#12-spring-testcontext-framework)
13. [Spring Boot — pruebas de integración y "slices"](#13-spring-boot--pruebas-de-integración-y-slices)
14. [Spring Security Test](#14-spring-security-test)
15. [Testcontainers](#15-testcontainers)
16. [Apache Camel](#16-apache-camel)
17. [Cómo probar cada tipo de clase de un proyecto Spring Boot](#17-cómo-probar-cada-tipo-de-clase)
18. [Matriz rápida: qué anotación usar](#18-matriz-rápida)
19. [Errores comunes](#19-errores-comunes)
20. [Referencias oficiales](#20-referencias-oficiales)
21. [Qué usa el generador](#21-qué-usa-el-generador)

---

## 1. Aclaraciones iniciales

| Anotación que viste | Realidad |
|---|---|
| `@Describe` | **No existe en JUnit ni en Spring.** Viene de frameworks de JavaScript (Jest, Mocha: `describe(...)`) o de librerías Java/Kotlin de estilo BDD (Spek, Kotest). El equivalente en JUnit Jupiter es **`@Nested` + `@DisplayName`**. |
| `@Before` / `@After` | Son de **JUnit 4** (`org.junit.Before`). En JUnit 5/6 se reemplazan por **`@BeforeEach` / `@AfterEach`**. Si mezclas `@Before` con `@Test` de Jupiter, **el método no se ejecuta** y no da error. |
| `@BeforeClass` / `@AfterClass` | JUnit 4. En JUnit 5/6: **`@BeforeAll` / `@AfterAll`**. |
| `@Order` | Existe en dos librerías: `org.junit.jupiter.api.Order` (orden de pruebas) y `org.springframework.core.annotation.Order` (orden de beans). **Revisa el import.** |
| `@MockBean` / `@SpyBean` | Deprecadas en Boot 3.4 y **eliminadas en Spring Boot 4**. Usa `@MockitoBean` / `@MockitoSpyBean`. |

**Conceptos clave antes de seguir:**

- **Prueba unitaria pura:** sin contexto de Spring. Solo JUnit + Mockito. Es lo más rápido (milisegundos). Ideal para `@Service`, DTO, `@Entity`, mappers, utilidades.
- **Prueba de "slice" (rebanada):** levanta solo una parte del contexto de Spring (`@WebMvcTest`, `@DataJpaTest`...). Ideal para controladores, repositorios, endpoints SOAP.
- **Prueba de integración:** levanta todo el contexto (`@SpringBootTest`). Es la más lenta.

---

## 2. Dependencias

### Spring Boot 3.x

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-test</artifactId>
    <scope>test</scope>
</dependency>
```

Incluye JUnit Jupiter, Mockito, AssertJ, Hamcrest, JSONassert, JsonPath, Spring Test y Spring Boot Test.

### Spring Boot 4.x

En Boot 4 el starter de pruebas se dividió por tecnología, y las anotaciones *slice* se movieron de paquete. Regla práctica: **si la app usa `spring-boot-starter-X`, las pruebas necesitan `spring-boot-starter-X-test`.**

```xml
<!-- Base -->
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-test</artifactId>
    <scope>test</scope>
</dependency>
<!-- Por tecnología, ejemplos -->
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-webmvc-test</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-data-jpa-test</artifactId>
    <scope>test</scope>
</dependency>
```

Ejemplo de cambio de paquete:

| Anotación | Boot 3.x | Boot 4.x |
|---|---|---|
| `@WebMvcTest` | `org.springframework.boot.test.autoconfigure.web.servlet` | `org.springframework.boot.webmvc.test.autoconfigure` |

> Para el resto de *slices*, deja que el IDE resuelva el import después de añadir el starter `-test` correspondiente.

**Versión de JUnit que trae cada Spring Boot** (la fija su BOM; no la declares tú):

| Spring Boot | JUnit |
|---|---|
| 3.x | 5.x |
| 4.0 y 4.1 | 6.0.x |
| 4.2 | 6.1.x |

### SOAP (Spring Web Services)

Para probar endpoints (`@WebServiceServerTest`) y clientes (`@WebServiceClientTest`) SOAP.

**Spring Boot 4.x**, con la misma regla del starter `-test` (es la que usa el generador):

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-webservices-test</artifactId>
    <scope>test</scope>
</dependency>
```

**Spring Boot 3.x**: las anotaciones *slice* vienen en `spring-boot-starter-test`, y `MockWebServiceClient` y `MockWebServiceServer` en `spring-ws-test`:

```xml
<dependency>
    <groupId>org.springframework.ws</groupId>
    <artifactId>spring-ws-test</artifactId>
    <scope>test</scope>
</dependency>
```

En los dos casos la versión la fija Spring Boot. Si en Boot 4 el compilador no encuentra `MockWebServiceClient`, agrega también `spring-ws-test`. Ver [Pruebas de SOAP](rest-y-soap.md#49-pruebas).

---

## 3. JUnit Jupiter — anotaciones del núcleo

Paquete: `org.junit.jupiter.api` (módulo `junit-jupiter-api`).

| Anotación | Descripción | Se puede usar | No se debe usar |
|---|---|---|---|
| `@Test` | Marca un método como prueba. No tiene atributos (a diferencia de JUnit 4 no tiene `expected` ni `timeout`). | Métodos `void`, no `private`, no `static`. | En métodos que devuelven valor (se ignoran con advertencia). Para excepciones usa `assertThrows`. |
| `@ParameterizedTest` | Ejecuta la misma prueba varias veces con distintos argumentos. Requiere una fuente (`@ValueSource`, `@CsvSource`...). | Validaciones con muchos casos de entrada. | Sin una anotación de fuente (falla). |
| `@RepeatedTest(n)` | Repite la prueba `n` veces. Permite inyectar `RepetitionInfo`. | Detectar pruebas inestables (*flaky*), concurrencia. | Como sustituto de pruebas parametrizadas. |
| `@TestFactory` | Método que devuelve `Stream`/`Collection`/`Iterable` de `DynamicTest`; genera pruebas en tiempo de ejecución. | Casos generados desde datos externos. | Los `@BeforeEach`/`@AfterEach` **no** se ejecutan por cada prueba dinámica, solo una vez por la fábrica. |
| `@TestTemplate` | Plantilla que se invoca varias veces según un `TestTemplateInvocationContextProvider`. | Al construir extensiones propias. | En pruebas de negocio normales (usa `@ParameterizedTest`). |
| `@ClassTemplate` | Equivalente a `@TestTemplate` pero a nivel de clase (JUnit 5.13+). | Extensiones avanzadas. | Uso cotidiano. |
| `@ParameterizedClass` | Parametriza **toda la clase**: cada combinación de argumentos ejecuta todas las pruebas de la clase (JUnit 5.13+). | Mismo conjunto de pruebas contra varias configuraciones (p. ej., varios proveedores). | Si solo un método necesita parámetros. |
| `@Disabled("motivo")` | Desactiva la clase o el método. | Temporalmente, **siempre con motivo**. | Como forma permanente de "arreglar" pruebas rotas. |
| `@Timeout(value, unit)` | Falla si la prueba (o método de ciclo de vida) excede el tiempo. | Operaciones con SLA, prevenir bloqueos. | Para medir rendimiento (no es un benchmark). |
| `@AutoClose` | Cierra automáticamente un campo `AutoCloseable` tras la prueba (JUnit 5.11+). | Recursos como clientes HTTP o conexiones. | En campos `null` o que no implementan `AutoCloseable`. |
| `@TempDir` | Inyecta un directorio temporal (`Path` o `File`) que se elimina al final. | Pruebas que leen/escriben archivos. | En campos `final` o `private static` sin necesidad. |

### Novedades JUnit 6.1

Paquete: `org.junit.jupiter.api.util`. Llegaron en **JUnit 6.1.0 (mayo de 2026)**; antes eran extensiones de JUnit Pioneer (`org.junitpioneer.jupiter`).

> **Requieren Spring Boot 4.2 o superior**, que es el primero que trae JUnit 6.1. Con Spring Boot 4.0 o 4.1 (JUnit 6.0.x) no existen: hay que usar JUnit Pioneer o subir de versión.

| Anotación | Descripción |
|---|---|
| `@DefaultLocale("es-CO")` | Fija el `Locale` por defecto durante la prueba y lo restaura después. |
| `@DefaultTimeZone("America/Bogota")` | Fija la zona horaria por defecto durante la prueba. |
| `@SetSystemProperty(key, value)` / `@ClearSystemProperty(key)` | Establece/elimina propiedades del sistema durante la prueba y restaura el valor original. |

```java
import org.junit.jupiter.api.util.DefaultTimeZone;

@Test
@DefaultTimeZone("America/Bogota")
void calculaFechaDeCorteEnHoraLocal() { ... }
```

---

## 4. JUnit Jupiter — ciclo de vida

| Anotación | Cuándo se ejecuta | Reglas |
|---|---|---|
| `@BeforeAll` | Una vez, **antes** de todas las pruebas de la clase. | Debe ser `static`, salvo que la clase use `@TestInstance(PER_CLASS)`. |
| `@BeforeEach` | Antes de **cada** prueba. | No `static`, no `private`. |
| `@AfterEach` | Después de **cada** prueba (aunque falle). | No `static`. |
| `@AfterAll` | Una vez, **después** de todas las pruebas. | `static` salvo `PER_CLASS`. |
| `@TestInstance(Lifecycle.PER_CLASS)` | Crea **una sola instancia** de la clase para todas las pruebas (por defecto es `PER_METHOD`: una instancia por prueba). | Permite `@BeforeAll` no estático y compartir estado. **Cuidado:** el estado compartido puede hacer que las pruebas dependan entre sí. |
| `@BeforeParameterizedClassInvocation` / `@AfterParameterizedClassInvocation` | Antes/después de cada invocación de una `@ParameterizedClass`. | Solo con `@ParameterizedClass`. |

Orden de ejecución:

```
@BeforeAll
  ├─ @BeforeEach → @Test (1) → @AfterEach
  ├─ @BeforeEach → @Test (2) → @AfterEach
@AfterAll
```

```java
class CalculadoraTest {

    private Calculadora calculadora;

    @BeforeAll
    static void initGlobal() { /* p. ej., cargar config costosa */ }

    @BeforeEach
    void init() { calculadora = new Calculadora(); }

    @Test
    void sumaDosNumeros() {
        assertEquals(4, calculadora.sumar(2, 2));
    }

    @AfterEach
    void limpiar() { /* liberar recursos */ }
}
```

---

## 5. JUnit Jupiter — orden, agrupación y nombres

| Anotación | Descripción | Cuándo usar / evitar |
|---|---|---|
| `@TestMethodOrder(MethodOrderer.X.class)` | Define el orden de los métodos: `OrderAnnotation`, `MethodName`, `DisplayName`, `Random`. | **Evítalo en pruebas unitarias**: cada prueba debe ser independiente. Útil en pruebas de integración o E2E secuenciales. |
| `@Order(n)` | Prioridad numérica (menor = primero). Solo funciona con `@TestMethodOrder(OrderAnnotation.class)` o `@TestClassOrder(ClassOrderer.OrderAnnotation.class)`. | Sin el `@TestMethodOrder` correspondiente se ignora. |
| `@TestClassOrder` | Orden de las clases `@Nested`. | Raramente necesario. |
| `@Nested` | Clase interna (no `static`) que agrupa pruebas relacionadas. **Es el equivalente a `describe`.** | Organizar por escenario: "cuando el usuario existe", "cuando no existe". No funciona en clases `static`. |
| `@DisplayName("texto")` | Nombre legible en reportes/IDE. Admite espacios, tildes y emojis. | Siempre recomendable en clases y `@Nested`. |
| `@DisplayNameGeneration(X.class)` | Generador de nombres para toda la clase (p. ej., `ReplaceUnderscores`). | Si nombras métodos como `deberia_retornar_error_cuando...`. |
| `@IndicativeSentencesGeneration` | Concatena nombres de clase y método como frase. | Estilo BDD. |
| `@Tag("lenta")` | Etiqueta para filtrar ejecución (Maven Surefire `groups`, Gradle `includeTags`). | Separar unitarias, integración, lentas. |

Ejemplo estilo `describe`:

```java
@DisplayName("ClienteService")
class ClienteServiceTest {

    @Nested
    @DisplayName("cuando el cliente existe")
    class CuandoExiste {
        @Test
        @DisplayName("retorna el DTO con los datos")
        void retornaDto() { ... }
    }

    @Nested
    @DisplayName("cuando el cliente no existe")
    class CuandoNoExiste {
        @Test
        @DisplayName("lanza ClienteNoEncontradoException")
        void lanzaExcepcion() { ... }
    }
}
```

---

## 6. JUnit Jupiter — pruebas parametrizadas

Paquete: `org.junit.jupiter.params` y `org.junit.jupiter.params.provider` (módulo `junit-jupiter-params`, incluido en `junit-jupiter`).

| Anotación | Descripción | Ejemplo |
|---|---|---|
| `@ValueSource` | Arreglo de literales de un solo tipo (`strings`, `ints`, `longs`, `doubles`, `booleans`, `classes`...). | `@ValueSource(strings = {"", " "})` |
| `@NullSource` | Inyecta `null`. | Validar campos obligatorios. |
| `@EmptySource` | Inyecta vacío (`""`, lista vacía, arreglo vacío). | |
| `@NullAndEmptySource` | Combina las dos anteriores. | `@NullAndEmptySource @ValueSource(strings = " ")` |
| `@EnumSource` | Valores de un enum, con filtros `names` y `mode`. | `@EnumSource(value = Estado.class, names = {"ACTIVO"})` |
| `@MethodSource("metodo")` | Argumentos desde un método `static` que devuelve `Stream<Arguments>`. | Casos complejos con objetos. |
| `@FieldSource("campo")` | Argumentos desde un campo (JUnit 5.11+). | Listas constantes de casos. |
| `@CsvSource` | Filas CSV en línea. Admite `textBlock`. | `@CsvSource({"1,1,2", "2,3,5"})` |
| `@CsvFileSource(resources = "/casos.csv")` | CSV desde archivo del classpath. | Muchos casos de prueba. |
| `@ArgumentsSource(Proveedor.class)` | Proveedor propio que implementa `ArgumentsProvider`. | Reutilizar fuentes entre clases. |
| `@ConvertWith` | Conversor personalizado de un argumento. | Texto → objeto de dominio. |
| `@JavaTimeConversionPattern("dd/MM/yyyy")` | Convierte texto a `LocalDate`/`LocalDateTime`. | Fechas en formato local. |
| `@AggregateWith` | Agrupa varios argumentos en un objeto. También existe `ArgumentsAccessor`. | Construir un DTO a partir de una fila CSV. |

```java
@ParameterizedTest(name = "{0} + {1} = {2}")
@CsvSource({
    "1, 1, 2",
    "2, 3, 5",
    "-1, 1, 0"
})
void suma(int a, int b, int esperado) {
    assertEquals(esperado, calculadora.sumar(a, b));
}

@ParameterizedTest
@NullAndEmptySource
@ValueSource(strings = {" ", "\t"})
void rechazaNombreInvalido(String nombre) {
    assertThrows(IllegalArgumentException.class, () -> new Cliente(nombre));
}
```

---

## 7. JUnit Jupiter — ejecución condicional

Paquete: `org.junit.jupiter.api.condition`. Todas tienen su par `@Enabled...` / `@Disabled...`.

| Anotación | Condición |
|---|---|
| `@EnabledOnOs(OS.LINUX)` / `@DisabledOnOs` | Sistema operativo (y arquitectura con `architectures`). |
| `@EnabledOnJre(JRE.JAVA_21)` / `@DisabledOnJre` | Versión exacta de Java. |
| `@EnabledForJreRange(min = JAVA_17)` / `@DisabledForJreRange` | Rango de versiones de Java. |
| `@EnabledIfSystemProperty(named, matches)` | Propiedad del sistema. |
| `@EnabledIfEnvironmentVariable(named, matches)` | Variable de entorno (p. ej., solo en CI). |
| `@EnabledIf("metodo")` / `@DisabledIf` | Condición personalizada en un método que devuelve `boolean`. |
| `@EnabledInNativeImage` / `@DisabledInNativeImage` | Ejecución en imagen nativa GraalVM. |

Además, `Assumptions.assumeTrue(...)` dentro de la prueba la **aborta** (no la falla) si no se cumple la condición.

Spring añade sus propias condiciones: `@EnabledIf(expression = "${...}", loadContext = true)` y `@DisabledIf` del paquete `org.springframework.test.context.junit.jupiter`.

---

## 8. JUnit Jupiter — extensiones, recursos y paralelismo

| Anotación | Descripción |
|---|---|
| `@ExtendWith(X.class)` | Registra extensiones declarativamente. Las más usadas: `MockitoExtension`, `SpringExtension`. |
| `@RegisterExtension` | Registra una extensión programáticamente en un campo (útil cuando necesita configuración, p. ej., WireMock). |
| `@Execution(ExecutionMode.CONCURRENT)` | Ejecuta en paralelo (requiere `junit.jupiter.execution.parallel.enabled=true`). |
| `@ResourceLock("recurso")` | Evita que pruebas paralelas usen el mismo recurso a la vez. |
| `@Isolated` | La clase se ejecuta sola, sin otras en paralelo. |

> **No uses paralelismo** en pruebas que comparten base de datos, contexto de Spring con estado o variables estáticas, salvo que controles los recursos con `@ResourceLock`.

---

## 9. JUnit Platform Suite

Paquete: `org.junit.platform.suite.api` (dependencia `org.junit.platform:junit-platform-suite`; su versión la fija el BOM de Spring Boot).

| Anotación | Descripción |
|---|---|
| `@Suite` | Marca la clase como suite. |
| `@SuiteDisplayName` | Nombre de la suite. |
| `@SelectClasses({A.class, B.class})` | Clases incluidas. |
| `@SelectPackages("com.miapp.service")` | Paquetes incluidos. |
| `@IncludeTags` / `@ExcludeTags` | Filtro por `@Tag`. |
| `@IncludeClassNamePatterns` / `@ExcludeClassNamePatterns` | Filtro por nombre (regex). |
| `@IncludeEngines` / `@ExcludeEngines` | Filtro por motor (jupiter, vintage, cucumber). |
| `@ConfigurationParameter(key, value)` | Parámetros de configuración de la suite. |

```java
@Suite
@SuiteDisplayName("Pruebas unitarias rápidas")
@SelectPackages("com.miapp")
@ExcludeTags("integracion")
class SuiteUnitarias { }
```

> Muy útil con **Cucumber/Serenity** (`@IncludeEngines("cucumber")`).

---

## 10. JUnit 4 (legado) y su equivalente

Si el proyecto tiene pruebas antiguas, puedes ejecutarlas con `junit-vintage-engine`, pero lo recomendable es migrarlas.

| JUnit 4 | JUnit 5/6 (Jupiter) |
|---|---|
| `@Test(expected = X.class)` | `assertThrows(X.class, () -> ...)` |
| `@Test(timeout = 1000)` | `@Timeout(1)` o `assertTimeout(...)` |
| `@Before` | `@BeforeEach` |
| `@After` | `@AfterEach` |
| `@BeforeClass` | `@BeforeAll` |
| `@AfterClass` | `@AfterAll` |
| `@Ignore` | `@Disabled` |
| `@Category` | `@Tag` |
| `@RunWith(MockitoJUnitRunner.class)` | `@ExtendWith(MockitoExtension.class)` |
| `@RunWith(SpringRunner.class)` | `@ExtendWith(SpringExtension.class)` (ya incluida en `@SpringBootTest` y los *slices*) |
| `@RunWith(Parameterized.class)` | `@ParameterizedTest` o `@ParameterizedClass` |
| `@Rule` / `@ClassRule` | `@ExtendWith` / `@RegisterExtension` |
| `@FixMethodOrder` | `@TestMethodOrder` |

> **JUnit 6** eliminó varias APIs deprecadas y exige **Java 17** como mínimo.

---

## 11. Mockito

Paquete: `org.mockito`. Activación: `@ExtendWith(MockitoExtension.class)`.

| Anotación | Descripción | Cuándo usar | Cuándo NO |
|---|---|---|---|
| `@Mock` | Crea un objeto simulado: todos sus métodos devuelven valores por defecto hasta que los configures con `when(...)`. | Dependencias de la clase bajo prueba (repositorios, clientes). | Para la clase que estás probando. En DTO o value objects (créalos reales). |
| `@Spy` | Envuelve un objeto **real**: ejecuta el código real salvo los métodos que simules con `doReturn(...)`. | Simular solo una parte de un objeto. | Como costumbre: suele indicar una clase con demasiadas responsabilidades. |
| `@InjectMocks` | Crea la clase bajo prueba e inyecta los `@Mock`/`@Spy` (por constructor, setter o campo). | La clase que pruebas (`@Service`). | Si la inyección es ambigua: es mejor construir con `new Servicio(mock1, mock2)`. |
| `@Captor` | Crea un `ArgumentCaptor` para capturar argumentos pasados a un mock. | Verificar qué objeto se envió a `repository.save(...)`. | Si `verify(mock).metodo(eq(x))` ya basta. |
| `@MockitoSettings(strictness = Strictness.LENIENT)` | Cambia el nivel de rigor. Por defecto es `STRICT_STUBS` (falla con *stubs* no usados). | Casos puntuales. | Para ocultar *stubs* innecesarios. |
| `@DoNotMock` | Marca un tipo que no debe simularse. | En tus propias clases de valor. | — |

> Usa `Mockito.lenient().when(...)` para un *stub* puntual en lugar de relajar toda la clase.

```java
@ExtendWith(MockitoExtension.class)
class ClienteServiceTest {

    @Mock
    private ClienteRepository repository;

    @Mock
    private ClienteMapper mapper;

    @InjectMocks
    private ClienteService service;

    @Captor
    private ArgumentCaptor<ClienteEntity> entityCaptor;

    @Test
    void guardaClienteConEstadoActivo() {
        var dto = new ClienteDto(null, "Ana", "ana@mail.com");
        when(mapper.toEntity(dto)).thenReturn(new ClienteEntity());
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        service.crear(dto);

        verify(repository).save(entityCaptor.capture());
        assertThat(entityCaptor.getValue().getEstado()).isEqualTo(Estado.ACTIVO);
    }
}
```

---

## 12. Spring TestContext Framework

Paquete principal: `org.springframework.test.context` (Spring Framework).

### 12.1 Configuración del contexto

| Anotación | Descripción | Notas |
|---|---|---|
| `@ExtendWith(SpringExtension.class)` | Integra Spring con JUnit Jupiter. | Ya incluida en `@SpringBootTest`, `@WebMvcTest`, etc. No hace falta repetirla. |
| `@SpringJUnitConfig(Config.class)` | Combina `@ExtendWith(SpringExtension)` + `@ContextConfiguration`. | Spring "puro", sin autoconfiguración de Boot. |
| `@SpringJUnitWebConfig` | Igual, con `WebApplicationContext`. | |
| `@ContextConfiguration(classes = ...)` | Clases o XML que forman el contexto. | |
| `@ContextHierarchy` | Jerarquía de contextos padre/hijo. | Poco común. |
| `@WebAppConfiguration` | Carga un `WebApplicationContext`. | |
| `@ActiveProfiles("test")` | Activa perfiles. | Para `application-test.yml`. |
| `@TestPropertySource(properties = "x=y")` | Propiedades específicas de la prueba (alta prioridad). | |
| `@DynamicPropertySource` | Método `static` que registra propiedades en tiempo de ejecución. | Puertos aleatorios de contenedores, WireMock. |
| `@TestConstructor(autowireMode = ALL)` | Permite inyección por constructor en la clase de prueba sin `@Autowired`. | |
| `@DirtiesContext` | Marca el contexto como "sucio" y obliga a recrearlo. | **Muy costoso.** Úsalo solo si la prueba modifica beans singleton. |
| `@NestedTestConfiguration` | Controla si las clases `@Nested` heredan la configuración (`INHERIT`/`OVERRIDE`). | |
| `@DisabledInAotMode` | Excluye la prueba del procesamiento AOT. | Imágenes nativas. |
| `@RecordApplicationEvents` | Registra los eventos publicados; inyecta `ApplicationEvents`. | Probar `ApplicationEventPublisher`. |

### 12.2 Reemplazo de beans (Spring Framework 6.2+)

| Anotación | Descripción | Reemplaza a |
|---|---|---|
| `@MockitoBean` | Reemplaza (o crea) un bean del contexto con un mock de Mockito. | `@MockBean` (eliminada en Boot 4) |
| `@MockitoSpyBean` | Envuelve un bean existente con un spy. | `@SpyBean` (eliminada en Boot 4) |
| `@TestBean` | Reemplaza un bean con el valor que devuelve un método `static` de fábrica. | Configuraciones manuales con `@Primary` |

> **Importante:** cada combinación distinta de `@MockitoBean` genera un **contexto nuevo** en la caché, lo que hace más lenta la suite. Agrupa los mocks comunes en una clase base o meta-anotación.

### 12.3 Transacciones y SQL

| Anotación | Descripción |
|---|---|
| `@Transactional` (en la prueba) | Cada prueba corre en una transacción que se **revierte** al final por defecto. |
| `@Rollback(false)` / `@Commit` | Confirma la transacción en lugar de revertirla. |
| `@BeforeTransaction` / `@AfterTransaction` | Métodos que se ejecutan fuera de la transacción de prueba. |
| `@Sql("/datos.sql")` | Ejecuta scripts SQL antes (o después, con `executionPhase`) de la prueba. |
| `@SqlConfig` | Configuración de los scripts (separador, codificación, transacción). |
| `@SqlGroup` | Agrupa varios `@Sql`. |
| `@SqlMergeMode` | Combina `@Sql` de clase y de método. |

> `@Transactional` en la prueba **no revierte** si usas `@SpringBootTest(webEnvironment = RANDOM_PORT)` y llamas por HTTP: la petición corre en otro hilo con otra transacción.

---

## 13. Spring Boot — pruebas de integración y "slices"

### 13.1 Integración completa

| Anotación | Descripción |
|---|---|
| `@SpringBootTest` | Levanta **todo** el contexto. `webEnvironment`: `MOCK` (por defecto), `RANDOM_PORT`, `DEFINED_PORT`, `NONE`. |
| `@LocalServerPort` | Inyecta el puerto real con `RANDOM_PORT`. |
| `@TestConfiguration` | Configuración adicional solo para pruebas (no reemplaza la principal). |
| `@Import(X.class)` | Importa configuración extra en un *slice*. |
| `@AutoConfigureMockMvc` | Configura `MockMvc`/`MockMvcTester` en un `@SpringBootTest`. |
| `@AutoConfigureWebTestClient` | Configura `WebTestClient`. |
| `@AutoConfigureRestTestClient` | Configura `RestTestClient` (Spring Framework 7 / Boot 4). |
| `@AutoConfigureTestRestTemplate` | En Boot 4 `TestRestTemplate` ya no se configura solo; hay que pedirlo explícitamente. |
| `@AutoConfigureTestDatabase(replace = NONE)` | Controla si se reemplaza el `DataSource` por una BD embebida. |
| `@AutoConfigureJson`, `@AutoConfigureJsonTesters` | Configura `JacksonTester`, etc. |
| `@AutoConfigureObservability` | Activa métricas/trazas en pruebas (desactivadas por defecto). En Boot 4 la observabilidad se reorganizó en módulos: revisa el import tras añadir el starter `-test` correspondiente. |
| `@ImportAutoConfiguration` | Importa autoconfiguraciones concretas. |
| `@OverrideAutoConfiguration(enabled = false)` | Desactiva autoconfiguraciones. |

### 13.2 Slices (rebanadas)

| Anotación | Qué carga | Para probar | Inyectables útiles |
|---|---|---|---|
| `@WebMvcTest(Controller.class)` | Controladores, `@ControllerAdvice`, filtros, conversores, Jackson. **No** carga `@Service` ni `@Repository`. | `@RestController`, `@Controller`, manejo de errores, validación de entrada. | `MockMvc`, `MockMvcTester` (Boot 3.4+) |
| `@WebFluxTest` | Igual para WebFlux. | Controladores reactivos. | `WebTestClient` |
| `@DataJpaTest` | Entidades, repositorios JPA, BD embebida, `@Transactional` con rollback. | `@Repository`, consultas JPQL, mapeo de `@Entity`. | `TestEntityManager` |
| `@DataJdbcTest` | Spring Data JDBC. | Repositorios JDBC. | |
| `@JdbcTest` | `DataSource`, `JdbcTemplate`/`JdbcClient`. | DAO con SQL nativo. | `JdbcTemplate` |
| `@JooqTest` | jOOQ. | | `DSLContext` |
| `@DataR2dbcTest` | R2DBC. | Repositorios reactivos. | |
| `@DataMongoTest` | MongoDB. | | `MongoTemplate` |
| `@DataRedisTest` | Redis. | | |
| `@DataElasticsearchTest`, `@DataCassandraTest`, `@DataNeo4jTest`, `@DataCouchbaseTest`, `@DataLdapTest` | Cada tecnología. | | |
| `@JsonTest` | Jackson/Gson/JSON-B. | Serialización/deserialización de **DTO**. | `JacksonTester<T>` |
| `@RestClientTest(Cliente.class)` | `RestClient`/`RestTemplate` y un servidor simulado. | Clientes HTTP externos. | `MockRestServiceServer` |
| `@WebServiceServerTest` | Endpoints SOAP (`@Endpoint`). | **API SOAP expuesta.** | `MockWebServiceClient` |
| `@WebServiceClientTest(Cliente.class)` | Clientes SOAP (`WebServiceTemplate`). | **Consumo de un SOAP externo.** | `MockWebServiceServer` |
| `@GraphQlTest` | Controladores GraphQL. | | `GraphQlTester` |

> **Regla de oro:** los *slices* no cargan tus `@Service`; debes simularlos con `@MockitoBean` o importarlos con `@Import`.

---

## 14. Spring Security Test

Paquete: `org.springframework.security.test.context.support` (dependencia `spring-security-test`).

| Anotación | Descripción |
|---|---|
| `@WithMockUser(username, roles, authorities)` | Ejecuta la prueba con un usuario autenticado simulado. |
| `@WithUserDetails("usuario")` | Carga el usuario real desde tu `UserDetailsService`. |
| `@WithAnonymousUser` | Usuario anónimo. |
| `@WithSecurityContext(factory = ...)` | Base para crear anotaciones propias (p. ej., `@WithJwtUser`). |

Para JWT u OAuth2 se usan *post-processors* en `MockMvc`: `jwt()`, `oauth2Login()`, `csrf()`.

---

## 15. Testcontainers

Paquete: `org.testcontainers.junit.jupiter` y `org.springframework.boot.testcontainers.service.connection`.

| Anotación | Descripción |
|---|---|
| `@Testcontainers` | Activa la gestión de contenedores en la clase. |
| `@Container` | Contenedor que se arranca/detiene automáticamente (`static` = uno por clase). |
| `@ServiceConnection` | Spring Boot configura la conexión (URL, usuario, clave) automáticamente desde el contenedor. Reemplaza a `@DynamicPropertySource` en la mayoría de casos. |

**Testcontainers 2.x** (el que usa Spring Boot 4) cambió respecto a la 1.x:

| | 1.x | 2.x |
|---|---|---|
| Artefactos | `junit-jupiter`, `postgresql`, `mysql`… | `testcontainers-junit-jupiter`, `testcontainers-postgresql`, `testcontainers-mysql`… |
| Clase del contenedor | `org.testcontainers.containers.PostgreSQLContainer<?>` | `org.testcontainers.postgresql.PostgreSQLContainer` (sin genérico) |
| JUnit 4 | Soportado | Eliminado |

```java
import org.testcontainers.postgresql.PostgreSQLContainer;

@DataJpaTest
@AutoConfigureTestDatabase(replace = Replace.NONE)
@Testcontainers
class ClienteRepositoryIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired
    ClienteRepository repository;

    @Test
    void buscaPorEmail() { ... }
}
```

> Útil para Oracle y SQL Server (módulos `testcontainers-oracle-free` y `testcontainers-mssqlserver`), así pruebas contra el mismo motor de producción en lugar de H2.

---

## 16. Apache Camel

Dependencia: `camel-test-spring-junit6` (Camel 4.17+, la que corresponde a Spring Boot 4 y JUnit 6; paquete `org.apache.camel.test.spring.junit6`). Con Spring Boot 3 y JUnit 5: `camel-test-spring-junit5` (paquete `org.apache.camel.test.spring.junit5`).

| Anotación | Descripción |
|---|---|
| `@CamelSpringBootTest` | Integra Camel con el contexto de Spring Boot en pruebas. |
| `@MockEndpoints("pattern")` | Envuelve los endpoints que coinciden con el patrón en `mock:` (siguen ejecutándose). |
| `@MockEndpointsAndSkip("pattern")` | Igual, pero **no** envía al endpoint real (ideal para HTTP/SOAP externos). |
| `@UseAdviceWith` | No arranca el `CamelContext` automáticamente, para modificar rutas con `AdviceWith` antes de iniciar. |
| `@EndpointInject("mock:salida")` | Inyecta un `MockEndpoint`. |
| `@ExcludeRoutes` | Excluye rutas del contexto de prueba. |

---

## 17. Cómo probar cada tipo de clase

### 17.1 `@Service` (lógica de negocio) — Unitaria pura

**Anotaciones:** `@ExtendWith(MockitoExtension.class)`, `@Mock`, `@InjectMocks`, `@Captor`, `@Test`, `@Nested`, `@ParameterizedTest`.
**No uses:** `@SpringBootTest` ni `@MockitoBean` (lento y no hace falta).

```java
@ExtendWith(MockitoExtension.class)
class PolizaServiceTest {

    @Mock PolizaRepository repository;
    @InjectMocks PolizaService service;

    @Test
    void lanzaExcepcionSiLaPolizaNoExiste() {
        when(repository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.consultar(99L))
            .isInstanceOf(PolizaNoEncontradaException.class)
            .hasMessageContaining("99");
    }
}
```

### 17.2 `@RestController` — Slice web

**Anotaciones:** `@WebMvcTest(Controller.class)`, `@MockitoBean` (para el servicio), `@Autowired MockMvc` o `MockMvcTester`, `@WithMockUser` si hay seguridad.
**Qué validar:** códigos HTTP, JSON de respuesta, validaciones `@Valid` (400), manejo de excepciones del `@ControllerAdvice`, seguridad (401/403).
**No pruebes aquí** la lógica de negocio (eso va en el `@Service`).

> `MockMvcTester` llegó con **Spring Framework 6.2 / Spring Boot 3.4**: integra `MockMvc` con AssertJ y no necesita dependencias extra. Con Spring Boot anterior a 3.4 solo existe `MockMvc`.

```java
@WebMvcTest(ClienteController.class)
class ClienteControllerTest {

    @Autowired MockMvcTester mvc;
    @MockitoBean ClienteService service;

    @Test
    void retorna200ConElCliente() {
        when(service.consultar(1L)).thenReturn(new ClienteDto(1L, "Ana", "ana@mail.com"));

        assertThat(mvc.get().uri("/api/clientes/1"))
            .hasStatusOk()
            .bodyJson().extractingPath("$.nombre").isEqualTo("Ana");
    }

    @Test
    void retorna400SiElEmailEsInvalido() {
        assertThat(mvc.post().uri("/api/clientes")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"nombre":"Ana","email":"no-es-email"}
                    """))
            .hasStatus(HttpStatus.BAD_REQUEST);
    }
}
```

> Con `MockMvc` clásico: `mockMvc.perform(get("/api/clientes/1")).andExpect(status().isOk()).andExpect(jsonPath("$.nombre").value("Ana"));`

### 17.3 Controlador `@ControllerAdvice` (manejo global de errores)

Se prueba dentro de `@WebMvcTest`: el *slice* lo carga automáticamente. Simula que el servicio lance la excepción y verifica el código y el cuerpo de error.

### 17.4 API SOAP — Endpoint expuesto (`@Endpoint`)

**Anotaciones:** `@WebServiceServerTest`, `@MockitoBean`, `@Autowired MockWebServiceClient`.

```java
@WebServiceServerTest(PolizaEndpoint.class)
class PolizaEndpointTest {

    @Autowired MockWebServiceClient client;
    @MockitoBean PolizaService service;

    @Test
    void respondeConLaPoliza() {
        when(service.consultar(1L)).thenReturn(new PolizaDto(1L, "VIDA"));

        Source request = new StringSource("""
            <ns:consultarPolizaRequest xmlns:ns="http://miapp.com/polizas">
                <ns:id>1</ns:id>
            </ns:consultarPolizaRequest>
            """);

        client.sendRequest(RequestCreators.withPayload(request))
              .andExpect(ResponseMatchers.noFault())
              .andExpect(ResponseMatchers.xpath("//ns:tipo",
                     Map.of("ns", "http://miapp.com/polizas")).evaluatesTo("VIDA"));
    }
}
```

Otros *matchers* útiles: `validPayload(xsdResource)` (valida contra el XSD), `clientOrSenderFault()`, `serverOrReceiverFault()`, `payload(...)`.

El endpoint, el XSD y el manejo de los SOAP Fault están explicados en [REST y SOAP en Spring Boot 4](rest-y-soap.md#4-soap-con-spring-web-services).

### 17.5 API SOAP — Cliente que consume un servicio externo

**Anotaciones:** `@WebServiceClientTest(MiClienteSoap.class)`, `@Autowired MockWebServiceServer`.

```java
@WebServiceClientTest(OhiSoapClient.class)
class OhiSoapClientTest {

    @Autowired MockWebServiceServer server;
    @Autowired OhiSoapClient client;

    @Test
    void parseaLaRespuesta() {
        server.expect(RequestMatchers.payload(new StringSource("<req>...</req>")))
              .andRespond(ResponseCreators.withPayload(new StringSource("<resp>...</resp>")));

        var resultado = client.consultar(...);

        assertThat(resultado).isNotNull();
        server.verify();
    }
}
```

### 17.6 Cliente REST externo (`RestClient`, `RestTemplate`, Feign)

- `RestClient`/`RestTemplate`: `@RestClientTest` + `MockRestServiceServer`.
- Feign o `WebClient`: `@SpringBootTest` + **WireMock** (`@EnableWireMock` de `wiremock-spring-boot`, o `@RegisterExtension WireMockExtension`).

### 17.7 DTO (records o POJOs)

Normalmente **no necesitan pruebas** si son solo datos (records, getters/setters de Lombok). Sí vale la pena probar:

1. **Validaciones Jakarta Bean Validation** (`@NotBlank`, `@Email`...) — prueba unitaria pura con `Validator`:

```java
class ClienteDtoTest {

    private static Validator validator;

    @BeforeAll
    static void init() {
        validator = Validation.buildDefaultValidatorFactory().getValidator();
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"sin-arroba", "a@"})
    void emailInvalidoGeneraViolacion(String email) {
        var dto = new ClienteDto(null, "Ana", email);
        assertThat(validator.validate(dto))
            .anyMatch(v -> v.getPropertyPath().toString().equals("email"));
    }
}
```

2. **Serialización JSON** (nombres de campos, formato de fechas, `@JsonIgnore`) — `@JsonTest`:

```java
@JsonTest
class ClienteDtoJsonTest {

    @Autowired JacksonTester<ClienteDto> json;

    @Test
    void serializaConLosNombresEsperados() throws Exception {
        var dto = new ClienteDto(1L, "Ana", "ana@mail.com");
        assertThat(json.write(dto)).extractingJsonPathStringValue("$.nombre").isEqualTo("Ana");
    }
}
```

3. **Lógica en el DTO** (métodos calculados, `equals/hashCode` personalizados): prueba unitaria pura.

### 17.8 `@Entity`

- **Lógica de dominio** dentro de la entidad (métodos como `activar()`, `calcularTotal()`, `@PrePersist`): **unitaria pura**, sin Spring.
- **Mapeo JPA** (columnas, relaciones, *cascade*, restricciones únicas, `@Version`): `@DataJpaTest` + `TestEntityManager`.

```java
@DataJpaTest
class ReclamacionEntityTest {

    @Autowired TestEntityManager em;

    @Test
    void persisteConSusBeneficiariosEnCascada() {
        var reclamacion = new Reclamacion();
        reclamacion.agregarBeneficiario(new Beneficiario("Luis"));

        var id = em.persistFlushFind(reclamacion).getId();
        em.clear();

        assertThat(em.find(Reclamacion.class, id).getBeneficiarios()).hasSize(1);
    }
}
```

> Usa `flush()` + `clear()` para forzar que se lea desde la base de datos y no desde la caché de primer nivel; si no, la prueba puede pasar aunque el mapeo esté mal.

### 17.9 `@Repository` (Spring Data)

**Anotaciones:** `@DataJpaTest` (+ `@AutoConfigureTestDatabase(replace = NONE)` y Testcontainers si quieres el motor real), `@Sql` para datos iniciales.
**Qué probar:** solo consultas **personalizadas** (`@Query`, métodos derivados complejos, especificaciones). No pruebes `save()` o `findById()` heredados: ya están probados por Spring.

### 17.10 Mappers (MapStruct o manuales)

- Manual: unitaria pura.
- MapStruct: `Mappers.getMapper(ClienteMapper.class)` en unitaria pura; si usa `componentModel = "spring"` con dependencias, `@SpringJUnitConfig(ClienteMapperImpl.class)`.

### 17.11 `@Component`, utilidades y validadores personalizados

Unitaria pura con JUnit (+ Mockito si tienen dependencias). Para un `ConstraintValidator`, instáncialo directamente y llama a `isValid(...)`.

### 17.12 `@Configuration` y `@ConfigurationProperties`

- `ApplicationContextRunner` (clase, no anotación) para verificar que los beans se crean según propiedades: muy rápido y sin `@SpringBootTest`.
- `@ConfigurationProperties`: `@SpringBootTest(classes = ...)` + `@EnableConfigurationProperties` + `@TestPropertySource`.

### 17.13 `@Scheduled`, eventos y asincronía

- Lógica: llama al método directamente en una unitaria pura.
- Eventos: `@RecordApplicationEvents` + `ApplicationEvents`.
- Asíncrono: **Awaitility** (`await().atMost(...)`) en lugar de `Thread.sleep`.

### 17.14 Rutas Apache Camel

`@CamelSpringBootTest` + `@SpringBootTest` + `@MockEndpointsAndSkip` + `@EndpointInject("mock:...")` + `ProducerTemplate`.

---

## 18. Matriz rápida

| Clase | Tipo de prueba | Anotaciones principales | Velocidad |
|---|---|---|---|
| `@Service` | Unitaria | `@ExtendWith(MockitoExtension)`, `@Mock`, `@InjectMocks` | ⚡⚡⚡ |
| `@RestController` | Slice | `@WebMvcTest`, `@MockitoBean` | ⚡⚡ |
| `@ControllerAdvice` | Slice | `@WebMvcTest` | ⚡⚡ |
| `@Endpoint` (SOAP) | Slice | `@WebServiceServerTest`, `@MockitoBean` | ⚡⚡ |
| Cliente SOAP | Slice | `@WebServiceClientTest` | ⚡⚡ |
| Cliente REST | Slice | `@RestClientTest` | ⚡⚡ |
| DTO (validación) | Unitaria | `@Test`, `@ParameterizedTest` + `Validator` | ⚡⚡⚡ |
| DTO (JSON) | Slice | `@JsonTest` | ⚡⚡ |
| `@Entity` (lógica) | Unitaria | `@Test` | ⚡⚡⚡ |
| `@Entity` (mapeo) | Slice | `@DataJpaTest` | ⚡ |
| `@Repository` | Slice | `@DataJpaTest`, `@Sql`, Testcontainers | ⚡ |
| Mapper | Unitaria | `@Test` | ⚡⚡⚡ |
| `@Configuration` | Unitaria/Slice | `ApplicationContextRunner` | ⚡⚡ |
| Flujo completo | Integración | `@SpringBootTest(RANDOM_PORT)`, Testcontainers | 🐢 |
| Rutas Camel | Integración | `@CamelSpringBootTest`, `@MockEndpointsAndSkip` | 🐢 |

Pirámide recomendada: **muchas** unitarias, **algunas** slices, **pocas** integraciones completas.

---

## 19. Errores comunes

1. **Mezclar JUnit 4 y 5:** `org.junit.Test` con `@BeforeEach`, o `@Before` con `org.junit.jupiter.api.Test`. Las pruebas o el *setup* no se ejecutan sin avisar.
2. **Usar `@SpringBootTest` para todo:** suites de varios minutos. Prefiere unitarias y slices.
3. **`@Mock` en una prueba con contexto Spring:** el mock no reemplaza al bean del contexto. En pruebas con Spring usa `@MockitoBean`.
4. **`@MockitoBean` en una prueba unitaria pura:** no tiene efecto sin contexto Spring. Usa `@Mock`.
5. **`@InjectMocks` con dependencias del mismo tipo:** inyección ambigua. Construye con `new`.
6. **Depender del orden (`@Order`) en unitarias:** cada prueba debe poder ejecutarse sola.
7. **Abusar de `@DirtiesContext`:** destruye la caché de contexto.
8. **Probar getters/setters de Lombok:** no aporta valor; sube la cobertura sin probar nada real.
9. **No hacer `flush()/clear()` en `@DataJpaTest`:** el mapeo erróneo pasa inadvertido.
10. **H2 en lugar del motor real:** las consultas nativas de Oracle/SQL Server pueden funcionar en H2 y fallar en producción. Usa Testcontainers.
11. **Importar `@Order` de Spring** en lugar de `org.junit.jupiter.api.Order`.
12. **Seguir usando `@MockBean` al migrar a Boot 4:** error de compilación; reemplázalo por `@MockitoBean`.
13. **Usar `@DefaultTimeZone` con Spring Boot 4.0 o 4.1:** no compila, porque llegó en JUnit 6.1 (Spring Boot 4.2).
14. **Copiar ejemplos de Testcontainers 1.x en Boot 4:** `org.testcontainers.containers.PostgreSQLContainer<?>` ya no existe; usa `org.testcontainers.postgresql.PostgreSQLContainer`.

---

## 20. Referencias oficiales

**JUnit**
- Guía de usuario JUnit (versión actual): https://docs.junit.org/current/user-guide/
- Anotaciones de JUnit Jupiter: https://docs.junit.org/current/writing-tests/annotations.html
- Notas de versión JUnit 6: https://docs.junit.org/current/release-notes/
- Javadoc JUnit: https://docs.junit.org/current/api/

**Mockito**
- Javadoc Mockito: https://javadoc.io/doc/org.mockito/mockito-core/latest/org.mockito/org/mockito/Mockito.html
- MockitoExtension: https://javadoc.io/doc/org.mockito/mockito-junit-jupiter/latest/org.mockito.junit.jupiter/org/mockito/junit/jupiter/MockitoExtension.html
- Sitio oficial: https://site.mockito.org/

**Spring Framework (TestContext)**
- Testing en Spring Framework: https://docs.spring.io/spring-framework/reference/testing.html
- Anotaciones de prueba de Spring: https://docs.spring.io/spring-framework/reference/testing/annotations.html
- `@MockitoBean` y bean overriding: https://docs.spring.io/spring-framework/reference/testing/annotations/integration-spring/annotation-mockitobean.html
- MockMvc y MockMvcTester: https://docs.spring.io/spring-framework/reference/testing/mockmvc.html

**Spring Boot**
- Testing en Spring Boot: https://docs.spring.io/spring-boot/reference/testing/index.html
- Pruebas de aplicaciones Spring Boot (slices): https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html
- Lista de autoconfiguraciones por slice: https://docs.spring.io/spring-boot/appendix/test-auto-configuration/index.html
- Versiones de dependencias que gestiona Spring Boot: https://docs.spring.io/spring-boot/appendix/dependency-versions/coordinates.html
- How-to de testing: https://docs.spring.io/spring-boot/how-to/testing.html
- Guía de migración a Spring Boot 4: https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide
- Testcontainers en Spring Boot: https://docs.spring.io/spring-boot/reference/testing/testcontainers.html

**Spring Web Services (SOAP)**
- Testing en Spring-WS: https://docs.spring.io/spring-ws/reference/client.html#_client_side_testing
- Javadoc `MockWebServiceClient`: https://docs.spring.io/spring-ws/docs/current/api/org/springframework/ws/test/server/MockWebServiceClient.html

**Spring Security**
- Testing con Spring Security: https://docs.spring.io/spring-security/reference/servlet/test/index.html

**Otros**
- Testcontainers JUnit 5: https://java.testcontainers.org/test_framework_integration/junit_5/
- JaCoCo, historial de cambios: https://www.jacoco.org/jacoco/trunk/doc/changes.html
- Jakarta Bean Validation: https://jakarta.ee/specifications/bean-validation/
- AssertJ: https://assertj.github.io/doc/
- Apache Camel testing: https://camel.apache.org/manual/testing.html
- Camel Test Spring JUnit6: https://camel.apache.org/components/next/others/test-spring-junit6.html
- Awaitility: https://github.com/awaitility/awaitility

---

## 21. Qué usa el generador

Cuando se activa **Pruebas** en el paso Opciones, el proyecto generado trae pruebas unitarias y, si tiene base de datos de desarrollo, también de integración. Parte de lo que se escribe lo decide el generador solo; el resto se elige en **«Estilo de las pruebas»**.

### 21.1 Lo que el generador decide solo

No se elige porque sin ello las pruebas no compilan o no prueban lo que deben:

| Qué se prueba | Qué escribe | Depende de |
|---|---|---|
| Servicios | `@ExtendWith(MockitoExtension.class)`, `@Mock`, `@InjectMocks` | siempre |
| Controladores REST | `@WebMvcTest` + `@MockitoBean` + `MockMvcTester`; o `@WebFluxTest` + `WebTestClient` | si el proyecto es reactivo; solo con API REST |
| Endpoints SOAP | `@WebServiceServerTest` + `@MockitoBean` + `MockWebServiceClient`; por operación, un caso sin Fault, uno con Fault y la respuesta validada contra el XSD | si en «Proyecto» se eligió SOAP o REST y SOAP |
| Repositorios | `@DataJpaTest` o `@DataR2dbcTest` | reactivo y base de datos |
| Seguridad | `@WithMockUser`, `csrf()` y `jwt()`; en SOAP, la cabecera de la credencial en la petición | métodos elegidos en «Seguridad» |
| Integración | `@SpringBootTest` + `@Testcontainers` + `@ServiceConnection` | Docker o Podman y base de pruebas con servidor |
| Perfil de pruebas | `@ActiveProfiles("test")` | persistencia de pruebas |
| Aserciones | AssertJ (`assertThat(...)`) | siempre |
| Nombres de los métodos | camelCase en inglés, por ejemplo `returnsNotFoundWhenMissing` | siempre |

Según la versión de Spring Boot del proyecto:

| Si Spring Boot es… | El generador usa… |
|---|---|
| 3.4 o superior | `MockMvcTester` y `@MockitoBean` |
| anterior a 3.4 | `MockMvc` y `@MockBean` |

### 21.2 Opciones que se eligen

Al activar las pruebas quedan marcadas las que aplican de: `@DisplayName`, `@Nested`, `@ParameterizedTest` y `@Captor`. Las que no aplican al proyecto se desmarcan y se bloquean, con el motivo.

#### Nombres legibles (@DisplayName)

Cada clase y cada método de prueba lleva un `@DisplayName` en español, que es lo que se ve en el IDE y en los reportes. Sirve en cualquier proyecto. Ver la sección 5.

#### Agrupar por escenario (@Nested)

Las pruebas de cada servicio, controlador y endpoint SOAP se agrupan en clases internas por escenario («cuando existe», «cuando no existe»), el equivalente a `describe`. Necesita al menos una entidad. Ver la sección 5.

#### Orden en integración (@Order)

La prueba de integración de cada entidad recorre el CRUD en orden (crear → consultar → actualizar → borrar) con `@TestMethodOrder(MethodOrderer.OrderAnnotation.class)` y `@Order`. **Solo en las de integración:** las unitarias siguen siendo independientes (error común nº 6). Necesita pruebas de integración, es decir, base de datos de desarrollo y al menos una entidad.

#### Pruebas parametrizadas (@ParameterizedTest)

Los atributos obligatorios y con restricciones se prueban con varios valores inválidos a la vez (`@NullAndEmptySource`, `@ValueSource`). Necesita atributos obligatorios o con restricciones, o relaciones obligatorias. Ver la sección 6.

#### Verificar lo que se guarda (@Captor)

Las pruebas de los servicios capturan con `ArgumentCaptor` el objeto que se envía a `save(...)` y verifican sus datos. Necesita al menos una entidad. Ver la sección 11.

#### Etiquetas (@Tag)

Las unitarias llevan `@Tag("unitaria")` y las de integración `@Tag("integracion")`. El build queda configurado para ejecutarlas por separado: Surefire y Failsafe en Maven, `includeTags` y `excludeTags` en Gradle. Sirve en cualquier proyecto.

#### Zona horaria e idioma (@DefaultTimeZone)

Las pruebas de entidades con fechas fijan la zona horaria y el idioma con `@DefaultTimeZone("America/Bogota")` y `@DefaultLocale("es-CO")`, para que den lo mismo en cualquier máquina. Necesita atributos de fecha u hora, o campos de auditoría, y **Spring Boot 4.2 o superior** (JUnit 6.1). Ver la sección 3.

#### Suite (@Suite)

Se genera una clase suite con `@Suite` y `@SelectPackages` que reúne las pruebas del proyecto. Agrega solo la dependencia `junit-platform-suite`, cuya versión la fija Spring Boot. Ver la sección 9.

#### Cobertura con JaCoCo

El build genera el informe de cobertura de JaCoCo al ejecutar las pruebas. En Maven agrega el plugin `jacoco-maven-plugin`; en Gradle, el plugin `jacoco` de la propia distribución con la versión elegida como `toolVersion`. Sin versión elegida se usa la última estable.

### 21.3 Reglas de versión

Si se elige una versión de JaCoCo, debe soportar la versión de Java del proyecto:

| Java | JaCoCo mínimo |
|---|---|
| 17 | 0.8.8 |
| 21 | 0.8.11 |
| 25 | 0.8.14 |
| 26 o superior | 0.8.15 |

La opción de zona horaria e idioma necesita Spring Boot 4.2 o superior, porque Spring Boot 4.0 y 4.1 traen JUnit 6.0.

