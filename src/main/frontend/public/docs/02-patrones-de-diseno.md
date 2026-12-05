# Patrones de diseño de software con Java, Spring Boot y Angular

<!-- resumen: Patrones GoF, empresariales, distribuidos, de integración y de Angular: cuándo usar cada uno, qué ya trae Spring y los antipatrones más comunes. -->
<!-- categoría: Arquitectura y patrones -->

> Documento 2 de 3. Compañeros: [01-arquitecturas-de-software.md](01-arquitecturas-de-software.md) y [03-combinaciones-arquitectura-patrones.md](03-combinaciones-arquitectura-patrones.md).
> Código en inglés por convención; el resto en español.

---

## Índice

1. [Qué es un patrón, con precisión](#1-qué-es-un-patrón-con-precisión)
2. [Los catálogos canónicos](#2-los-catálogos-canónicos)
3. [Principios que gobiernan el uso de patrones](#3-principios-que-gobiernan-el-uso-de-patrones)
4. [Patrones GoF: creacionales](#4-patrones-gof-creacionales)
5. [Patrones GoF: estructurales](#5-patrones-gof-estructurales)
6. [Patrones GoF: de comportamiento](#6-patrones-gof-de-comportamiento)
7. [Patrones empresariales (PoEAA)](#7-patrones-empresariales-poeaa)
8. [Patrones Java EE / Core J2EE: qué sobrevive](#8-patrones-java-ee--core-j2ee-qué-sobrevive)
9. [Patrones distribuidos y de microservicios](#9-patrones-distribuidos-y-de-microservicios)
10. [Patrones de integración (EIP / Apache Camel)](#10-patrones-de-integración-eip--apache-camel)
11. [Patrones en Angular](#11-patrones-en-angular)
12. [Patrones que Spring ya implementa por ti](#12-patrones-que-spring-ya-implementa-por-ti)
13. [Antipatrones](#13-antipatrones)
14. [Tabla maestra: cuándo usar cada patrón](#14-tabla-maestra-cuándo-usar-cada-patrón)
15. [Bibliografía](#15-bibliografía)

---

## 1. Qué es un patrón, con precisión

### La definición

El concepto viene de la arquitectura de edificios: Christopher Alexander, *A Pattern Language* (1977). Alistair Cockburn, basándose en el trabajo de Alexander, propuso esta definición:

> **Un patrón de algo son las características comunes de los buenos ejemplos de ese algo.**

Es una definición más útil de lo que parece: un patrón no es una receta que inventas, es una regularidad que *observas* en soluciones que ya funcionan. De ahí la regla informal de la comunidad: algo no es patrón hasta que se ha visto resolver el mismo problema **al menos dos veces** en contextos independientes.

### La plantilla

Los patrones se describen con una estructura uniforme. La más usada (GoF + POSA):

| Sección | Qué contiene |
|---|---|
| **Nombre** | Vocabulario compartido. Es la mitad del valor del patrón. |
| **Intención / Propósito** | Qué resuelve, en una frase. |
| **Contexto** | La situación en la que aparece el problema. |
| **Problema** | Qué está mal. |
| **Fuerzas** | Las tensiones en conflicto que hacen que el problema sea difícil. |
| **Solución** | La estructura que las equilibra. |
| **Estructura / Participantes** | Clases y roles. |
| **Consecuencias** | Lo que ganas **y lo que pierdes**. |
| **Patrones relacionados** | Cómo se combina con otros. |

**La sección de consecuencias es la que casi nadie lee y la que más importa.** Un patrón sin consecuencias documentadas es marketing.

### Los niveles

```
Estilo / patrón arquitectónico   → estructura del sistema        (doc 1)
          │                         Layers, Broker, MVC, Microkernel, CQRS
          ▼
Patrón de diseño                 → estructura de clases y objetos  (este doc)
          │                         Strategy, Adapter, Observer, Factory…
          ▼
Idiom / modismo                  → específico de un lenguaje
                                    try-with-resources, Optional, records, sealed
```

Hexagonal es un caso interesante: Cockburn lo clasificó explícitamente como **"object structural pattern"**, es decir, un patrón de diseño estructural, no un estilo arquitectónico. La industria lo trata como arquitectura. Ambas lecturas son defendibles; lo relevante es saber que la frontera es borrosa.

---

## 2. Los catálogos canónicos

| Catálogo | Autores / año | Contenido | Vigencia |
|---|---|---|---|
| **GoF** — *Design Patterns* | Gamma, Helm, Johnson, Vlissides (1994) | 23 patrones OO: creacionales, estructurales, de comportamiento | Vigente. Base del vocabulario. |
| **POSA 1** — *A System of Patterns* | Buschmann, Meunier, Rohnert, Sommerlad, Stal (1996) | 8 arquitectónicos + 8 de diseño. Categorías: From Mud to Structure, Distributed Systems, Interactive Systems, Adaptable Systems | Vigente para arquitectura |
| **POSA 2** — *Patterns for Concurrent and Networked Objects* | Schmidt, Stal, Rohnert, Buschmann (2000) | Concurrencia y redes: Reactor, Proactor, Monitor Object, Leader/Followers | Vigente |
| **POSA 4** — *A Pattern Language for Distributed Computing* | Buschmann, Henney, Schmidt (2007) | 114 patrones integrados en un lenguaje; incluye Domain Model, Layers, MVC, Microkernel, Pipes & Filters, Shared Repository, Blackboard, Broker, Message Channel… | Vigente |
| **PoEAA** | Fowler et al. (2002) | ~40 patrones empresariales en 10 categorías | Vigente conceptualmente; muchos ya los implementan los frameworks |
| **Core J2EE Patterns** | Alur, Crupi, Malks (2001, 2ª ed. 2003) | 16+ patrones en 3 capas: presentación, negocio, integración | **Parcialmente obsoleto.** Ver sección 8. |
| **EIP** — *Enterprise Integration Patterns* | Hohpe, Woolf (2003) | 65 patrones de mensajería. Es la base de Apache Camel | Vigente, muy vigente |
| **Microservices Patterns** / microservices.io | Richardson (2018) | 44 patrones organizados como *pattern language* | Vigente |
| **MAP** — Microservice API Patterns | Zimmermann, Stocker, Lübke, Zdun, Pautasso | Patrones de diseño y evolución de APIs, desde la perspectiva de los datos "por fuera" | Vigente |
| **Effective Java** | Bloch (3ª ed. 2018) | Idioms de Java; incluye reinterpretaciones de Builder, Static Factory, Singleton | Vigente |

Una nota honesta sobre PoEAA: Fowler mismo señala que *"muchos patrones ahora están implementados por frameworks comunes"*, pero sostiene que siguen siendo relevantes porque *"los frameworks aún requieren que tomes decisiones sobre cómo usarlos, y conocer los patrones subyacentes es esencial para elegir bien"*. El catálogo en línea no ha cambiado desde su publicación original en 2003.

---

## 3. Principios que gobiernan el uso de patrones

### 3.1 SOLID (Robert C. Martin)

| Principio | Enunciado | Señal de violación en Spring |
|---|---|---|
| **SRP** — Single Responsibility | *Un módulo debe ser responsable ante uno y solo un actor.* **No** es "una clase hace una sola cosa" — Martin insiste en que ese es el error de interpretación más común. | Un `OrderService` que cambia tanto cuando cambian las reglas de facturación como cuando cambia el formato del reporte |
| **OCP** — Open/Closed | Abierto a extensión, cerrado a modificación | Un `switch` sobre un enum de tipos que crece con cada nuevo caso |
| **LSP** — Liskov Substitution | Un subtipo debe poder sustituir a su tipo base | Una subclase que lanza `UnsupportedOperationException` |
| **ISP** — Interface Segregation | Muchas interfaces específicas antes que una general | Un `Repository` con 30 métodos de los que cada cliente usa 2 |
| **DIP** — Dependency Inversion | Depender de abstracciones, no de concreciones | Un `@Service` que inyecta `OrderJpaRepository` en vez de un puerto propio |

**DIP es el principio que sostiene hexagonal, onion y clean.** Los demás son higiene de diseño; este es estructural.

### 3.2 Principios de cohesión y acoplamiento de componentes

Menos conocidos que SOLID pero igual de útiles al decidir módulos (Martin, *Clean Architecture*):

**Cohesión:**
- **REP** (Reuse/Release Equivalence) — el grano de reuso es el grano de release.
- **CCP** (Common Closure) — clases que cambian por la misma razón, en el mismo componente. *Es el SRP a nivel de componente.*
- **CRP** (Common Reuse) — no fuerces a los usuarios a depender de lo que no usan. *Es el ISP a nivel de componente.*

Tensión: REP y CCP empujan a componentes grandes; CRP empuja a componentes pequeños.

**Acoplamiento:**
- **ADP** (Acyclic Dependencies) — sin ciclos en el grafo de dependencias. *Esto es exactamente lo que verifica `slices().should().beFreeOfCycles()` en ArchUnit.*
- **SDP** (Stable Dependencies) — depende en la dirección de la estabilidad.
- **SAP** (Stable Abstractions) — un componente estable debe ser abstracto.

### 3.3 GRASP

Patrones de asignación de responsabilidades (Craig Larman). El más útil:

- **Information Expert** — asigna la responsabilidad a la clase que tiene la información necesaria. **No aplicar este principio es la causa directa del modelo de dominio anémico.**
- Otros: Creator, Controller, Low Coupling, High Cohesion, Polymorphism, Pure Fabrication, Indirection, Protected Variations.

### 3.4 Las reglas pragmáticas

1. **Un patrón no es un objetivo.** El objetivo es resolver el problema; el patrón es un medio con nombre.
2. **No apliques un patrón preventivamente** (YAGNI). Aplica `Strategy` cuando haya dos estrategias, no cuando imagines que podría haberlas.
3. **Documenta qué patrón usaste y por qué.** Es el hallazgo empírico más replicado (ver doc 1, §11.2): la documentación del patrón es lo que convierte la indirección en ventaja.
4. **Regla de tres:** duplica una vez sin preocuparte; a la tercera, abstrae.
5. **Si tienes que explicar el patrón cada vez que alguien lee el código, el patrón está mal elegido o mal nombrado.**

---

## 4. Patrones GoF: creacionales

### 4.1 Factory Method

**Intención:** definir una interfaz para crear un objeto, dejando que las subclases decidan qué clase instanciar.

**Cuándo:** cuando la clase concreta a crear depende de contexto o configuración, y quieres aislar esa decisión.

**Cuándo NO:** cuando solo hay una implementación. Un `UserFactory.create()` que siempre hace `new User()` es ruido.

```java
public interface NotificationChannel {
    void send(Notification notification);
}

// Factory method basado en un enum — patrón muy usado en Spring
@Component
@RequiredArgsConstructor
public class NotificationChannelFactory {

    private final List<NotificationChannel> channels;   // Spring inyecta todas
    private Map<ChannelType, NotificationChannel> byType;

    @PostConstruct
    void init() {
        this.byType = channels.stream()
                .collect(toMap(NotificationChannel::type, identity()));
    }

    public NotificationChannel forType(ChannelType type) {
        return Optional.ofNullable(byType.get(type))
                .orElseThrow(() -> new UnsupportedChannelException(type));
    }
}
```

> **Idiom Java preferible en muchos casos:** *static factory method* (Bloch, *Effective Java*, ítem 1). `Money.ofCop(1500)` es más expresivo que `new Money(...)`, puede devolver instancias cacheadas y puede devolver subtipos.

**En Spring:** `BeanFactory` y `ApplicationContext` son el ejemplo canónico. Spring trata el contenedor de beans como una fábrica que produce beans.

### 4.2 Abstract Factory

**Intención:** crear familias de objetos relacionados sin especificar sus clases concretas.

**Cuándo:** cuando los objetos vienen en familias coherentes que no deben mezclarse (p. ej., un conjunto completo de generadores de código para un dialecto SQL, o para un estilo de arquitectura).

**Cuándo NO:** si solo hay una familia. Se degrada a Factory Method con más ceremonia.

```java
// Caso real: familias de artefactos según el estilo de arquitectura a generar
public interface ArchitectureArtifactFactory {
    ControllerWriter controllerWriter();
    ServiceWriter    serviceWriter();
    RepositoryWriter repositoryWriter();
    TestWriter       testWriter();
}

public final class HexagonalArtifactFactory implements ArchitectureArtifactFactory {
    @Override public ControllerWriter controllerWriter() { return new RestAdapterWriter(); }
    @Override public ServiceWriter    serviceWriter()    { return new UseCaseWriter(); }
    @Override public RepositoryWriter repositoryWriter() { return new PersistenceAdapterWriter(); }
    @Override public TestWriter       testWriter()       { return new PureJUnitTestWriter(); }
}

public final class LayeredArtifactFactory implements ArchitectureArtifactFactory {
    @Override public ControllerWriter controllerWriter() { return new RestControllerWriter(); }
    @Override public ServiceWriter    serviceWriter()    { return new ServiceImplWriter(); }
    @Override public RepositoryWriter repositoryWriter() { return new JpaRepositoryWriter(); }
    @Override public TestWriter       testWriter()       { return new MockitoTestWriter(); }
}
```

### 4.3 Builder

**Intención:** separar la construcción de un objeto complejo de su representación.

**Cuándo:** constructores con más de 4 parámetros, muchos opcionales, o construcción por pasos.

**Cuándo NO:** objetos de 2–3 campos obligatorios. Un `record` resuelve mejor.

```java
// Builder clásico con validación en build()
public final class ProjectSpec {

    private final String groupId;
    private final String artifactId;
    private final JavaVersion javaVersion;
    private final ArchitectureStyle style;
    private final List<Dependency> dependencies;

    private ProjectSpec(Builder b) {
        this.groupId = b.groupId;
        this.artifactId = b.artifactId;
        this.javaVersion = b.javaVersion;
        this.style = b.style;
        this.dependencies = List.copyOf(b.dependencies);
    }

    public static Builder builder() { return new Builder(); }

    public static final class Builder {
        private String groupId;
        private String artifactId;
        private JavaVersion javaVersion = JavaVersion.JAVA_21;
        private ArchitectureStyle style = ArchitectureStyle.LAYERED;
        private final List<Dependency> dependencies = new ArrayList<>();

        public Builder groupId(String v)              { this.groupId = v; return this; }
        public Builder artifactId(String v)           { this.artifactId = v; return this; }
        public Builder javaVersion(JavaVersion v)     { this.javaVersion = v; return this; }
        public Builder style(ArchitectureStyle v)     { this.style = v; return this; }
        public Builder addDependency(Dependency d)    { this.dependencies.add(d); return this; }

        public ProjectSpec build() {
            requireNonBlank(groupId, "groupId");
            requireNonBlank(artifactId, "artifactId");
            return new ProjectSpec(this);
        }
    }
}
```

> **Alternativa moderna:** si el objeto es inmutable y los campos son obligatorios, usa `record` + *compact constructor* para validar. Reserva Builder para cuando hay opcionalidad real.

**En Spring:** `WebClient.builder()`, `RestClient.builder()`, `SpringApplicationBuilder`, `UriComponentsBuilder`, el `HttpSecurity` DSL.

### 4.4 Singleton

**Intención:** una sola instancia con punto de acceso global.

**El matiz que todo desarrollador Spring debe saber:** el *scope* singleton de Spring **no es** el patrón Singleton de GoF. El patrón dice "una instancia por classloader". Spring dice **"una instancia por contenedor IoC, por definición de bean"**. Es el scope por defecto.

**Cuándo implementarlo a mano:** casi nunca en una aplicación Spring. Deja que el contenedor lo haga.

**Si debes hacerlo:** usa `enum` (Bloch, *Effective Java*, ítem 3) — es la única forma a prueba de reflexión y serialización.

```java
public enum ConfigurationRegistry {
    INSTANCE;

    private final Map<String, String> values = new ConcurrentHashMap<>();

    public Optional<String> get(String key) { return Optional.ofNullable(values.get(key)); }
}
```

**Trampa crítica:** un bean singleton de Spring con estado mutable **no es thread-safe**. Si tienes un campo mutable en un `@Service`, tienes un bug esperando una petición concurrente.

### 4.5 Prototype

**Intención:** crear objetos clonando un prototipo.

**Cuándo:** cuando crear desde cero es caro y hay un objeto base del que partir.

**En Spring:** `@Scope("prototype")` — se crea una instancia nueva en cada inyección o petición al contenedor.

```java
@Component
@Scope(ConfigurableBeanFactory.SCOPE_PROTOTYPE)
public class GenerationSession {
    private final List<GeneratedFile> files = new ArrayList<>();  // estado mutable: por eso prototype
}
```

---

## 5. Patrones GoF: estructurales

### 5.1 Adapter

**Intención:** convertir la interfaz de una clase en otra que el cliente espera.

**Cuándo:** integrar una librería o servicio externo cuya interfaz no controlas.

**Es el patrón que da nombre a la arquitectura hexagonal**: un adaptador driven implementa un puerto convirtiendo métodos agnósticos en llamadas tecnológicas concretas.

Del lado driver ocurre lo mismo en sentido contrario: un `@RestController` y un `@Endpoint` SOAP son dos adaptadores que convierten peticiones de protocolos distintos (JSON por HTTP y sobres XML) en llamadas al mismo caso de uso. Ver [REST y SOAP en el mismo proyecto](rest-y-soap.md#5-rest-y-soap-en-el-mismo-proyecto).

```java
// Puerto: lo define la aplicación, en SU vocabulario
public interface ExchangeRatePort {
    Rate rateFor(Currency from, Currency to, LocalDate date);
}

// Adaptador: habla el vocabulario del proveedor
@Component
@RequiredArgsConstructor
class BanrepExchangeRateAdapter implements ExchangeRatePort {

    private final RestClient restClient;

    @Override
    public Rate rateFor(Currency from, Currency to, LocalDate date) {
        BanrepTrmResponse response = restClient.get()
                .uri("/trm?fecha={d}", date)
                .retrieve()
                .body(BanrepTrmResponse.class);
        return new Rate(from, to, response.valor(), date);   // traduce al dominio
    }
}
```

### 5.2 Decorator

**Intención:** añadir responsabilidades a un objeto dinámicamente, sin herencia.

**Cuándo:** capas opcionales de comportamiento (caché, logging, métricas, reintentos) sobre la misma interfaz.

```java
public interface PriceCalculator {
    Money calculate(Order order);
}

@RequiredArgsConstructor
public final class CachingPriceCalculator implements PriceCalculator {

    private final PriceCalculator delegate;
    private final Cache<OrderId, Money> cache;

    @Override
    public Money calculate(Order order) {
        return cache.get(order.id(), id -> delegate.calculate(order));
    }
}

@RequiredArgsConstructor
public final class AuditedPriceCalculator implements PriceCalculator {

    private final PriceCalculator delegate;
    private final AuditLog auditLog;

    @Override
    public Money calculate(Order order) {
        Money result = delegate.calculate(order);
        auditLog.record(order.id(), result);
        return result;
    }
}

// Composición en el Composition Root
@Bean
PriceCalculator priceCalculator(Cache<OrderId, Money> cache, AuditLog log) {
    return new AuditedPriceCalculator(
               new CachingPriceCalculator(new DefaultPriceCalculator(), cache),
               log);
}
```

**En Java estándar:** `BufferedInputStream`, `InputStreamReader` — toda la jerarquía de `java.io` es Decorator.

**Nota:** en Spring, el 90 % de los casos de Decorator se resuelven mejor con AOP (`@Cacheable`, `@Transactional`, `@Observed`), que internamente usa Proxy. Usa Decorator explícito cuando el orden de composición importa y debe ser visible.

### 5.3 Proxy

**Intención:** un sustituto que controla el acceso al objeto real.

**En Spring esto es omnipresente.** Todo el AOP funciona con proxies, de dos tipos:
- **JDK Dynamic Proxies** — cuando el bean implementa interfaces.
- **CGLib Proxies** — cuando se proxea la clase directamente.

Esto explica una de las trampas más comunes de Spring:

```java
@Service
public class OrderService {

    @Transactional
    public void outer() {
        inner();          // ⚠️ NO pasa por el proxy → @Transactional NO se aplica
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void inner() { /* ... */ }
}
```

La llamada interna (`this.inner()`) no atraviesa el proxy, así que las anotaciones de AOP se ignoran. La solución: separar en otro bean, o inyectarse a sí mismo (feo), o usar `TransactionTemplate`.

### 5.4 Facade

**Intención:** una interfaz unificada y simple sobre un subsistema complejo.

**Cuándo:** cuando varios clientes necesitan un subconjunto coherente de un subsistema grande.

**Dos usos muy relevantes para tu stack:**
1. En Angular, el patrón Facade entre componentes y el store (ver §11.3).
2. En backend, el equivalente de *Session Facade* de Core J2EE modernizado: un caso de uso que orquesta varios agregados.

### 5.5 Composite

**Intención:** tratar objetos individuales y composiciones de forma uniforme, en una estructura de árbol.

**Cuándo:** jerarquías parte-todo. Estructuras de carpetas y ficheros, árboles de menú, expresiones.

```java
// Directamente aplicable a un generador de proyectos
public sealed interface ProjectNode permits FileNode, DirectoryNode {
    String name();
    void writeTo(Path destination) throws IOException;
}

public record FileNode(String name, String content) implements ProjectNode {
    @Override
    public void writeTo(Path destination) throws IOException {
        Files.writeString(destination.resolve(name), content, StandardCharsets.UTF_8);
    }
}

public record DirectoryNode(String name, List<ProjectNode> children) implements ProjectNode {
    @Override
    public void writeTo(Path destination) throws IOException {
        Path dir = Files.createDirectories(destination.resolve(name));
        for (ProjectNode child : children) {
            child.writeTo(dir);
        }
    }
}
```

### 5.6 Bridge

**Intención:** desacoplar una abstracción de su implementación para que ambas varíen independientemente.

**Cuándo:** dos dimensiones de variación ortogonales. Si tienes 3 tipos de reporte × 4 formatos de salida, Bridge evita 12 clases.

**Cuándo NO:** una sola dimensión de variación. Entonces es Strategy.

### 5.7 Flyweight

**Intención:** compartir instancias para soportar grandes cantidades de objetos de grano fino.

**En Java:** el caché de `Integer.valueOf()` para −128..127, el *string pool*, `Boolean.TRUE`.

Raramente lo implementarás tú, pero conocerlo explica por qué `==` funciona con `Integer` pequeños y falla con grandes.

---

## 6. Patrones GoF: de comportamiento

### 6.1 Strategy

**Intención:** encapsular algoritmos intercambiables y hacerlos sustituibles.

**Es, con diferencia, el patrón más útil en aplicaciones empresariales.** Resuelve el `switch` que crece.

```java
public interface DiscountPolicy {
    boolean appliesTo(Order order);
    Money discountFor(Order order);
}

@Component
class VolumeDiscountPolicy implements DiscountPolicy {
    @Override public boolean appliesTo(Order order) { return order.itemCount() >= 10; }
    @Override public Money discountFor(Order order) { return order.subtotal().percent(5); }
}

@Component
class LoyaltyDiscountPolicy implements DiscountPolicy {
    @Override public boolean appliesTo(Order order) { return order.customer().isGold(); }
    @Override public Money discountFor(Order order) { return order.subtotal().percent(8); }
}

// Spring inyecta todas las implementaciones en la lista. Añadir una política
// nueva = crear una clase. Cero modificaciones. Esto es OCP funcionando.
@Service
@RequiredArgsConstructor
public class DiscountCalculator {

    private final List<DiscountPolicy> policies;

    public Money bestDiscountFor(Order order) {
        return policies.stream()
                .filter(p -> p.appliesTo(order))
                .map(p -> p.discountFor(order))
                .max(Comparator.comparing(Money::amount))
                .orElse(Money.ZERO);
    }
}
```

> **Orden:** si necesitas priorizar, usa `@Order(1)` o implementa `Ordered`. Spring respeta el orden al inyectar la lista.

**Variante funcional:** en Java moderno, una estrategia de un solo método puede ser simplemente una lambda o un `Function<Order, Money>`. Usa la interfaz nombrada cuando el nombre aporte significado de dominio; usa la lambda cuando no.

### 6.2 Observer

**Intención:** notificar automáticamente a dependientes cuando un objeto cambia de estado.

**En Spring:** `ApplicationEvent` + `@EventListener`. En DDD: *Domain Events*.

```java
public record OrderConfirmed(OrderId orderId, CustomerId customerId, Money total) {}

@Service
@RequiredArgsConstructor
public class ConfirmOrderService {

    private final OrderRepository orders;
    private final ApplicationEventPublisher events;

    @Transactional
    public void confirm(OrderId id) {
        Order order = orders.findById(id).orElseThrow();
        order.confirm();
        orders.save(order);
        events.publishEvent(new OrderConfirmed(id, order.customerId(), order.total()));
    }
}

@Component
class InvoiceOnOrderConfirmed {

    // AFTER_COMMIT: solo si la transacción tuvo éxito
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(OrderConfirmed event) { /* emitir factura */ }
}
```

**El problema de los eventos en memoria:** si la aplicación cae entre el commit y el procesamiento del listener, el evento se pierde. La solución es el patrón **Transactional Outbox** (§9.4). Spring Modulith lo implementa con su *Event Publication Registry*.

**En Angular:** RxJS es Observer llevado al extremo. `Subject`, `BehaviorSubject`, `Observable`.

### 6.3 Template Method

**Intención:** definir el esqueleto de un algoritmo, dejando pasos concretos a las subclases.

**En Spring esto está por todas partes:** `JdbcTemplate`, `RestTemplate` (ahora deprecado), `TransactionTemplate`, `JmsTemplate`, `RedisTemplate`. El framework define el esqueleto (abrir conexión, manejar errores, cerrar recursos) y tú aportas solo la parte variable.

```java
public abstract class AbstractImportJob<T> {

    // El template method: final para que nadie rompa la secuencia
    public final ImportResult run(Path source) {
        validate(source);
        List<T> records = parse(source);
        List<T> valid = records.stream().filter(this::isValid).toList();
        persist(valid);
        return new ImportResult(records.size(), valid.size());
    }

    protected void validate(Path source) { /* default */ }
    protected abstract List<T> parse(Path source);
    protected abstract boolean isValid(T record);
    protected abstract void persist(List<T> records);
}
```

**Advertencia:** Template Method usa herencia, que es acoplamiento fuerte. Si puedes resolverlo con Strategy (composición), hazlo. Reserva Template Method para cuando el orden de los pasos *sea* la abstracción.

### 6.4 Chain of Responsibility

**Intención:** pasar una petición por una cadena de manejadores hasta que uno la atienda.

**En Spring:** la cadena de filtros de Spring Security, los `HandlerInterceptor`, los `ClientHttpRequestInterceptor`. En Core J2EE se llamaba *Intercepting Filter*.

**En Angular:** `HttpInterceptor` es exactamente esto.

```java
// Interceptor en Spring Boot 4 con RestClient
@Bean
RestClient inventoryClient(RestClient.Builder builder) {
    return builder
            .baseUrl("https://inventory.internal")
            .requestInterceptor(new CorrelationIdInterceptor())
            .requestInterceptor(new AuthTokenInterceptor())
            .build();
}
```

```ts
// Interceptor funcional en Angular moderno
export const correlationIdInterceptor: HttpInterceptorFn = (req, next) => {
  const withId = req.clone({
    setHeaders: { 'X-Correlation-Id': crypto.randomUUID() },
  });
  return next(withId);
};

// bootstrap
provideHttpClient(withInterceptors([correlationIdInterceptor, authInterceptor]));
```

### 6.5 Command

**Intención:** encapsular una petición como objeto.

**Es la base de CQRS, de las sagas y de los casos de uso en arquitectura hexagonal.** En Java moderno, un comando es un `record`.

```java
public record CreateOrderCommand(
        CustomerId customerId,
        List<OrderLine> lines,
        ShippingAddress address) {

    public CreateOrderCommand {
        Objects.requireNonNull(customerId);
        if (lines == null || lines.isEmpty()) {
            throw new IllegalArgumentException("an order needs at least one line");
        }
        lines = List.copyOf(lines);   // defensiva
    }
}
```

### 6.6 State

**Intención:** permitir que un objeto cambie de comportamiento cuando cambia su estado interno.

**Cuándo:** máquinas de estado de negocio reales — pedidos, pólizas, reclamaciones, trámites. Es muy superior a un `switch (estado)` repartido por el código.

```java
// Con sealed interfaces (Java 17+) el compilador verifica exhaustividad
public sealed interface OrderState
        permits Draft, Confirmed, Shipped, Delivered, Cancelled {

    OrderState confirm();
    OrderState cancel();

    default OrderState invalidTransition(String action) {
        throw new InvalidTransitionException(getClass().getSimpleName(), action);
    }
}

public record Draft() implements OrderState {
    @Override public OrderState confirm() { return new Confirmed(Instant.now()); }
    @Override public OrderState cancel()  { return new Cancelled(Instant.now()); }
}

public record Shipped(Instant at, TrackingNumber tracking) implements OrderState {
    @Override public OrderState confirm() { return invalidTransition("confirm"); }
    @Override public OrderState cancel()  { return invalidTransition("cancel"); }
}

// El switch exhaustivo sobre sealed no necesita default — el compilador avisa
// si añades un estado y olvidas tratarlo. Esa es la ganancia real.
String describe(OrderState state) {
    return switch (state) {
        case Draft d        -> "borrador";
        case Confirmed c    -> "confirmado el " + c.at();
        case Shipped s      -> "enviado, guía " + s.tracking();
        case Delivered d    -> "entregado";
        case Cancelled c    -> "cancelado";
    };
}
```

### 6.7 Los demás GoF, en una línea cada uno

| Patrón | Intención | Dónde lo verás |
|---|---|---|
| **Iterator** | Recorrer una colección sin exponer su representación | `Iterable`/`Iterator`, `Stream` |
| **Mediator** | Un objeto centraliza la comunicación entre colegas | `ApplicationEventPublisher`, MediatR en .NET, buses de comandos |
| **Memento** | Capturar y restaurar estado sin violar encapsulación | Undo, snapshots en Event Sourcing |
| **Visitor** | Añadir operaciones a una jerarquía sin modificarla | Recorrido de AST, generadores de código. En Java moderno, *pattern matching* sobre `sealed` lo sustituye a menudo |
| **Interpreter** | Evaluar sentencias de un lenguaje | Motores de reglas, SpEL de Spring |
| **Null Object** | Un objeto que no hace nada en vez de `null` | No es GoF (es de Woolf), pero PoEAA lo lista como *Special Case* |

---

## 7. Patrones empresariales (PoEAA)

El catálogo completo organizado por categorías, con el matiz de cuáles usar hoy.

### 7.1 Patrones de lógica de dominio

| Patrón | Qué es | Cuándo usarlo |
|---|---|---|
| **Transaction Script** | Un procedimiento por operación de negocio, con llamadas directas a la BD o a una envoltura fina | Lógica simple, CRUD, reportes. Fowler señala que *"puede ser apropiado para muchas aplicaciones de negocio simples, y evita una capa compleja de mapeo OO-BD"* |
| **Domain Model** | Objetos que combinan datos y comportamiento | Lógica compleja, invariantes, reglas que cambian |
| **Table Module** | Una instancia maneja toda la lógica de una tabla | Entornos con *record sets* (más .NET que Java) |
| **Service Layer** | Una frontera de servicios que define las operaciones disponibles | Casi siempre, en combinación con cualquiera de los anteriores |

**La decisión real:** Transaction Script vs Domain Model. La respuesta honesta es la de Fowler: depende de la complejidad de las reglas. Con 3 reglas, Domain Model es sobreingeniería. Con 300, Transaction Script se vuelve inmantenible.

### 7.2 Patrones de origen de datos

| Patrón | Qué es | En Java |
|---|---|---|
| **Table Data Gateway** | Un objeto que accede a una tabla; un método por operación SQL | `JdbcTemplate` + DAO |
| **Row Data Gateway** | Un objeto por fila | Poco usado hoy |
| **Active Record** | La entidad sabe persistirse: `order.save()` | Spring Data JDBC con `CrudRepository` se acerca; Ruby on Rails es el ejemplo canónico. **No** es el modelo de JPA |
| **Data Mapper** | Capa que mueve datos entre objetos y BD manteniéndolos independientes | **Esto es JPA/Hibernate** |

### 7.3 Patrones objeto-relacionales de comportamiento

| Patrón | Qué resuelve | En Java |
|---|---|---|
| **Unit of Work** | Agrupa cambios y los coordina en una transacción | El `EntityManager`/`PersistenceContext` de JPA **es** una Unit of Work |
| **Identity Map** | Un objeto por fila por sesión, evitando duplicados | El caché de primer nivel de Hibernate |
| **Lazy Load** | Cargar datos solo cuando se necesitan | `FetchType.LAZY`. **Y la fuente del 80 % de los problemas N+1** |

### 7.4 Repository: el patrón más malinterpretado

**Definición de Fowler:** media entre el dominio y las capas de mapeo de datos usando una interfaz tipo colección para acceder a objetos de dominio.

**Definición de DDD (Evans):** una colección *en memoria* de agregados raíz.

**Lo que la mayoría de proyectos Spring hace:** `interface OrderRepository extends JpaRepository<OrderEntity, Long>` — que es un **Table Data Gateway generado**, no un Repository de DDD.

La diferencia práctica:

```java
// ❌ Esto no es un Repository de DDD: habla de tablas, filas y tipos de infraestructura
public interface OrderRepository extends JpaRepository<OrderEntity, Long> {
    List<OrderEntity> findByCustomerIdAndStatusAndCreatedAtBetween(
            Long customerId, String status, LocalDateTime from, LocalDateTime to);
}

// ✅ Repository de DDD: habla el lenguaje del dominio, devuelve agregados
public interface OrderRepository {
    Optional<Order> findById(OrderId id);
    List<Order> pendingOrdersOf(CustomerId customer);
    void save(Order order);
}

// La implementación, en infraestructura, usa el JpaRepository como detalle interno
@Component
@RequiredArgsConstructor
class JpaOrderRepository implements OrderRepository {

    private final SpringDataOrderRepository jpa;
    private final OrderMapper mapper;

    @Override
    public Optional<Order> findById(OrderId id) {
        return jpa.findById(id.value()).map(mapper::toDomain);
    }

    @Override
    public List<Order> pendingOrdersOf(CustomerId customer) {
        return jpa.findByCustomerIdAndStatus(customer.value(), "PENDING")
                  .stream().map(mapper::toDomain).toList();
    }

    @Override
    public void save(Order order) {
        jpa.save(mapper.toEntity(order));
    }
}
```

**Reglas de Repository bien hecho:**
1. **Uno por agregado raíz**, no uno por tabla.
2. Expone **lo que el dominio necesita**, no lo que la BD permite.
3. Devuelve **objetos de dominio**, nunca `Optional<JpaEntity>` hacia arriba.
4. Sus métodos se nombran en lenguaje de negocio.

**La crítica legítima:** si tu "repositorio de dominio" solo delega 1:1 a Spring Data sin mapeo, estás añadiendo una capa que no aporta. En ese caso, usa Spring Data directamente y sé honesto sobre que estás en arquitectura en capas, no hexagonal.

### 7.5 Patrones de presentación web

| Patrón | Qué es | Hoy |
|---|---|---|
| **Model View Controller** | Separar modelo, vista y controlador | La "MVC" de Spring MVC |
| **Page Controller** | Un controlador por página | Spring MVC con `@Controller` y vistas |
| **Front Controller** | Un único punto de entrada que despacha | **El `DispatcherServlet` de Spring ES esto** |
| **Template View** | Renderizar HTML con marcadores | Thymeleaf, JSP |
| **Transform View** | Transformar datos de dominio a HTML elemento a elemento | XSLT |
| **Two Step View** | Transformar a una representación lógica y luego a HTML | Layouts |
| **Application Controller** | Punto centralizado para el flujo de pantallas | Spring Web Flow |

### 7.6 Patrones de distribución y base

| Patrón | Qué es | Hoy |
|---|---|---|
| **Remote Facade** | Interfaz de grano grueso sobre objetos de grano fino | Un `@RestController` bien diseñado |
| **Data Transfer Object (DTO)** | Un objeto que lleva datos entre procesos | **Vigente y necesario.** En Java moderno: `record` |
| **Gateway** | Objeto que encapsula el acceso a un sistema externo | Adaptador driven en hexagonal |
| **Mapper** | Objeto que comunica dos subsistemas sin que se conozcan | MapStruct |
| **Layer Supertype** | Un tipo base para todos los tipos de una capa | `BaseEntity` con id y auditoría |
| **Separated Interface** | Definir la interfaz en un paquete distinto de la implementación | **Es exactamente el mecanismo de los puertos** |
| **Registry** | Objeto bien conocido donde otros encuentran servicios | El `ApplicationContext`. Hoy se prefiere DI |
| **Value Object** | Objeto pequeño cuya igualdad es por valor | `record` |
| **Money** | Representar cantidades monetarias correctamente | **Úsalo. `BigDecimal` suelto es una bomba de tiempo** |
| **Special Case** | Una subclase que da comportamiento para casos especiales | Null Object, `Optional` |
| **Plugin** | Enlazar clases en configuración, no en compilación | Spring Boot auto-configuration |
| **Service Stub** | Reemplazar un servicio problemático en pruebas | WireMock, Testcontainers |

**Sobre DTO:** la pregunta recurrente es "¿necesito DTOs si ya tengo entidades?". Sí, por tres razones concretas:
1. Exponer una entidad JPA en un `@RestController` serializa relaciones *lazy* y provoca `LazyInitializationException` o consultas sorpresa.
2. Acoplas tu contrato público al esquema de base de datos: renombrar una columna rompe clientes.
3. Expones campos que no deberías (hashes, flags internos).

```java
// DTO como record — inmutable, conciso, con validación declarativa
public record CreateOrderRequest(
        @NotNull UUID customerId,
        @NotEmpty @Valid List<OrderLineRequest> lines,
        @NotBlank String shippingAddress) {

    public record OrderLineRequest(
            @NotNull UUID productId,
            @Positive int quantity) {}
}

public record OrderResponse(
        UUID id,
        String status,
        BigDecimal total,
        String currency,
        Instant createdAt) {}
```

---

## 8. Patrones Java EE / Core J2EE: qué sobrevive

El catálogo de Alur, Crupi y Malks (Sun Microsystems, 2001) organiza 16 patrones en tres capas. Es historia viva del ecosistema Java, y **mucha de la terminología que oyes en empresas colombianas viene de aquí**. Pero no todo sigue siendo buena práctica.

### Capa de presentación

| Patrón | Qué resuelve | Estado hoy |
|---|---|---|
| **Intercepting Filter** | Pre/post-procesamiento de peticiones | ✅ Vigente: `Filter`, `HandlerInterceptor`, Spring Security |
| **Front Controller** | Punto de entrada centralizado | ✅ Vigente: `DispatcherServlet` |
| **View Helper** | Separar lógica de formateo de la vista | ✅ Vigente: taglibs, dialectos de Thymeleaf |
| **Composite View** | Componer vistas desde subvistas | ✅ Vigente: layouts, fragments |
| **Service to Worker** / **Dispatcher View** | Variantes de cómo se reparte el control entre dispatcher y vista | ⚠️ Terminología histórica |

### Capa de negocio

| Patrón | Qué resuelve | Estado hoy |
|---|---|---|
| **Business Delegate** | Reduce acoplamiento entre capas remotas y encapsula una Session Facade | ❌ **Obsoleto** con DI. Era necesario por JNDI y EJB remotos |
| **Service Locator** | Simplifica el acceso a servicios de negocio | ❌ **Hoy es un antipatrón** frente a inyección de dependencias: oculta dependencias y rompe testabilidad |
| **Session Facade** | Coordina operaciones entre varios objetos de negocio en un flujo; expone solo las interfaces requeridas y oculta las interacciones complejas | ✅ **Vive como "caso de uso" o "application service"**. El concepto es excelente; la implementación con EJB no |
| **Application Service** | Centraliza lógica de negocio que cruza varios objetos | ✅ Vive como *application service* |
| **Business Object** | Separa datos y lógica de negocio con un modelo de objetos | ✅ Es el Domain Model |
| **Composite Entity** | Modela una red de entidades relacionadas | ✅ Es el **Agregado** de DDD |
| **Transfer Object** (antes *Value Object*) | Transferir datos de negocio entre capas | ✅ Es el DTO |
| **Transfer Object Assembler** | Construir un DTO compuesto desde varias fuentes | ✅ Vive como mapper / assembler / `API Composition` |
| **Value List Handler** | Manejar listas grandes con paginación del lado servidor | ✅ Vive como `Page<T>` / `Pageable` de Spring Data |

### Capa de integración

| Patrón | Qué resuelve | Estado hoy |
|---|---|---|
| **Data Access Object (DAO)** | Abstraer y encapsular los mecanismos de acceso a datos | ⚠️ **Conceptualmente vigente, pero sustituido**: Spring Data genera lo que el DAO hacía a mano. Si usas DAO + JPA, probablemente estés duplicando |
| **Service Activator** | Procesar peticiones asíncronas | ✅ Vive como listener de mensajes |
| **Domain Store** | Persistencia transparente | ✅ Es JPA |
| **Web Service Broker** | Exponer y coordinar servicios web | ✅ Vive como API Gateway |

### El resumen que importa

Tres patrones de este catálogo **han envejecido mal y conviene no replicarlos**:
- **Service Locator** → usa inyección de dependencias.
- **Business Delegate** → no tienes EJB remotos; no lo necesitas.
- **DAO sobre JPA** → si tu DAO solo envuelve el `EntityManager`, estás añadiendo una capa vacía. Usa Spring Data, o un adaptador de persistencia real (hexagonal) que *sí* mapea a dominio.

Y uno **ha envejecido muy bien**: **Session Facade**. Su descripción —*"abstrae las interacciones subyacentes entre objetos de negocio y provee una capa de servicio que expone solo las interfaces requeridas"*— es, literalmente, la definición de un puerto driver en arquitectura hexagonal.

---

## 9. Patrones distribuidos y de microservicios

Catálogo de referencia: `microservices.io` (Chris Richardson), 44 patrones organizados como lenguaje de patrones.

### 9.1 Descomposición

- **Decompose by business capability** — un servicio por capacidad de negocio.
- **Decompose by subdomain** — un servicio por subdominio DDD. Es la que mejor funciona, porque alinea fronteras técnicas con fronteras de lenguaje.
- **Strangler Fig** (Fowler) — migrar un monolito gradualmente, interceptando llamadas y redirigiéndolas al nuevo sistema, hasta que el viejo muere. **La única estrategia de migración que funciona de forma consistente.**

### 9.2 Datos

- **Database per Service** — cada servicio con su base privada. Es lo que hace que los microservicios sean microservicios.
- **Shared Database** — todos comparten. Más simple, pero acopla el esquema. Richardson lo lista como patrón legítimo, no como pecado.
- **Saga** — mantener consistencia mediante una secuencia de transacciones locales con compensaciones.
- **CQRS** — consultas mediante vistas materializadas.
- **Domain Event** — publicar un evento cada vez que cambian los datos.
- **Event Sourcing** — persistir agregados como secuencia de eventos.

### 9.3 Saga: las dos variantes

```
COREOGRAFÍA — sin coordinador central
   Order Service ──OrderCreated──▶ Payment Service ──PaymentCompleted──▶ Shipping Service
        ◀──────────── OrderApproved ────────────────────────────────────────┘

   + Simple con 2-3 pasos
   − Con 5+ pasos nadie entiende el flujo completo: está repartido

ORQUESTACIÓN — un coordinador explícito
                  ┌──────────────────┐
                  │  OrderSaga       │
                  └──┬────┬─────┬────┘
                     ▼    ▼     ▼
              Payment  Inventory  Shipping

   + El flujo está en un sitio, legible y testeable
   − Riesgo de que el orquestador acumule lógica de negocio
```

**Regla práctica:** hasta 3 participantes, coreografía. Más de 3, orquestación.

### 9.4 Transactional Outbox — el patrón que evita el bug invisible

**El problema:** necesitas guardar en la base de datos *y* publicar un mensaje. No puedes hacer ambas cosas atómicamente (son dos sistemas). Si guardas y luego publicas, un fallo entre medias pierde el mensaje. Si publicas y luego guardas, puedes publicar algo que nunca se guardó.

**La solución:** escribe el mensaje en una tabla `outbox` **dentro de la misma transacción** que el cambio de negocio. Un proceso aparte lee esa tabla y publica.

Dos formas de leer la outbox:
- **Polling Publisher** — consultar la tabla periódicamente. Simple.
- **Transaction Log Tailing** — leer el log de la base de datos (CDC con Debezium). Más eficiente, más infraestructura.

```java
// Spring Modulith hace esto por ti: el evento se persiste en la misma transacción
@Transactional
public OrderId place(PlaceOrderCommand command) {
    Order order = Order.create(command.customerId(), command.lines());
    orders.save(order);
    events.publishEvent(new OrderPlaced(order.id()));   // va al Event Publication Registry
    return order.id();
}
```

```properties
# Externalización a Kafka con spring-modulith-events-kafka
spring.modulith.events.externalization.enabled=true
```

### 9.5 API externa

- **API Gateway** — punto de entrada único; enrutamiento, agregación, autenticación, rate limiting.
- **Backends for Frontends (BFF)** — un gateway por tipo de cliente (web, móvil, partner). Evita que un único gateway acumule necesidades contradictorias.
- **API Composition** — implementar una consulta distribuida como una serie de consultas locales y combinar resultados en memoria.

### 9.6 Fiabilidad

| Patrón | Qué hace | En Spring Boot 4 |
|---|---|---|
| **Circuit Breaker** | Deja de llamar a un servicio caído | `@CircuitBreaker` (Resilience4j) |
| **Retry** | Reintenta con backoff | `@Retryable` — **nativo en Framework 7** |
| **Timeout** | No esperes para siempre | Configuración del `RestClient` |
| **Bulkhead** | Aísla recursos para que un fallo no los consuma todos | `@ConcurrencyLimit` — **nativo en Framework 7** |
| **Idempotency Key** | La misma petición repetida no duplica el efecto | Implementación propia + tabla de claves |

```java
// Spring Framework 7: resiliencia sin dependencia externa
@Configuration
@EnableResilientMethods
class ResilienceConfig {}

@Service
class InventoryService {

    @Retryable(maxAttempts = 3, delay = 200, multiplier = 2)
    @ConcurrencyLimit(10)
    public StockLevel check(ProductId productId) { /* ... */ }
}
```

### 9.7 Observabilidad y operación

- **Health Check API** — endpoint que reporta salud. En Spring: `/actuator/health`.
- **Log aggregation**, **Distributed tracing**, **Application metrics**, **Audit logging**, **Exception tracking**.
- **Microservice Chassis** — un framework base que resuelve lo transversal. Spring Boot *es* un chassis.
- **Externalized configuration** — Spring Cloud Config, variables de entorno, ConfigMaps.

### 9.8 El Richardson Maturity Model (para tu API REST)

Modelo de Leonard Richardson, popularizado por Fowler, para evaluar cuán RESTful es una API. Evalúa tres factores: **URI, métodos HTTP e hipermedia**.

| Nivel | Nombre | Qué significa |
|---|---|---|
| **0** | The Swamp of POX | Un solo endpoint, un solo verbo (normalmente POST). RPC sobre HTTP |
| **1** | Resources | URIs que identifican recursos: `/orders`, `/orders/42` |
| **2** | HTTP Verbs | Uso semántico de GET/POST/PUT/PATCH/DELETE y de los códigos de estado |
| **3** | Hypermedia Controls (HATEOAS) | La respuesta incluye los enlaces a las transiciones posibles |

**La verdad del mercado:** la inmensa mayoría de APIs productivas viven en el **nivel 2**, y está bien. HATEOAS aporta valor real en APIs públicas de larga vida con clientes que no controlas; en una API interna entre tu Angular y tu Spring Boot, el coste suele superar al beneficio. Spring HATEOAS existe si lo necesitas.

**¿Y SOAP?** El modelo no se le aplica. SOAP usa una sola URL y siempre `POST`, lo que en esta escala sería el nivel 0, pero no es un defecto: SOAP no busca la semántica de HTTP, su contrato es el WSDL y la operación la decide el cuerpo del mensaje. Ver [REST y SOAP en Spring Boot 4](rest-y-soap.md).

```java
// Nivel 2 bien hecho, con versionado nativo de Spring Framework 7
@RestController
@RequestMapping("/api/orders")
class OrderController {

    @PostMapping(version = "1.0")
    ResponseEntity<OrderResponse> create(@Valid @RequestBody CreateOrderRequest request) {
        OrderId id = createOrder.handle(request.toCommand());
        return ResponseEntity
                .created(URI.create("/api/orders/" + id.value()))   // 201 + Location
                .body(OrderResponse.of(id));
    }

    @GetMapping(path = "/{id}", version = "1.0")
    ResponseEntity<OrderResponse> get(@PathVariable UUID id) {
        return findOrder.byId(new OrderId(id))
                .map(OrderResponse::from)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());   // 404
    }
}
```

### 9.9 Manejo de errores: RFC 9457 (Problem Details)

El estándar vigente para errores HTTP es **RFC 9457 — Problem Details for HTTP APIs** (que obsoletó al RFC 7807). Spring Boot lo soporta de forma nativa.

```java
@RestControllerAdvice
class GlobalExceptionHandler {

    @ExceptionHandler(OrderNotFoundException.class)
    ProblemDetail handle(OrderNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Order not found");
        problem.setType(URI.create("https://api.acme.com/problems/order-not-found"));
        problem.setProperty("orderId", ex.orderId());
        return problem;
    }
}
```

```properties
spring.mvc.problemdetails.enabled=true
```

**En SOAP los errores no usan RFC 9457.** Viajan en un **SOAP Fault** (`faultcode`, `faultstring` y `detail`) con HTTP 500, y el `@RestControllerAdvice` no los atiende. Se arman en el adaptador SOAP con un `SoapFaultMappingExceptionResolver`, así las excepciones del dominio no dependen de Spring Web Services. Ver [Errores: SOAP Fault](rest-y-soap.md#46-errores-soap-fault).

---

## 10. Patrones de integración (EIP / Apache Camel)

*Enterprise Integration Patterns* (Hohpe y Woolf, 2003) cataloga 65 patrones de mensajería. **Apache Camel es, literalmente, una implementación de este catálogo**, y su DSL usa los nombres de los patrones.

Los que más vas a usar:

| Patrón | Qué hace | Camel DSL |
|---|---|---|
| **Message Channel** | Canal por el que viajan mensajes | `from("jms:queue:orders")` |
| **Message Router** | Decide el destino según el contenido | `.choice().when(...).to(...)` |
| **Content-Based Router** | Enruta según el cuerpo del mensaje | `.choice()` |
| **Message Translator** | Transforma el formato | `.transform()`, `.marshal()` |
| **Message Filter** | Descarta mensajes que no cumplen un criterio | `.filter()` |
| **Splitter** | Divide un mensaje en varios | `.split()` |
| **Aggregator** | Combina varios mensajes en uno | `.aggregate()` |
| **Wire Tap** | Copia el mensaje a un canal secundario | `.wireTap()` |
| **Dead Letter Channel** | Destino para mensajes que no se pudieron procesar | `errorHandler(deadLetterChannel(...))` |
| **Idempotent Consumer** | Procesa cada mensaje una sola vez | `.idempotentConsumer()` |
| **Recipient List** | Envía a una lista dinámica de destinos | `.recipientList()` |
| **Publish-Subscribe Channel** | Todos los suscriptores reciben copia | topics |
| **Request-Reply** | Mensajería síncrona | `ExchangePattern.InOut` |
| **Normalizer** | Convierte formatos distintos a uno canónico | combinación de router + translators |

```java
@Component
public class OrderIntegrationRoute extends RouteBuilder {

    @Override
    public void configure() {
        errorHandler(deadLetterChannel("jms:queue:orders.dlq")
                .maximumRedeliveries(3)
                .redeliveryDelay(2000)
                .useExponentialBackOff());

        from("jms:queue:orders.inbound")
            .routeId("orders-inbound")
            .idempotentConsumer(header("messageId"),
                                MemoryIdempotentRepository.memoryIdempotentRepository(1000))
            .unmarshal().json(JsonLibrary.Jackson, InboundOrder.class)
            .choice()
                .when(simple("${body.channel} == 'B2B'"))
                    .to("direct:b2b-normalizer")
                .otherwise()
                    .to("direct:retail-normalizer")
            .end()
            .wireTap("jms:topic:orders.audit")
            .to("bean:orderService?method=process");
    }
}
```

---

## 11. Patrones en Angular

### 11.1 Los que el framework te impone

| Patrón GoF | Dónde aparece en Angular |
|---|---|
| **Dependency Injection** | El sistema de DI con `inject()` y jerarquía de inyectores |
| **Singleton** | `@Service` / `providedIn: 'root'` — una instancia por inyector raíz |
| **Observer** | RxJS (`Observable`, `Subject`, `BehaviorSubject`) y signals |
| **Decorator** | `@Component`, `@Directive`, `@Pipe`, `@Injectable` |
| **Factory** | `useFactory` en providers |
| **Chain of Responsibility** | `HttpInterceptor` |
| **Strategy** | `Validator`, `ErrorHandler`, `TitleStrategy`, `RouteReuseStrategy` |
| **Template Method** | Los hooks del ciclo de vida (`ngOnInit`, `ngOnDestroy`…) |
| **Composite** | El árbol de componentes |
| **Adapter** | `DateAdapter` de Angular Material |

### 11.2 Container / Presentational (Smart / Dumb)

El patrón arquitectónico más importante en Angular. Sigue vigente, pero ha evolucionado: **el valor del split no es el orden cosmético, es la testabilidad y la reutilización.**

| | Container (smart) | Presentational (dumb) |
|---|---|---|
| Conoce | Servicios, store, rutas | Solo sus inputs |
| Estado | Orquesta | No tiene (o solo de UI) |
| Comunicación | Inyecta dependencias | `input()` / `output()` |
| Test | Con mocks del facade | Puro, sin mocks |
| Ubicación | `features/<x>/feature-*/` | `features/<x>/ui/` o `shared/ui/` |

**El modo de fallo a evitar:** el punto medio — componentes *casi* tontos que guardan la justa cantidad de estado o lógica para ser imposibles de probar aisladamente.

```ts
// Container
@Component({
  selector: 'app-order-list-page',
  imports: [OrderTable, Spinner],
  template: `
    @if (facade.loading()) {
      <app-spinner />
    } @else {
      <app-order-table
        [orders]="facade.orders()"
        (cancel)="facade.cancel($event)" />
    }
  `,
})
export class OrderListPage {
  protected readonly facade = inject(OrderFacade);
}
```

```ts
// Presentational: sin inject, sin servicios, 100 % testeable
@Component({
  selector: 'app-order-table',
  template: `
    <table>
      @for (order of orders(); track order.id) {
        <tr>
          <td>{{ order.reference }}</td>
          <td>{{ order.total | currency: 'COP' }}</td>
          <td><button (click)="cancel.emit(order.id)">Cancelar</button></td>
        </tr>
      }
    </table>
  `,
})
export class OrderTable {
  readonly orders = input.required<OrderView[]>();
  readonly cancel = output<string>();
}
```

### 11.3 Facade

**Qué resuelve:** que los componentes no dependan directamente del store, de selectores y de `dispatch`.

```
Sin facade:  Component → Store → Effects → API
Con facade:  Component → Facade → (Store / API / Signals)
```

**Las dos ventajas concretas:**
1. **Los componentes sobreviven a la migración.** Si cambias de NgRx clásico a NgRx Signal Store, o de store a servicio con signals, solo cambias el facade.
2. **Los tests se simplifican radicalmente.** Mockear un facade son unos pocos métodos stub; mockear un store de NgRx requiere bastante más montaje.

```ts
// Signal Store (NgRx) + Facade — el patrón dominante hoy
export const OrderStore = signalStore(
  { providedIn: 'root' },
  withState<OrderState>({ orders: [], loading: false, error: null }),
  withComputed(({ orders }) => ({
    pendingCount: computed(() => orders().filter(o => o.status === 'PENDING').length),
  })),
  withMethods((store, api = inject(OrderApi)) => ({
    async load() {
      patchState(store, { loading: true });
      try {
        patchState(store, { orders: await api.findAll(), loading: false });
      } catch (e) {
        patchState(store, { error: String(e), loading: false });
      }
    },
  })),
);

@Injectable({ providedIn: 'root' })
export class OrderFacade {
  readonly #store = inject(OrderStore);

  readonly orders = this.#store.orders;
  readonly loading = this.#store.loading;
  readonly pendingCount = this.#store.pendingCount;

  load() { return this.#store.load(); }
}
```

**La crítica honesta al facade:** puede invitar a antipatrones, por ejemplo un método que a la vez despacha una acción y consulta un selector, mezclando comando y consulta. Mantén la separación: un método o cambia estado o lo devuelve, no ambas cosas.

**Cuándo NO usar facade:** en una app pequeña, un servicio con signals *es* ya el facade. No añadas una capa que solo reenvía.

### 11.4 El impacto de las señales sobre los patrones

Las signals han cambiado el equilibrio. Muchos patrones que antes exigían pipelines de RxJS de complejidad considerable —estado derivado, actualizaciones reactivas de UI, flujos async coordinados— ahora se expresan de forma más declarativa con `computed()`.

Esto **no deprecia RxJS**: le da una herramienta más simple a los casos donde RxJS se usaba defensivamente, no porque el problema lo requiriera de verdad.

| Necesidad | Herramienta |
|---|---|
| Estado local de componente | `signal()` |
| Estado derivado | `computed()` |
| Estado derivado de varias fuentes reactivas que deben sincronizarse | `linkedSignal()` |
| Efectos secundarios ante cambios | `effect()` — con moderación |
| Flujos de eventos, debounce, cancelación, reintentos | **RxJS** |
| Petición HTTP que depende de una signal | `rxResource()` / `httpResource()` |

### 11.5 Resolver y Guard como patrones

- **Guard** → Chain of Responsibility + Strategy. En Angular moderno son funciones, no clases: `ng g g core/guards/auth --functional`.
- **Resolver** → precarga datos antes de activar la ruta. Úsalo con criterio: retrasa la navegación. A menudo es mejor navegar y mostrar un estado de carga.

---

## 12. Patrones que Spring ya implementa por ti

Esta tabla existe para una sola cosa: **evitar que reimplementes algo que el framework ya te da.**

| Patrón | Implementación de Spring | No hagas esto |
|---|---|---|
| **Singleton** | Scope por defecto de los beans | Un `getInstance()` estático |
| **Factory** | `BeanFactory`, `ApplicationContext`, `@Bean` | Una fábrica para crear tus servicios |
| **Proxy** | AOP (JDK dynamic / CGLib) | Decoradores manuales para logging/transacciones |
| **Template Method** | `JdbcTemplate`, `TransactionTemplate`, `JmsTemplate`, `RedisTemplate` | Abrir/cerrar conexiones a mano |
| **Front Controller** | `DispatcherServlet` | Un servlet despachador propio |
| **Chain of Responsibility** | `FilterChain`, `HandlerInterceptor`, interceptores de cliente HTTP | Una cadena manual de validadores de petición |
| **Observer** | `ApplicationEventPublisher` + `@EventListener` | Un bus de eventos propio |
| **Dependency Injection** | El contenedor IoC | `ServiceLocator`, `new` en servicios |
| **Unit of Work** | `EntityManager` / `@Transactional` | Gestión manual de transacciones |
| **Identity Map** | Caché de primer nivel de Hibernate | Un `Map<Id, Entity>` propio |
| **Data Mapper** | JPA / Hibernate | DAO con SQL a mano, salvo que lo necesites |
| **Repository** (gateway) | Spring Data `JpaRepository` | DAO con `EntityManager` envuelto |
| **Plugin** | Auto-configuration + `spring.factories` / `AutoConfiguration.imports` | Un cargador de plugins propio |
| **Retry / Bulkhead** | `@Retryable`, `@ConcurrencyLimit` (Framework 7) | Bucles de reintento a mano |
| **Gateway** | `@ImportHttpServices` (Boot 4), `@HttpExchange` | Cliente HTTP escrito a mano |

```java
// Spring Boot 4: cliente HTTP declarativo. Esto reemplaza decenas de líneas.
public interface InventoryClient {

    @GetExchange("/stock/{productId}")
    StockLevel stockOf(@PathVariable String productId);

    @PostExchange("/reservations")
    Reservation reserve(@RequestBody ReservationRequest request);
}

@Configuration(proxyBeanMethods = false)
@ImportHttpServices(InventoryClient.class)
class HttpClientConfig {}
```

---

## 13. Antipatrones

### 13.1 Anemic Domain Model

**Qué es:** objetos de dominio con poca o ninguna lógica de negocio — solo getters y setters. La lógica vive en clases de servicio externas que transforman su estado.

**Fowler lo califica de antipatrón** y lo describe así: *el horror fundamental es que es tan contrario a la idea básica del diseño orientado a objetos —combinar datos y proceso— que resulta ser un diseño de estilo procedural disfrazado*. A esas clases externas las llama **transaction scripts**.

Fowler y Evans coinciden en que su popularidad va en aumento, y que eso no es bueno.

**Por qué es tan común en Java:** las primeras versiones de los Entity Beans de EJB lo fomentaron, y la combinación JPA + Lombok + Spring Data lo hace el camino de menor resistencia.

```java
// ❌ Anémico: el objeto no protege nada, cualquiera puede ponerlo en estado inválido
@Entity @Getter @Setter
public class Order {
    @Id private Long id;
    private String status;
    private BigDecimal total;
    private LocalDateTime confirmedAt;
}

@Service
class OrderService {
    public void confirm(Long id) {
        Order order = repo.findById(id).orElseThrow();
        if (!"DRAFT".equals(order.getStatus())) {      // regla fuera del objeto
            throw new IllegalStateException();
        }
        order.setStatus("CONFIRMED");                  // ← y otro servicio puede saltársela
        order.setConfirmedAt(LocalDateTime.now());
        repo.save(order);
    }
}
```

```java
// ✅ Rico: el objeto garantiza su propia corrección
public class Order {

    private final OrderId id;
    private final List<OrderLine> lines;
    private OrderStatus status;
    private Instant confirmedAt;

    public void confirm() {
        if (status != OrderStatus.DRAFT) {
            throw new InvalidTransitionException(status, OrderStatus.CONFIRMED);
        }
        if (lines.isEmpty()) {
            throw new EmptyOrderException(id);
        }
        this.status = OrderStatus.CONFIRMED;
        this.confirmedAt = Instant.now();
    }

    public Money total() {
        return lines.stream().map(OrderLine::subtotal).reduce(Money.ZERO, Money::add);
    }
}
```

**Las desventajas concretas del modelo anémico:**
- La lógica no puede implementarse de forma realmente orientada a objetos.
- Viola encapsulación y ocultamiento de información.
- Los objetos **no pueden garantizar su corrección en ningún momento**, porque su validación y mutación están en otro sitio, probablemente en varios sitios.
- Pagas el coste completo de la capa de mapeo objeto-relacional sin obtener su beneficio.

**La defensa (hay una, y es legítima):** existe literatura que argumenta que el modelo anémico es un diseño SOLID válido — stateless, fácil de escalar horizontalmente, evita una capa compleja de mapeo OO-BD, encaja bien con arquitecturas de mensajería y APIs REST donde el comportamiento no viaja. Martin responde que esa defensa malinterpreta el SRP: *"de todos los principios SOLID, el SRP es quizá el menos comprendido... la versión final del SRP es: un módulo debe ser responsable ante uno y solo un actor"*.

**La postura pragmática:** si tu aplicación es mayoritariamente CRUD, el modelo anémico está bien — es Transaction Script, un patrón legítimo del catálogo. Llámalo por su nombre y no pretendas que es DDD. Si tienes reglas de negocio reales, enriquecer el modelo se paga solo.

### 13.2 Los demás antipatrones que verás

| Antipatrón | Síntoma | Remedio |
|---|---|---|
| **God Class / God Service** | Un `OrderService` de 800 líneas con 10 dependencias inyectadas | Una clase por caso de uso |
| **Sinkhole / capas pasa-manos** | Métodos que solo delegan hacia abajo sin aportar nada | Si >20 % de las peticiones son pass-through, replantea el estilo |
| **Service Locator** | `ServiceLocator.get(OrderService.class)` | Inyección de dependencias |
| **Entidad JPA como DTO** | `@RestController` que devuelve `@Entity` | DTO (`record`) + mapper |
| **Repositorio por tabla** | `OrderLineRepository` separado del agregado `Order` | Un repositorio por agregado raíz |
| **Transacción que cruza agregados** | Un `@Transactional` que modifica 4 agregados | Un agregado por transacción; eventos para lo demás |
| **Package-by-layer en proyecto grande** | Añadir una feature toca 6 paquetes | Package-by-feature |
| **Lasagna architecture** | 7 capas, cada una con su DTO y su mapper | Reducir capas; mapear solo donde aporta |
| **N+1 queries** | Una consulta por elemento de una lista | `JOIN FETCH`, `@EntityGraph`, proyecciones |
| **Exceptions como control de flujo** | `try/catch` para lógica normal | Tipos de resultado, `Optional`, validación previa |
| **Primitive Obsession** | `String customerId`, `BigDecimal amount` por todas partes | Value objects (`CustomerId`, `Money`) |
| **Mocks de todo** | Tests que mockean la clase que dicen probar | Probar comportamiento; usar dobles solo en las fronteras |
| **Golden Hammer** | "Siempre microservicios", "siempre hexagonal" | La primera ley: todo es un trade-off |
| **Premature abstraction** | Interfaz con una sola implementación, "por si acaso" | YAGNI + regla de tres |

### 13.3 El antipatrón de la interfaz con una sola implementación

Merece párrafo propio porque es endémico en Java:

```java
// ❌ ¿Qué aporta esto?
public interface OrderService { OrderResponse create(CreateOrderRequest r); }

@Service
public class OrderServiceImpl implements OrderService { /* la única implementación */ }
```

Argumentos que se suelen dar y por qué no se sostienen hoy:
- *"Para poder mockear"* → Mockito mockea clases concretas desde hace años.
- *"Para el proxy de Spring"* → CGLib proxea clases sin interfaz.
- *"Por si cambia la implementación"* → YAGNI. El IDE extrae la interfaz en dos teclas cuando llegue el segundo caso.

**Cuándo la interfaz SÍ está justificada:**
1. Es un **puerto** en arquitectura hexagonal — el punto es invertir la dependencia, no la polimorfia.
2. Hay **dos o más implementaciones reales** (o habrá, y lo sabes).
3. Es un **contrato publicado** que consumen otros módulos o equipos.
4. Necesitas **Separated Interface**: la interfaz vive en un módulo y la implementación en otro.

---

## 14. Tabla maestra: cuándo usar cada patrón

| Problema concreto | Patrón | Nota |
|---|---|---|
| Un `switch` sobre tipo que crece en cada sprint | **Strategy** | Inyecta `List<Policy>` y Spring hace el resto |
| Constructor con 6+ parámetros | **Builder** o `record` | `record` si todo es obligatorio |
| Integrar una API externa | **Adapter** + **Gateway** | En Boot 4: `@HttpExchange` + `@ImportHttpServices` |
| Añadir caché/log/métricas sin tocar el código | **Decorator** o AOP | AOP si el orden no importa |
| Varias cosas deben reaccionar a un hecho de negocio | **Observer** / **Domain Event** | `@TransactionalEventListener(AFTER_COMMIT)` |
| El evento no se puede perder | **Transactional Outbox** | Spring Modulith lo da hecho |
| Una entidad con ciclo de vida y transiciones | **State** | `sealed interface` + `switch` exhaustivo |
| Coordinar varios agregados en un flujo | **Session Facade** / caso de uso | Es el puerto driver de hexagonal |
| Evitar exponer entidades JPA en la API | **DTO** | `record` + MapStruct |
| Desacoplar el dominio de la base de datos | **Repository** + **Separated Interface** | Repositorio por agregado, no por tabla |
| Consultas que no encajan en el modelo de escritura | **CQRS** | No lo hagas en un CRUD |
| Auditoría total y reconstrucción histórica | **Event Sourcing** | Coste alto; justifícalo |
| Transacción que cruza servicios | **Saga** + **Outbox** | ≤3 pasos: coreografía; más: orquestación |
| Un servicio externo falla intermitentemente | **Retry** + **Circuit Breaker** + **Timeout** | Nativos en Framework 7 |
| Varios clientes con necesidades distintas | **BFF** | Un gateway por tipo de cliente |
| Migrar un monolito sin big bang | **Strangler Fig** | La única que funciona |
| Árbol de ficheros/carpetas a generar | **Composite** | `sealed interface` + `record` |
| Familias coherentes de artefactos | **Abstract Factory** | Una familia por estilo de arquitectura |
| Esqueleto fijo con pasos variables | **Template Method** | Si puedes, prefiere Strategy |
| El componente Angular no debe conocer el store | **Facade** | Simplifica tests y migraciones |
| Separar lógica de presentación en Angular | **Container/Presentational** | Evita el punto medio |
| Añadir cabeceras a todas las peticiones HTTP | **Chain of Responsibility** | `HttpInterceptor` / `requestInterceptor` |
| Enrutar mensajes según contenido | **Content-Based Router** (EIP) | Camel `.choice()` |
| Procesar un mensaje una sola vez | **Idempotent Consumer** (EIP) | Camel `.idempotentConsumer()` |
| Mensajes que fallan repetidamente | **Dead Letter Channel** (EIP) | Camel `deadLetterChannel()` |

---

## 15. Bibliografía

### Catálogos primarios

- Gamma, E., Helm, R., Johnson, R., Vlissides, J. (1994). *Design Patterns: Elements of Reusable Object-Oriented Software*. Addison-Wesley. ISBN 978-0201633610.
- Buschmann, F., Meunier, R., Rohnert, H., Sommerlad, P., Stal, M. (1996). *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*. Wiley. ISBN 978-0471958697.
- Schmidt, D. C., Stal, M., Rohnert, H., Buschmann, F. (2000). *POSA Volume 2: Patterns for Concurrent and Networked Objects*. Wiley.
- Buschmann, F., Henney, K., Schmidt, D. C. (2007). *POSA Volume 4: A Pattern Language for Distributed Computing*. Wiley. ISBN 978-0470059029.
- Fowler, M. (2002). *Patterns of Enterprise Application Architecture*. Addison-Wesley. Catálogo en línea: https://martinfowler.com/eaaCatalog/
- Alur, D., Crupi, J., Malks, D. (2001). *Core J2EE Patterns: Best Practices and Design Strategies*. Prentice Hall / Sun Microsystems Press. ISBN 9780130648846. Catálogo: https://www.oracle.com/java/technologies/design-patterns-catalog.html
- Hohpe, G., Woolf, B. (2003). *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*. Addison-Wesley. https://www.enterpriseintegrationpatterns.com/
- Richardson, C. (2018). *Microservices Patterns*. Manning. Catálogo: https://microservices.io/patterns/
- Zimmermann, O., Stocker, M., Lübke, D., Zdun, U., Pautasso, C. *Patterns for API Design / Microservice API Patterns*. https://www.microservice-api-patterns.org/
- Bloch, J. (2018). *Effective Java*, 3ª ed. Addison-Wesley.
- Alexander, C. (1977). *A Pattern Language: Towns, Buildings, Construction*. Oxford University Press.
- Freeman, E., Robson, E., Bates, B., Sierra, K. *Head First Design Patterns*, 2ª ed. O'Reilly.
- Kleppmann, M. *Designing Data-Intensive Applications*. O'Reilly.
- Khononov, V. *Learning Domain-Driven Design*. O'Reilly.

### Referencias en línea

- Refactoring.Guru — catálogo GoF con ejemplos en Java: https://refactoring.guru/design-patterns
- Fowler, M. *AnemicDomainModel*: https://martinfowler.com/bliki/AnemicDomainModel.html
- Fowler, M. *Transaction Script*: https://martinfowler.com/eaaCatalog/transactionScript.html
- Fowler, M. *Richardson Maturity Model*: https://martinfowler.com/articles/richardsonMaturityModel.html
- Fowler, M. *Strangler Fig Application*: https://martinfowler.com/bliki/StranglerFigApplication.html
- Baeldung — *Design Patterns in the Spring Framework*: https://www.baeldung.com/spring-framework-design-patterns
- Angular In Depth — *Facade Pattern in Angular*: https://angularindepth.com/article/facade-pattern-in-angular/
- RFC 9457 — *Problem Details for HTTP APIs*: https://www.rfc-editor.org/rfc/rfc9457

### Documentación oficial

- Spring Framework Reference — AOP, Core, Web MVC: https://docs.spring.io/spring-framework/reference/
- Spring Boot Reference: https://docs.spring.io/spring-boot/
- Spring Modulith Reference: https://docs.spring.io/spring-modulith/reference/
- Apache Camel — EIP component reference: https://camel.apache.org/components/
- Angular — Style Guide y Essentials: https://angular.dev/style-guide
- NgRx Signal Store: https://ngrx.io/guide/signals
- jMolecules: https://github.com/xmolecules/jmolecules

### Literatura académica (evidencia sobre patrones)

- Prechelt, L., Unger, B., Tichy, W. F., Brössler, P., Votta, L. G. (2001). *A controlled experiment in maintenance comparing design patterns to simpler solutions*. IEEE Transactions on Software Engineering 27(12), 1134–1144.
- Prechelt, L., Philippsen, M., Tichy, W. F. (2002). *Two controlled experiments assessing the usefulness of design pattern documentation in program maintenance*. IEEE TSE 28(6), 595–606.
- Ali, M., Elish, M. O. (2013). *A comparative literature survey of design patterns impact on software quality*.
- *Do Rules and Patterns Affect Design Maintainability?* Journal of Computer Science and Technology, Springer. https://link.springer.com/article/10.1007/s11390-009-9222-7
- *On the impact of service-oriented patterns on software evolvability: a controlled experiment and metric-based analysis*. PeerJ Computer Science 213. https://peerj.com/articles/cs-213/
- *How Do Microservice API Patterns Impact Understandability? A Controlled Experiment*. arXiv:2402.13696.
- *Empirical study of the relationship between design patterns and code smells*. PMC7162509. https://pmc.ncbi.nlm.nih.gov/articles/PMC7162509/
- Ng, T. H., Cheung, S. C., Chan, W. K., Yu, Y. T. (2006). *Work experience versus refactoring to design patterns: A controlled experiment*. SIGSOFT FSE.

### En español

- Jiménez-Torres, V. H., Tello-Borja, W., Ríos-Patiño, J. I. (2014). *Lenguajes de Patrones de Arquitectura de Software: Una Aproximación Al Estado del Arte*. Scientia et Technica, Vol. 19, No. 4, Universidad Tecnológica de Pereira.
- *Especificación de la arquitectura de software*. Revista TIA, Universidad Distrital Francisco José de Caldas, Vol. 11 No. 2, 2023, Bogotá. (Incluye la clasificación POSA en cuatro categorías.)
- Calle Gallego, J. M. (2016). *Identificación de patrones de diseño para software científico a partir de esquemas preconceptuales*. Universidad Nacional de Colombia, Facultad de Minas, Medellín.
- REICIS — *Revista Española de Innovación, Calidad e Ingeniería del Software*. ISSN 1885-4486.


