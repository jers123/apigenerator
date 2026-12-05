# Combinaciones de arquitecturas y patrones

<!-- resumen: Qué patrón encaja con qué arquitectura, las combinaciones canónicas y las tóxicas, y cómo se aplica todo a un generador de APIs. -->
<!-- categoría: Arquitectura y patrones -->

> Documento 3 de 3. Compañeros: [01-arquitecturas-de-software.md](01-arquitecturas-de-software.md) y [02-patrones-de-diseno.md](02-patrones-de-diseno.md).
> Código en inglés por convención; el resto en español.

---

## Índice

1. [Cómo encajan arquitectura y patrones](#1-cómo-encajan-arquitectura-y-patrones)
2. [Mapa de compatibilidad: qué patrón con qué arquitectura](#2-mapa-de-compatibilidad-qué-patrón-con-qué-arquitectura)
3. [Las ocho combinaciones canónicas](#3-las-ocho-combinaciones-canónicas)
4. [Combinaciones tóxicas](#4-combinaciones-tóxicas)
5. [Combinar backend y frontend: la simetría Spring ↔ Angular](#5-combinar-backend-y-frontend-la-simetría-spring--angular)
6. [Estrategias de evolución: cómo pasar de una combinación a otra](#6-estrategias-de-evolución-cómo-pasar-de-una-combinación-a-otra)
7. [Aplicación a un generador de API REST](#7-aplicación-a-un-generador-de-api-rest)
8. [Checklist de decisiones](#8-checklist-de-decisiones)
9. [Bibliografía](#9-bibliografía)

---

## 1. Cómo encajan arquitectura y patrones

La relación se resume en una frase:

> **La arquitectura decide dónde están las fronteras. El patrón decide cómo se cruza una frontera.**

Un ejemplo concreto. En arquitectura hexagonal hay una frontera entre el hexágono y el mundo exterior. Esa frontera, por sí sola, no te dice nada sobre *cómo* la atraviesas. Los patrones sí:

| Frontera | Patrón que la cruza |
|---|---|
| Del exterior hacia el caso de uso | **Command** (un `record` que encapsula la petición) |
| Del caso de uso hacia la persistencia | **Repository** + **Separated Interface** |
| De la persistencia hacia la tecnología | **Adapter** + **Data Mapper** |
| Del dominio hacia otros módulos | **Observer** / **Domain Event** |
| Del dominio hacia la API pública | **DTO** + **Mapper** |

### Las tres relaciones posibles

Entre una arquitectura y un patrón hay exactamente tres tipos de relación:

| Relación | Significado | Ejemplo |
|---|---|---|
| **Nativo** | La arquitectura lo exige. Sin él, no es esa arquitectura | Hexagonal + Separated Interface (puertos) |
| **Compatible** | Encaja bien, pero es opcional | Hexagonal + CQRS |
| **Contraindicado** | Lo rompe o lo vacía de sentido | Hexagonal + entidad JPA como modelo de dominio |

**Esta tabla de tres valores es la herramienta de este documento.** Antes de introducir un patrón, pregúntate en qué casilla cae respecto a tu arquitectura.

### El error de composición más común

No es elegir mal el patrón. Es **elegir bien el patrón e implementarlo de forma que contradiga la arquitectura**. El caso arquetípico:

```java
// Arquitectura declarada: hexagonal.
// Patrón: Repository. Correcto en abstracto.
// Implementación: contradice la arquitectura entera.

package com.acme.app.application.port.out;

import jakarta.persistence.Entity;                  // ⚠️ el puerto conoce JPA

public interface OrderRepositoryPort {
    Optional<OrderJpaEntity> findById(Long id);     // ⚠️ devuelve un tipo de infraestructura
    Page<OrderJpaEntity> findAll(Pageable pageable);// ⚠️ y tipos de Spring Data
}
```

El puerto está en el paquete correcto, se llama como debe, y aun así la dependencia apunta hacia afuera. El resultado es arquitectura en capas con más carpetas. Esto es lo que ArchUnit atrapa y una revisión de código, no.

---

## 2. Mapa de compatibilidad: qué patrón con qué arquitectura

Leyenda: ● nativo · ○ compatible · ✕ contraindicado · – irrelevante

| Patrón | Capas | Package-by-feature | Hexagonal / Clean | Vertical Slice | Modular monolith | Microservicios |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Transaction Script** | ● | ● | ○ | ● | ○ | ○ |
| **Domain Model (rico)** | ○ | ○ | ● | ○ | ● | ● |
| **Service Layer** | ● | ● | ● | ✕ | ● | ● |
| **Repository (DDD)** | ○ | ○ | ● | ○ | ● | ● |
| **Spring Data directo** | ● | ● | ✕ | ● | ○ | ○ |
| **Data Mapper (JPA)** | ● | ● | ● | ● | ● | ● |
| **DTO** | ● | ● | ● | ● | ● | ● |
| **Separated Interface** | ○ | ○ | ● | ✕ | ● | ● |
| **Command / Use Case** | ○ | ○ | ● | ● | ● | ● |
| **Strategy** | ○ | ○ | ○ | ○ | ○ | ○ |
| **Adapter** | ○ | ○ | ● | ○ | ● | ● |
| **Facade** | ○ | ○ | ● | ✕ | ● | ○ |
| **Domain Event** | ✕ | ○ | ● | ○ | ● | ● |
| **Transactional Outbox** | – | ○ | ○ | ○ | ● | ● |
| **CQRS** | ✕ | ○ | ○ | ● | ○ | ● |
| **Event Sourcing** | ✕ | ✕ | ○ | ○ | ○ | ○ |
| **Saga** | – | – | – | – | ○ | ● |
| **API Gateway / BFF** | – | – | – | – | – | ● |
| **Circuit Breaker / Retry** | ○ | ○ | ○ | ○ | ○ | ● |
| **Mediator (command bus)** | ✕ | ○ | ○ | ● | ○ | ○ |
| **Microkernel / Plugin** | ✕ | ○ | ○ | ○ | ● | ○ |

### Justificación de las casillas que suelen sorprender

**Capas + Domain Event = ✕.** No porque sea imposible técnicamente, sino porque en capas no hay fronteras internas que los eventos deban cruzar. Si publicas un evento para que otro servicio de la misma capa reaccione, has creado acoplamiento invisible sin ganar desacoplamiento real: ahora la llamada no se ve en el código y sigue siendo síncrona en la misma transacción.

**Hexagonal + Spring Data directo = ✕.** Un `JpaRepository` inyectado en un caso de uso hace que la aplicación dependa de una interfaz de infraestructura, invierte la dirección de dependencias que define el estilo, y hace imposible probar el caso de uso sin Spring.

**Vertical Slice + Service Layer = ✕.** La *Service Layer* es una frontera horizontal compartida; el punto de Vertical Slice es que no haya fronteras horizontales compartidas. Un `OrderService` que atienden cinco slices es exactamente el acoplamiento que el estilo intenta eliminar.

**Vertical Slice + Facade = ✕.** Misma razón. Una fachada compartida entre slices reintroduce el acoplamiento horizontal.

**Capas + CQRS = ✕.** CQRS parte el sistema en dos modelos. Una arquitectura en capas ya tiene un modelo único atravesado por todas las capas. Combinarlos produce dos juegos completos de capas, duplicando la ceremonia sin la ganancia.

**Capas + Mediator = ✕.** Un command bus sustituye a la capa de servicio; tener ambos significa tres saltos (controller → mediator → handler → service) para llegar a la lógica.

---

## 3. Las ocho combinaciones canónicas

Cada una tiene nombre, patrones nativos, estructura concreta y un criterio claro de cuándo elegirla.

---

### Combinación 1 — CRUD empresarial

> **Capas + Transaction Script + Spring Data + DTO**

**Cuándo:** mantenimientos, catálogos, backoffices, reportes. Lo que el 70 % de los proyectos corporativos son realmente.

**Patrones nativos:** Transaction Script, Data Mapper (JPA), DTO, Front Controller, Layer Supertype.

```
com/acme/catalog/
├── CatalogApplication.java
├── config/
├── controller/      ProductController
├── dto/             ProductRequest, ProductResponse
├── service/         ProductService, impl/ProductServiceImpl
├── repository/      ProductRepository extends JpaRepository
├── entity/          ProductEntity
├── mapper/          ProductMapper  (MapStruct)
└── exception/       GlobalExceptionHandler
```

```java
@Service
@RequiredArgsConstructor
@Transactional
public class ProductServiceImpl implements ProductService {

    private final ProductRepository repository;
    private final ProductMapper mapper;

    @Override
    public ProductResponse create(ProductRequest request) {
        ProductEntity saved = repository.save(mapper.toEntity(request));
        return mapper.toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ProductResponse> search(ProductFilter filter, Pageable pageable) {
        return repository.findAll(ProductSpecs.from(filter), pageable)
                         .map(mapper::toResponse);
    }
}
```

**Sé honesto sobre lo que es:** esto es Transaction Script con un modelo anémico. **Y está bien.** Fowler mismo reconoce que Transaction Script es apropiado para muchas aplicaciones de negocio simples y evita una capa compleja de mapeo OO-BD. El error no es usarlo; el error es llamarlo DDD.

**Las tres disciplinas que lo salvan de degradarse:**
1. **Interfaces propias para lo externo.** Si el servicio llama a una API de terceros, que sea a través de una interfaz que tú defines.
2. **Un servicio por área de negocio**, no un `GeneralService`.
3. **Nunca exponer la entidad JPA** en el controlador.

**Señal de que te quedaste corto:** llevas tres sprints añadiendo `if` a `ProductServiceImpl` y ya nadie recuerda por qué existe cada uno.

---

### Combinación 2 — CRUD cohesionado

> **Package-by-feature + Transaction Script + visibilidad de paquete**

**Cuándo:** lo mismo que la anterior, pero el proyecto va a crecer y quieres evitar que crezca mal. **Esta es la estructura que recomienda la documentación oficial de Spring Boot.**

**Cambio clave respecto a la combinación 1:** la frontera deja de ser técnica y pasa a ser de negocio, lo que habilita un mecanismo que capas no puede usar: **`package-private`**.

```
com/acme/shop/
├── ShopApplication.java
├── product/
│   ├── Product.java                 package-private
│   ├── ProductRepository.java       package-private
│   ├── ProductService.java          package-private
│   ├── ProductController.java       public (el endpoint)
│   └── ProductApi.java              public (lo que otros módulos pueden usar)
└── order/
    ├── Order.java
    ├── OrderRepository.java
    ├── OrderService.java
    └── OrderController.java
```

```java
// Solo esto es visible desde fuera del paquete product
public interface ProductApi {
    Optional<ProductSummary> findById(UUID id);
    record ProductSummary(UUID id, String name, BigDecimal price) {}
}

// El resto es invisible. El compilador lo garantiza.
@Service
@RequiredArgsConstructor
class ProductService implements ProductApi {
    private final ProductRepository repository;
    // ...
}
```

**Por qué esto importa más de lo que parece:** en package-by-layer *todo* tiene que ser `public`, porque las clases que colaboran están en paquetes distintos. La encapsulación a nivel de paquete, que es una herramienta de primera clase en Java, queda inutilizada. Package-by-feature la recupera gratis.

---

### Combinación 3 — Dominio protegido

> **Hexagonal + DDD táctico + Repository + Command/Use Case**

**Cuándo:** reglas de negocio reales, varios actores externos, vida larga. Es la combinación que describe Hombergs en *Get Your Hands Dirty on Clean Architecture*.

**Patrones nativos:** Separated Interface (puertos), Adapter, Repository (DDD), Command, Value Object, Aggregate, Domain Event, Composition Root.

```
com/acme/claims/
├── ClaimsApplication.java
└── claim/
    ├── domain/
    │   ├── Claim.java              ← agregado raíz, POJO puro
    │   ├── ClaimId.java            ← value object
    │   ├── ClaimState.java         ← sealed interface
    │   ├── Money.java
    │   └── ClaimSubmitted.java     ← domain event (record)
    ├── application/
    │   ├── port/
    │   │   ├── in/   SubmitClaimUseCase, SubmitClaimCommand
    │   │   └── out/  ClaimRepositoryPort, PolicyPort, NotificationPort
    │   └── service/  SubmitClaimService
    └── adapter/
        ├── in/web/           SubmitClaimController, dto/, ClaimWebMapper
        └── out/
            ├── persistence/  ClaimPersistenceAdapter, ClaimJpaEntity, ClaimPersistenceMapper
            ├── policy/       PolicyHttpAdapter
            └── notification/ EmailNotificationAdapter
```

**Las cinco reglas que hacen que esta combinación funcione:**

1. **El dominio no importa nada de Spring, JPA ni Jackson.** Verificado con ArchUnit, no con buena voluntad.
2. **Los puertos de salida los define la aplicación, en su vocabulario.** `save(Claim)`, no `save(ClaimJpaEntity)`.
3. **Una clase por caso de uso.** `SubmitClaimService`, no `ClaimService` con quince métodos.
4. **Tres modelos, dos mapeos, y lo aceptas.** Dominio ↔ JPA ↔ DTO. Es el precio del estilo, no un defecto de tu implementación.
5. **Una transacción toca un agregado.** Lo demás, por eventos.

```java
@Service
@RequiredArgsConstructor
class SubmitClaimService implements SubmitClaimUseCase {

    private final ClaimRepositoryPort claims;
    private final PolicyPort policies;
    private final ApplicationEventPublisher events;

    @Override
    @Transactional
    public ClaimId submit(SubmitClaimCommand command) {
        PolicySnapshot policy = policies.findActive(command.policyNumber())
                .orElseThrow(() -> new PolicyNotActiveException(command.policyNumber()));

        Claim claim = Claim.submit(policy.id(), command.incidentDate(), command.amount());
        // la invariante vive dentro del agregado, no aquí
        claim.validateAgainst(policy.coverageLimit());

        claims.save(claim);
        events.publishEvent(new ClaimSubmitted(claim.id(), claim.amount()));
        return claim.id();
    }
}
```

**El atajo consciente que Hombergs documenta:** cuando dominio y entidad JPA son casi idénticos, puedes saltarte un mapeo y usar la misma clase, asumiendo la deuda técnica. La clave es **que sea una decisión registrada en un ADR**, no una omisión.

---

### Combinación 4 — Casos de uso con bus

> **Clean + CQRS ligero + Mediator (command bus)**

**Cuándo:** muchos casos de uso pequeños, y quieres aplicar comportamiento transversal (validación, autorización, logging, transacción) de forma uniforme a todos.

En .NET este es el patrón dominante (MediatR). En Java no hay un estándar equivalente, pero se construye en poco código.

```java
public interface Command<R> {}

public interface CommandHandler<C extends Command<R>, R> {
    R handle(C command);
    Class<C> commandType();
}

@Component
public class CommandBus {

    private final Map<Class<?>, CommandHandler<?, ?>> handlers;
    private final List<CommandMiddleware> middlewares;

    public CommandBus(List<CommandHandler<?, ?>> handlers, List<CommandMiddleware> middlewares) {
        this.handlers = handlers.stream()
                .collect(toMap(CommandHandler::commandType, identity()));
        this.middlewares = middlewares;   // ordenados con @Order
    }

    @SuppressWarnings("unchecked")
    public <R> R dispatch(Command<R> command) {
        CommandHandler<Command<R>, R> handler =
                (CommandHandler<Command<R>, R>) handlers.get(command.getClass());
        if (handler == null) {
            throw new NoHandlerException(command.getClass());
        }
        // Chain of Responsibility sobre el handler
        Supplier<R> chain = () -> handler.handle(command);
        for (CommandMiddleware m : middlewares.reversed()) {
            Supplier<R> next = chain;
            chain = () -> m.around(command, next);
        }
        return chain.get();
    }
}
```

**Patrones en juego:** Mediator (el bus), Command (los mensajes), Chain of Responsibility (los middlewares), Strategy (los handlers).

**El riesgo:** indirección. Para seguir una petición hay que buscar el handler por tipo, no por una llamada directa. Con buen soporte de IDE es manejable; sin él, es doloroso. Decide con los ojos abiertos.

---

### Combinación 5 — Slices autónomos

> **Vertical Slice + CQRS + REPR**

**Cuándo:** muchas funcionalidades distintas, equipos que se pisan en los mismos ficheros, o un proyecto donde las features tienen muy poca lógica compartida.

```
com/acme/app/features/
├── submitclaim/
│   ├── SubmitClaimEndpoint.java
│   ├── SubmitClaimRequest.java
│   ├── SubmitClaimHandler.java
│   ├── SubmitClaimValidator.java
│   └── SubmitClaimResponse.java
├── listclaims/
│   ├── ListClaimsEndpoint.java
│   ├── ListClaimsQuery.java
│   └── ListClaimsHandler.java     ← puede ir directo a SQL, sin agregado
└── approveclaim/
    └── ...
```

**La libertad que concede, en palabras de Bogard:** cada slice decide por sí mismo cómo manejar su petición — uno puede usar CQRS, otro un transaction script, otro ir directo a la base de datos.

Esto significa que, en el mismo proyecto:

```java
// Slice de lectura: proyección directa, sin dominio
@Component
@RequiredArgsConstructor
class ListClaimsHandler {

    private final JdbcClient jdbc;

    List<ClaimListItem> handle(ListClaimsQuery query) {
        return jdbc.sql("""
                SELECT c.id, c.reference, c.amount, c.status, p.holder_name
                FROM claims c JOIN policies p ON p.id = c.policy_id
                WHERE c.status = :status
                ORDER BY c.submitted_at DESC
                LIMIT :limit OFFSET :offset
                """)
            .param("status", query.status())
            .param("limit", query.pageSize())
            .param("offset", query.offset())
            .query(ClaimListItem.class)
            .list();
    }
}

// Slice de escritura: agregado completo, invariantes protegidas
@Component
@RequiredArgsConstructor
class SubmitClaimHandler {

    private final ClaimRepository claims;

    ClaimId handle(SubmitClaimCommand command) {
        Claim claim = Claim.submit(command.policyId(), command.incidentDate(), command.amount());
        claims.save(claim);
        return claim.id();
    }
}
```

**La disciplina que lo sostiene:** un slice **no importa de otro slice**. Si dos slices necesitan lo mismo, ese algo sube a un paquete `shared/` o `common/`, y se convierte en una decisión explícita, no en una dependencia accidental.

---

### Combinación 6 — Monolito modular

> **Spring Modulith + hexagonal por módulo + Domain Events + Outbox**

**Cuándo:** varios subdominios claros, un solo despliegue, y quieres poder extraer microservicios después sin cirugía mayor.

**Es la combinación con mejor relación beneficio/coste para la mayoría de sistemas medianos.**

```
com/acme/insurance/
├── InsuranceApplication.java
├── policy/
│   ├── package-info.java        @ApplicationModule
│   ├── domain/ application/ adapter/     ← hexagonal dentro del módulo
│   └── api/
│       ├── PolicyApi.java
│       └── PolicyActivated.java          ← evento publicado
├── claim/
│   ├── package-info.java        @ApplicationModule(allowedDependencies = "policy::api")
│   ├── domain/ application/ adapter/
│   └── api/
└── notification/
    ├── package-info.java
    └── ClaimSubmittedListener.java
```

```java
// policy/package-info.java
@ApplicationModule(displayName = "Pólizas")
package com.acme.insurance.policy;

import org.springframework.modulith.ApplicationModule;
```

```java
// claim/package-info.java — dependencias permitidas, declaradas
@ApplicationModule(
        displayName = "Reclamaciones",
        allowedDependencies = { "policy::api" })
package com.acme.insurance.claim;

import org.springframework.modulith.ApplicationModule;
```

```java
// El test que convierte la arquitectura en un hecho verificable
class ModularityTests {

    static final ApplicationModules modules = ApplicationModules.of(InsuranceApplication.class);

    @Test
    void verifiesModularStructure() {
        modules.verify();
    }

    @Test
    void createModuleDocumentation() {
        new Documenter(modules)
                .writeModulesAsPlantUml()
                .writeIndividualModulesAsPlantUml()
                .writeModuleCanvases();
    }
}
```

```java
// Comunicación entre módulos: eventos, no llamadas directas
@Component
class ClaimSubmittedListener {

    @ApplicationModuleListener    // = @Async + @Transactional + @TransactionalEventListener
    void on(ClaimSubmitted event) {
        // el Event Publication Registry garantiza entrega al menos una vez
    }
}
```

**Lo que ganas sobre microservicios:** una transacción, un despliegue, un stack trace completo, cero sagas, cero trazas distribuidas, cero service mesh.

**Lo que ganas sobre un monolito normal:** fronteras verificadas en CI, documentación automática, eventos fiables, observabilidad por módulo, y un camino de extracción limpio cuando llegue el momento.

---

### Combinación 7 — Microservicios con datos distribuidos

> **Microservicios + Database per Service + Saga + Outbox + API Gateway + Circuit Breaker**

**Cuándo:** y solo cuando, tienes evidencia de que necesitas despliegue independiente o escalado selectivo. No antes.

**El paquete mínimo es más grande de lo que la gente espera:**

| Necesidad | Patrón obligatorio |
|---|---|
| Transacción entre servicios | **Saga** (+ compensaciones diseñadas) |
| Publicar eventos sin perderlos | **Transactional Outbox** |
| Consulta que cruza servicios | **API Composition** o **CQRS** |
| Punto de entrada | **API Gateway** (+ **BFF** si hay varios tipos de cliente) |
| Fallos de red | **Circuit Breaker** + **Retry** + **Timeout** |
| Encontrar servicios | **Service Registry** + discovery |
| Saber qué pasa | **Distributed Tracing** + **Log Aggregation** + **Health Check API** |
| Configuración | **Externalized Configuration** |
| Lo transversal | **Microservice Chassis** (Spring Boot lo es) |

**Las falacias que vas a pagar si las ignoras** (Richards & Ford): la red no es fiable, la latencia no es cero, el ancho de banda no es infinito, la red no es segura, la topología cambia, hay más de un administrador, el transporte cuesta, la red no es homogénea.

**La pregunta que hay que poder responder antes de empezar:** *¿qué parte concreta del sistema necesita escalar o desplegarse por separado, y con qué evidencia?* Si la respuesta es "todas" o "por si acaso", la decisión es modular monolith.

---

### Combinación 8 — Integración y procesamiento

> **Pipeline + EIP (Apache Camel) + Idempotent Consumer + Dead Letter Channel**

**Cuándo:** ETL, integración entre sistemas heterogéneos, procesamiento de archivos, puentes entre protocolos.

**Esta combinación se olvida constantemente** porque la gente intenta meter la integración dentro de la arquitectura de la aplicación. Si tu trabajo es mover y transformar mensajes, Pipes & Filters es el estilo y EIP es el catálogo — no capas con un `IntegrationService`.

```java
@Component
public class ClaimIntegrationRoute extends RouteBuilder {

    @Override
    public void configure() {
        errorHandler(deadLetterChannel("jms:queue:claims.dlq")
                .maximumRedeliveries(3)
                .redeliveryDelay(2000)
                .useExponentialBackOff()
                .logExhaustedMessageHistory(true));

        from("jms:queue:claims.inbound")
            .routeId("claims-inbound")
            .idempotentConsumer(header("messageId"),
                    JdbcMessageIdRepository.jdbcMessageIdRepository(dataSource, "claims"))
            .unmarshal().json(JsonLibrary.Jackson, InboundClaim.class)
            .choice()
                .when(simple("${body.source} == 'OHI'")).to("direct:ohi-normalizer")
                .otherwise().to("direct:default-normalizer")
            .end()
            .wireTap("jms:topic:claims.audit")
            .to("bean:submitClaimUseCase?method=submit");   // ← frontera con el hexágono
    }
}
```

**Cómo se combina con el resto:** Camel es un **adaptador driver**. Su ruta termina llamando a un puerto de entrada de tu aplicación. El hexágono no sabe que existe Camel; solo expone su caso de uso.

---

## 4. Combinaciones tóxicas

| Combinación | Por qué falla | Qué hacer |
|---|---|---|
| **Hexagonal + entidad JPA como dominio** | Si el `Order` del dominio lleva `@Entity`, el dominio depende de JPA. No es hexagonal, es capas con más carpetas | O separas los modelos, o admites que estás en capas |
| **Hexagonal + `JpaRepository` inyectado en el caso de uso** | Dependencia invertida en la dirección equivocada | El puerto lo define la aplicación; el adaptador usa Spring Data por dentro |
| **Hexagonal + puerto que devuelve `Page<T>`** | `Page` y `Pageable` son tipos de Spring Data. El puerto se contamina | Define tu propio `PageRequest`/`PageResult` en el dominio, o acepta el atajo en un ADR |
| **Microservicios + base de datos compartida** | Pierdes el desacoplamiento, mantienes toda la complejidad distribuida. Lo peor de ambos mundos | Si vas a compartir base, sé un monolito modular |
| **Microservicios sin outbox** | Pierdes eventos silenciosamente. El bug aparece en producción, meses después, sin traza | Outbox desde el día uno |
| **Microservicios sin trazas distribuidas** | Un fallo tarda horas en diagnosticarse | Micrometer + OpenTelemetry antes del segundo servicio |
| **CQRS sobre un CRUD** | Duplicas modelos sin asimetría real que lo justifique | Un solo modelo |
| **Event Sourcing sin necesidad de auditoría** | Versionado de eventos, proyecciones, snapshots… por nada | Estado actual + tabla de auditoría |
| **Vertical Slice + capa de servicio compartida** | La capa compartida es el acoplamiento que el estilo elimina | O slices autónomos, o capas. No ambas |
| **Capas + Domain Events internos** | Acoplamiento invisible sin desacoplamiento real | Llamada directa, o módulos de verdad |
| **Saga para transacciones dentro de un servicio** | `@Transactional` resuelve el problema con ACID real | Saga solo cruza procesos |
| **Interfaz para todo "por si acaso"** | `XxxService` + `XxxServiceImpl` con una implementación, en todos los paquetes | Interfaz cuando hay puerto, dos implementaciones, o contrato publicado |
| **Repository + DAO + Service + Facade** | Cuatro capas para leer una fila. Lasaña | Una abstracción de persistencia, no cuatro |
| **Hexagonal en un microservicio de 3 endpoints CRUD** | Tres modelos y dos mapeos para `SELECT * FROM x` | Package-by-feature |
| **Angular: componente que inyecta el `Store` directamente en 40 sitios** | Migrar el store rompe 40 componentes | Facade |
| **Angular: `shared/` como vertedero** | Todo acaba en `shared`, y `shared` depende de todo | Regla de ámbito: sube a `shared` al segundo consumidor, no antes |

---

## 5. Combinar backend y frontend: la simetría Spring ↔ Angular

Una aplicación full-stack tiene **dos arquitecturas**, no una. Y la decisión más útil es hacerlas **simétricas en fronteras, no en estilo**.

### 5.1 La tabla de correspondencias

| Concepto | Spring Boot | Angular |
|---|---|---|
| Frontera de dominio | Bounded Context / módulo Modulith | `scope:<dominio>` en Nx, o carpeta en `features/` |
| Punto de entrada del caso de uso | Puerto driver (`SubmitClaimUseCase`) | Facade (`ClaimFacade`) |
| Orquestación | Application service | Container component |
| Lógica pura | Dominio | Funciones puras en `util` / modelos |
| Acceso a datos | Adaptador driven de persistencia | `data-access` (HttpClient + store) |
| Transporte | DTO (`record`) | Interfaz TS del contrato |
| Transversal entrante | `HandlerInterceptor`, filtros | `HttpInterceptor` |
| Eventos | `ApplicationEventPublisher` | `Subject` / signals |
| Reutilizable sin dominio | `common/` | `shared/ui`, `shared/util` |
| Verificación de fronteras | ArchUnit, Spring Modulith | `enforce-module-boundaries` de Nx |
| Encapsulación | `package-private` | `index.ts` restrictivo (barrel) |

### 5.2 La regla práctica que más rinde

> **El contrato de la API es la frontera compartida. Nómbralo en el lenguaje del negocio y ambos lados se ordenan solos.**

Si el backend expone `POST /api/claims` con `SubmitClaimRequest`, el frontend tiene `ClaimFacade.submit(command)` en el dominio `claims`. Cuando el nombre del endpoint, el del módulo backend y el de la librería frontend coinciden, la navegación mental entre proyectos es gratis.

### 5.3 Generar el contrato en vez de escribirlo dos veces

El acoplamiento más caro en full-stack es mantener los tipos de DTO sincronizados a mano. La solución estándar:

```
Spring Boot (springdoc-openapi)  →  openapi.json  →  openapi-generator  →  tipos + cliente TS
```

```xml
<dependency>
  <groupId>org.springdoc</groupId>
  <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
</dependency>
```

```bash
npx @openapitools/openapi-generator-cli generate \
  -i http://localhost:8080/v3/api-docs \
  -g typescript-angular \
  -o libs/claims/data-access/src/lib/generated \
  --additional-properties=providedInRoot=true,withInterfaces=true
```

**La disciplina que esto requiere:** el código generado no se edita y no se expone directamente a los componentes. Vive dentro de `data-access`, y el facade traduce del tipo generado al modelo de vista. Así, regenerar el cliente no rompe la UI.

### 5.4 Versionado de API y evolución

Con Spring Framework 7 el versionado es nativo, y se puede negociar por path, header, query param o media type. La estrategia que menos duele en un stack propio:

```java
@GetMapping(path = "/{id}", version = "1.0")
ClaimResponseV1 getV1(@PathVariable UUID id) { /* ... */ }

@GetMapping(path = "/{id}", version = "2.0")
ClaimResponseV2 getV2(@PathVariable UUID id) { /* ... */ }
```

Regla: **cambios aditivos no versionan** (añadir un campo opcional). Versionan los cambios que rompen (quitar o renombrar un campo, cambiar un tipo, cambiar la semántica).

---

## 6. Estrategias de evolución: cómo pasar de una combinación a otra

Ninguna de las ocho combinaciones es un destino final. Estas son las rutas que funcionan.

### 6.1 Capas → Package-by-feature

**Coste:** bajo. **Beneficio:** alto. **Es la primera refactorización que deberías hacer en casi cualquier proyecto en capas.**

Procedimiento:
1. Crea el paquete de la feature.
2. Mueve `Controller`, `Service`, `Repository`, `Entity` y DTOs de esa feature dentro.
3. Reduce la visibilidad a `package-private` todo lo que ya no se use desde fuera. **El compilador te dirá exactamente qué estaba acoplado.**
4. Lo que no puedas hacer `package-private` es tu lista de dependencias entre features. Decide cuáles son legítimas.
5. Añade un test ArchUnit de ciclos: `slices().matching("com.acme.app.(*)..").should().beFreeOfCycles()`.

### 6.2 Package-by-feature → Modular monolith

**Coste:** bajo-medio. Spring Modulith opera sobre la estructura que ya tienes.

1. Añade `spring-modulith-starter-core` y `spring-modulith-starter-jpa`.
2. Un `package-info.java` con `@ApplicationModule` por feature.
3. Escribe `ModularityTests` con `modules.verify()`. **Fallará.** Esa es la información que necesitas.
4. Resuelve las violaciones una a una: o declaras la dependencia en `allowedDependencies`, o la sustituyes por un evento.
5. Cuando verify() pase, genera la documentación con `Documenter`.

> Spring Modulith contempla explícitamente la **migración gradual**: puedes empezar con `@ApplicationModule(type = Type.OPEN)` en los módulos aún desordenados e irlos cerrando.

### 6.3 Capas → Hexagonal, módulo a módulo

**No migres todo.** Migra el módulo donde la lógica de negocio justifica el coste.

1. Identifica el módulo con más reglas de negocio y más actores externos.
2. Crea el paquete `domain/` con POJOs puros. Copia la lógica de los servicios allí, como métodos del agregado.
3. Define los puertos de salida en `application/port/out/`, en vocabulario de dominio.
4. Implementa los adaptadores en `adapter/out/`, usando el `JpaRepository` existente por dentro.
5. Convierte el servicio en `application/service/XxxService implements XxxUseCase`.
6. El controlador pasa a `adapter/in/web/`.
7. Añade el test ArchUnit de aislamiento del dominio.
8. **Registra un ADR** diciendo que este módulo es hexagonal y los demás no. La inconsistencia documentada es mucho mejor que la consistencia en el estilo equivocado.

### 6.4 Modular monolith → Microservicios (Strangler Fig)

1. Elige **un** módulo, el que tenga la justificación más fuerte y menos dependencias entrantes.
2. Si aún comunica por llamadas directas, conviértelas en eventos primero.
3. Extrae su base de datos: primero esquema separado en la misma instancia, luego instancia separada.
4. Extrae el módulo a su propio despliegue. Sus eventos pasan de in-process a broker — con Spring Modulith esto es configuración de externalización, no reescritura.
5. Pon un proxy/gateway delante que enrute al nuevo servicio o al monolito según la ruta.
6. Repite. El monolito se va vaciando hasta que muere o se queda como un servicio más.

### 6.5 Señales de que es hora de evolucionar

| Señal | Hacia dónde |
|---|---|
| Añadir una feature toca 6 paquetes | Package-by-feature |
| Un `Service` con 10 dependencias inyectadas | Un caso de uso por clase |
| Imposible probar una regla sin `@SpringBootTest` | Hexagonal en ese módulo |
| Dos equipos se pisan en los mismos ficheros | Vertical Slice o modular monolith |
| Nadie sabe qué módulo depende de cuál | Spring Modulith + `verify()` |
| Un módulo necesita escalar 10× y el resto no | Extraer ese módulo |
| Los despliegues se bloquean entre equipos | Microservicios — pero mide primero |
| Las consultas de reporte deforman el modelo de escritura | CQRS en ese slice |

---

## 7. Aplicación a un generador de API REST

Esta sección es específica para un generador de proyectos Spring Boot como este: una interfaz web en Angular que usa una API REST de Spring Boot (la primera versión era una aplicación Swing; la arquitectura recomendada es la misma y solo cambia el adaptador de entrada). Hay **dos problemas de arquitectura distintos**, y confundirlos es la causa de la mayoría de los enredos en este tipo de herramienta.

```
┌─────────────────────────────────────────────────────────────┐
│ PROBLEMA A — la arquitectura DEL generador                  │
│ UI Angular + API REST + motor de generación +               │
│ plantillas + catálogo de dependencias + versiones online    │
└─────────────────────────────────────────────────────────────┘
                              │ produce
                              ▼
┌─────────────────────────────────────────────────────────────┐
│ PROBLEMA B — la arquitectura DEL PROYECTO GENERADO          │
│ el andamiaje Spring Boot que el usuario recibe              │
└─────────────────────────────────────────────────────────────┘
```

### 7.1 La distinción que resuelve el problema de dónde van los enums

> **El generador tiene dos modelos de dominio: el suyo propio y el *metamodelo* de lo que emite. Nunca deben mezclarse en el mismo paquete.**

Esta es la regla que responde a la duda entre "pertenencia del concepto en `dependency/`" y "configuración del proyecto generado en `configuration.enums/`":

| Pregunta | Respuesta | Dónde vive |
|---|---|---|
| ¿Este concepto describe **cómo funciona el generador**? | Dominio propio | `generator/domain/...` |
| ¿Este concepto describe **lo que va a tener el proyecto generado**? | Metamodelo | `generator/domain/blueprint/...` |
| ¿Este concepto es **un detalle del catálogo de dependencias**? | Submódulo de dominio propio | `generator/domain/dependency/...` |

Aplicado al caso concreto:

```java
// ── Dominio propio del generador: describe el catálogo de dependencias.
//    DependencyCategory responde "¿cómo agrupo las dependencias en la UI
//    y en el catálogo?" → es un concepto DEL GENERADOR.
package com.acme.generator.domain.dependency;

public enum DependencyCategory {
    WEB, DATA, SECURITY, MESSAGING, OBSERVABILITY, TESTING, DEVTOOLS, AI;
}

public record Dependency(
        DependencyCoordinates coordinates,
        DependencyCategory category,
        String displayName,
        String description,
        VersionPolicy versionPolicy) {}

public record DependencyCoordinates(String groupId, String artifactId, String version) {}
```

```java
// ── Metamodelo: describe el proyecto que se VA A GENERAR.
//    Estas son decisiones del usuario sobre el output.
package com.acme.generator.domain.blueprint;

public enum ArchitectureStyle { LAYERED, PACKAGE_BY_FEATURE, HEXAGONAL, VERTICAL_SLICE, MODULITH }
public enum PersistenceKind   { JPA, JDBC, MONGO, NONE }
public enum BuildTool         { MAVEN, GRADLE_KOTLIN, GRADLE_GROOVY }
public enum JavaVersion       { JAVA_17, JAVA_21, JAVA_25 }

public record ProjectBlueprint(
        GroupId groupId,
        ArtifactId artifactId,
        JavaVersion javaVersion,
        BuildTool buildTool,
        ArchitectureStyle style,
        PersistenceKind persistence,
        List<Dependency> dependencies,     // ← referencia al dominio propio: legítima
        List<EntitySpec> entities) {}
```

**La prueba para decidir:** si cambiaras la interfaz del generador (de Swing a web, como ya ocurrió), o de Maven a Gradle, ¿este enum cambiaría? Si la respuesta es no y describe el *output*, es metamodelo. Si describe cómo se organiza el propio generador, es dominio propio.

**La dependencia permitida es unidireccional:** `blueprint` puede referenciar `dependency` (un blueprint contiene dependencias). `dependency` **no** debe conocer `blueprint`. Un test ArchUnit lo fija:

```java
@ArchTest
static final ArchRule dependency_catalog_knows_nothing_about_blueprints =
    noClasses().that().resideInAPackage("..domain.dependency..")
        .should().dependOnClassesThat().resideInAPackage("..domain.blueprint..");
```

### 7.2 Arquitectura recomendada para el generador: Hexagonal + Microkernel

El generador es un caso de libro para Ports & Adapters, porque tiene **un driver (la API REST que usa la interfaz Angular) y varios driven actors** (sistema de archivos, catálogo JSON, red para versiones). Y es un caso de libro para Microkernel, porque cada tipo de artefacto generado es un plug-in.

```
com/acme/generator/
├── GeneratorApplication.java            ← Composition Root
│
├── domain/                              ← sin Spring, sin red, sin ficheros
│   ├── dependency/
│   │   ├── Dependency.java
│   │   ├── DependencyCategory.java
│   │   ├── DependencyCoordinates.java
│   │   ├── DependencyCatalog.java       ← agregado: colección + reglas de compatibilidad
│   │   └── VersionPolicy.java
│   ├── blueprint/
│   │   ├── ProjectBlueprint.java        ← agregado raíz
│   │   ├── ArchitectureStyle.java
│   │   ├── EntitySpec.java
│   │   ├── FieldSpec.java
│   │   ├── RelationSpec.java
│   │   └── PackageName.java             ← value object con validación
│   └── output/
│       ├── ProjectNode.java             ← sealed: FileNode | DirectoryNode  (Composite)
│       └── GeneratedProject.java
│
├── application/
│   ├── port/
│   │   ├── in/
│   │   │   ├── GenerateProjectUseCase.java
│   │   │   ├── LoadCatalogUseCase.java
│   │   │   └── RefreshVersionsUseCase.java
│   │   └── out/
│   │       ├── CatalogSourcePort.java       ← de dónde sale el catálogo
│   │       ├── VersionResolverPort.java     ← quién sabe la última versión
│   │       ├── ProjectWriterPort.java       ← dónde se escribe el resultado
│   │       └── TemplateEnginePort.java      ← quién renderiza las plantillas
│   └── service/
│       ├── GenerateProjectService.java
│       ├── LoadCatalogService.java
│       └── RefreshVersionsService.java
│
├── generation/                          ← el microkernel: los plug-ins
│   ├── ArtifactGenerator.java           ← el contrato del plug-in
│   ├── GenerationContext.java
│   ├── registry/
│   │   └── ArtifactGeneratorRegistry.java
│   ├── common/
│   │   ├── PomGenerator.java
│   │   ├── ApplicationClassGenerator.java
│   │   ├── ApplicationYamlGenerator.java
│   │   └── ReadmeGenerator.java
│   ├── layered/
│   │   ├── LayeredControllerGenerator.java
│   │   ├── LayeredServiceGenerator.java
│   │   └── LayeredRepositoryGenerator.java
│   ├── hexagonal/
│   │   ├── DomainEntityGenerator.java
│   │   ├── UseCasePortGenerator.java
│   │   ├── UseCaseServiceGenerator.java
│   │   ├── WebAdapterGenerator.java
│   │   └── PersistenceAdapterGenerator.java
│   └── archtest/
│       └── ArchUnitTestGenerator.java   ← genera los tests de arquitectura del proyecto
│
└── adapter/
    ├── in/
    │   ├── web/                         ← adaptador driver: la API REST que usa la UI Angular
    │   │   ├── ProjectController.java
    │   │   ├── CatalogController.java
    │   │   ├── ModelController.java
    │   │   └── dto/                     ← records de petición y respuesta
    │   └── cli/                         ← segundo driver, casi gratis
    │       └── GeneratorCli.java
    └── out/
        ├── catalog/
        │   ├── JsonFileCatalogAdapter.java      ← implementa CatalogSourcePort
        │   └── RemoteCatalogAdapter.java        ← catálogo online
        ├── version/
        │   ├── MavenCentralVersionAdapter.java  ← implementa VersionResolverPort
        │   └── CachedVersionAdapter.java        ← Decorator sobre el anterior
        ├── filesystem/
        │   ├── FileSystemProjectWriter.java     ← implementa ProjectWriterPort
        │   └── ZipProjectWriter.java            ← otra implementación del mismo puerto
        └── template/
            └── FreemarkerTemplateAdapter.java   ← implementa TemplateEnginePort
```

**Por qué esto se paga en este caso concreto:**

| Beneficio | Cómo se materializa |
|---|---|
| **Añadir un driver es gratis** | Una CLI, o la interfaz Swing original, reutiliza los mismos casos de uso. Cero cambios en el núcleo |
| **El catálogo puede venir de donde sea** | Fichero JSON local, URL remota, recurso embebido: tres adaptadores del mismo puerto |
| **Testeable sin UI ni red** | `GenerateProjectService` se prueba con un `ProjectWriterPort` en memoria y un `VersionResolverPort` fijo. JUnit puro |
| **Cambiar el motor de plantillas** | `TemplateEnginePort` aísla Freemarker/Velocity/Mustache |
| **Salida a disco o a ZIP** | Dos implementaciones de `ProjectWriterPort`, elegidas en el Composition Root |

### 7.3 Los patrones concretos del generador

| Patrón | Dónde | Para qué |
|---|---|---|
| **Composite** | `ProjectNode` (sealed: `FileNode` \| `DirectoryNode`) | Representar el árbol de salida uniformemente |
| **Abstract Factory** | `ArchitectureArtifactFactory` por estilo | Una familia coherente de generadores por arquitectura |
| **Strategy** | `ArtifactGenerator` | Cada artefacto es una estrategia; añadir uno no modifica nada |
| **Microkernel** | `ArtifactGeneratorRegistry` | El núcleo orquesta; los generadores se enchufan |
| **Template Method** | `AbstractJavaClassGenerator` | Esqueleto fijo: paquete → imports → anotaciones → cuerpo |
| **Builder** | `ProjectBlueprint.builder()` | Construcción por pasos desde la UI |
| **Adapter** | Todo `adapter/out/` | Aislar FS, red, plantillas |
| **Decorator** | `CachedVersionAdapter` sobre `MavenCentralVersionAdapter` | Caché de versiones sin tocar el adaptador base |
| **Repository** | `DependencyCatalog` | Colección de dependencias con reglas de dominio |
| **Value Object** | `PackageName`, `GroupId`, `ArtifactId`, `DependencyCoordinates` | Validación en el constructor; adiós a validar `String` en 12 sitios |
| **Command** | `GenerateProjectCommand` | Lo que la UI envía al caso de uso |
| **Observer** | Eventos de progreso de generación | La UI muestra avance sin que el núcleo conozca la web |
| **Null Object / Special Case** | `NoOpVersionResolver` | Modo offline sin `if (offline)` por todas partes |
| **Chain of Responsibility** | Validadores del blueprint | Cada regla es un eslabón |

```java
// El contrato del plug-in: todo generador cumple esto
public interface ArtifactGenerator {

    boolean supports(GenerationContext context);

    List<ProjectNode> generate(GenerationContext context);

    default int order() { return 100; }
}

public record GenerationContext(
        ProjectBlueprint blueprint,
        EntitySpec entity,              // null para artefactos globales como el pom
        TemplateEnginePort templates) {}
```

```java
// El microkernel
@RequiredArgsConstructor
public class ArtifactGeneratorRegistry {

    private final List<ArtifactGenerator> generators;

    public List<ProjectNode> generateAll(GenerationContext context) {
        return generators.stream()
                .filter(g -> g.supports(context))
                .sorted(comparingInt(ArtifactGenerator::order))
                .flatMap(g -> g.generate(context).stream())
                .toList();
    }
}
```

```java
// El caso de uso: no conoce la web, ni ficheros, ni Freemarker
@RequiredArgsConstructor
public class GenerateProjectService implements GenerateProjectUseCase {

    private final ArtifactGeneratorRegistry registry;
    private final VersionResolverPort versions;
    private final ProjectWriterPort writer;

    @Override
    public GenerationResult generate(GenerateProjectCommand command) {
        ProjectBlueprint blueprint = command.blueprint().withResolvedVersions(versions);
        blueprint.validate();                       // invariantes en el agregado

        GenerationContext global = new GenerationContext(blueprint, null, command.templates());
        List<ProjectNode> nodes = new ArrayList<>(registry.generateAll(global));

        for (EntitySpec entity : blueprint.entities()) {
            nodes.addAll(registry.generateAll(
                    new GenerationContext(blueprint, entity, command.templates())));
        }

        DirectoryNode root = new DirectoryNode(blueprint.artifactId().value(), merge(nodes));
        return writer.write(root, command.destination());
    }
}
```

### 7.4 El sistema de dependencias con JSON y actualización online

El puerto aísla por completo de dónde viene el catálogo y cómo se resuelven las versiones.

```java
// application/port/out
public interface CatalogSourcePort {
    DependencyCatalog load();
}

public interface VersionResolverPort {
    Optional<String> latestVersion(String groupId, String artifactId);
}
```

```java
// Dominio: VersionPolicy decide si una dependencia se actualiza y cómo
package com.acme.generator.domain.dependency;

public sealed interface VersionPolicy
        permits ManagedByBom, PinnedVersion, LatestRelease, LatestMinorOf {

    Optional<String> resolve(String groupId, String artifactId, VersionResolverPort resolver);
}

/** La gestiona el BOM de Spring Boot: no se emite <version> en el pom. */
public record ManagedByBom() implements VersionPolicy {
    @Override
    public Optional<String> resolve(String g, String a, VersionResolverPort r) {
        return Optional.empty();
    }
}

public record PinnedVersion(String version) implements VersionPolicy {
    @Override
    public Optional<String> resolve(String g, String a, VersionResolverPort r) {
        return Optional.of(version);
    }
}

public record LatestRelease() implements VersionPolicy {
    @Override
    public Optional<String> resolve(String g, String a, VersionResolverPort r) {
        return r.latestVersion(g, a);
    }
}
```

```java
// adapter/out/catalog — fichero JSON en runtime
@RequiredArgsConstructor
class JsonFileCatalogAdapter implements CatalogSourcePort {

    private final Path catalogFile;
    private final ObjectMapper mapper;

    @Override
    public DependencyCatalog load() {
        try {
            CatalogDocument doc = mapper.readValue(catalogFile.toFile(), CatalogDocument.class);
            return new DependencyCatalog(doc.dependencies().stream().map(this::toDomain).toList());
        } catch (IOException e) {
            throw new CatalogUnavailableException(catalogFile, e);
        }
    }
}

// adapter/out/catalog — Decorator: remoto con respaldo local
@RequiredArgsConstructor
class FallbackCatalogAdapter implements CatalogSourcePort {

    private final CatalogSourcePort remote;
    private final CatalogSourcePort local;

    @Override
    public DependencyCatalog load() {
        try {
            return remote.load();
        } catch (CatalogUnavailableException e) {
            log.warn("catálogo remoto no disponible, usando local");
            return local.load();
        }
    }
}
```

```json
{
  "schemaVersion": "1.0",
  "updatedAt": "2026-10-28",
  "dependencies": [
    {
      "groupId": "org.springframework.boot",
      "artifactId": "spring-boot-starter-web",
      "category": "WEB",
      "displayName": "Spring Web",
      "description": "Construye aplicaciones web y APIs REST con Spring MVC",
      "versionPolicy": { "type": "MANAGED_BY_BOM" }
    },
    {
      "groupId": "org.mapstruct",
      "artifactId": "mapstruct",
      "category": "DEVTOOLS",
      "displayName": "MapStruct",
      "description": "Generación de mappers en tiempo de compilación",
      "versionPolicy": { "type": "LATEST_RELEASE" }
    },
    {
      "groupId": "com.tngtech.archunit",
      "artifactId": "archunit-junit5",
      "category": "TESTING",
      "displayName": "ArchUnit",
      "description": "Tests de arquitectura como tests de JUnit",
      "versionPolicy": { "type": "LATEST_RELEASE" }
    }
  ]
}
```

### 7.5 Qué debe generar: perfiles de arquitectura

El valor diferencial de un generador propio frente a `start.spring.io` es generar **un proyecto con arquitectura real y con los tests que la protegen**, no solo un `pom.xml`.

| Perfil | Genera | Para quién |
|---|---|---|
| `crud-layered` | `controller/`, `service/`, `repository/`, `entity/`, `dto/`, `mapper/` | CRUDs, prototipos, mantenimientos |
| `crud-feature` | Un paquete por entidad con todo dentro, `package-private` | El recomendado por defecto |
| `hexagonal` | `domain/`, `application/port/{in,out}/`, `adapter/{in,out}/` + tests ArchUnit | Dominios con reglas |
| `vertical-slice` | `features/<caso-de-uso>/` con endpoint + handler + request/response | Muchas features independientes |
| `modulith` | Módulos con `@ApplicationModule` + `ModularityTests` + eventos | Varios subdominios, un despliegue |

**Con cualquier perfil, la API puede ser REST, SOAP o las dos** (paso Proyecto del generador). El `@Endpoint` SOAP va donde va el controlador REST, porque es otro adaptador de entrada: `controller/soap` en capas, el paquete de la entidad en `crud-feature`, junto al adaptador web en `hexagonal`, en cada slice en `vertical-slice` y en la API pública del módulo en `modulith`. El XSD y las clases JAXB pertenecen a ese adaptador, nunca al dominio. Ver [Arquitecturas y patrones con SOAP](rest-y-soap.md#8-arquitecturas-y-patrones).

**Lo que debería generar siempre, con cualquier perfil:**

```
├── pom.xml                                   (o build.gradle.kts)
├── README.md                                 con el estilo elegido explicado
├── docs/adr/0001-architecture-style.md       ← el ADR de la decisión, prerrellenado
├── .gitignore
├── src/main/resources/
│   ├── application.yml
│   └── db/migration/V1__init.sql             Flyway
├── src/test/java/.../ArchitectureTest.java   ← los tests que protegen el estilo
└── src/test/java/.../<Entity>IT.java         Testcontainers
```

**El ArchUnit generado es la pieza que marca la diferencia.** Sin él, el andamiaje se degrada en semanas; con él, el estilo elegido se mantiene en CI.

```java
// Lo que genera ArchUnitTestGenerator para el perfil hexagonal
@AnalyzeClasses(packages = "{{basePackage}}")
class ArchitectureTest {

    @ArchTest
    static final ArchRule domain_has_no_framework_dependencies =
        noClasses().that().resideInAPackage("..domain..")
            .should().dependOnClassesThat().resideInAnyPackage(
                "..adapter..", "org.springframework..",
                "jakarta.persistence..",
                "tools.jackson..",           // Jackson 3 (Spring Boot 4)
                "com.fasterxml.jackson..")   // Jackson 2 y las anotaciones, que siguen aquí en Jackson 3
            .because("el dominio debe poder compilarse y probarse sin el framework");

    @ArchTest
    static final ArchRule application_does_not_depend_on_adapters =
        noClasses().that().resideInAPackage("..application..")
            .should().dependOnClassesThat().resideInAPackage("..adapter..");

    @ArchTest
    static final ArchRule output_ports_are_interfaces =
        classes().that().resideInAPackage("..application.port.out..")
            .should().beInterfaces();

    @ArchTest
    static final ArchRule no_cycles =
        slices().matching("{{basePackage}}.(*)..").should().beFreeOfCycles();
}
```

**Alternativa que vale la pena considerar:** en vez de generar los tests a mano, generar las dependencias de **jMolecules** y sus anotaciones. El proyecto generado declara `@Application`, `@PrimaryPort`, `@SecondaryAdapter` sobre sus `package-info.java`, y `jmolecules-archunit` aporta las reglas ya escritas. Menos código generado, mismo efecto.

### 7.6 Tests del propio generador

Un generador tiene un problema de testing peculiar: **lo que produce es texto que debe compilar.**

| Nivel | Qué prueba | Cómo |
|---|---|---|
| **Unitario** | Reglas del dominio: `PackageName` rechaza inválidos, `VersionPolicy` resuelve bien | JUnit puro |
| **Caso de uso** | `GenerateProjectService` con puertos falsos | JUnit + dobles en memoria |
| **Generador individual** | Un `ArtifactGenerator` produce el texto esperado | Snapshot/approval testing |
| **Compilación** | El proyecto generado **compila** | `javax.tools.JavaCompiler` en memoria, o `mvn -q compile` en un `@TempDir` |
| **End-to-end** | El proyecto generado arranca y responde | Generar → `mvn test` → verificar que sus propios ArchUnit pasan |

```java
@Test
void generated_hexagonal_project_compiles_and_passes_its_own_architecture_tests(@TempDir Path tmp) {
    ProjectBlueprint blueprint = ProjectBlueprint.builder()
            .groupId("com.example").artifactId("demo")
            .style(ArchitectureStyle.HEXAGONAL)
            .addEntity(EntitySpec.of("Order", /* fields */))
            .build();

    generateProject.generate(new GenerateProjectCommand(blueprint, tmp, templates));

    int exitCode = MavenRunner.run(tmp.resolve("demo"), "-q", "test");
    assertThat(exitCode).isZero();
}
```

**Esta prueba es la que evita el modo de fallo más caro de un generador:** emitir código que parece correcto y no compila. Hazla lenta y ponla en CI, no en el bucle local.

### 7.7 Relación con el código generado por IA

Hay un hallazgo reciente que es directamente relevante: un estudio piloto comparativo midió violaciones de la Regla de Dependencia en microservicios sintetizados por distintos modelos bajo instrucciones explícitas de arquitectura hexagonal, y concluye que **sin linting arquitectónico automatizado, el andamiaje generado acumula deuda técnica estructural rápidamente** — con modelos pequeños, más rápido.

La conclusión práctica para un generador, sea de plantillas o asistido por IA: **los tests de arquitectura no son un extra del output, son parte del output.** Si el proyecto generado no trae sus propias reglas verificables, el estilo que elegiste al generarlo sobrevive una o dos semanas.

---

## 8. Checklist de decisiones

Para usar al empezar un proyecto o al revisar uno existente.

### Arquitectura

- [ ] ¿Qué estilo estoy usando, y puedo nombrarlo sin ambigüedad?
- [ ] ¿Está registrado en un ADR, con la alternativa descartada y el porqué?
- [ ] ¿Cuáles son las fronteras y qué las hace cumplir (ArchUnit, Modulith, módulos Maven)?
- [ ] ¿Qué atributo de calidad estoy comprando y cuál estoy vendiendo?
- [ ] ¿Alguien nuevo en el equipo podría ubicar una clase nueva sin preguntar?

### Dominio

- [ ] ¿Las entidades tienen comportamiento, o son sacos de getters y setters?
- [ ] ¿Las invariantes se garantizan dentro del objeto o en un servicio externo?
- [ ] ¿Hay value objects, o todo es `String` y `BigDecimal`?
- [ ] ¿Cada transacción toca un solo agregado?
- [ ] ¿Los repositorios son por agregado raíz o por tabla?

### Patrones

- [ ] ¿Cada patrón que usé resuelve un problema **actual**, no uno imaginado?
- [ ] ¿Hay interfaces con una sola implementación que no son puertos ni contratos publicados?
- [ ] ¿Estoy reimplementando algo que Spring ya me da?
- [ ] ¿Está documentado qué patrón hay dónde? (Es el hallazgo empírico más replicado.)
- [ ] ¿Algún patrón contradice la arquitectura declarada?

### API REST

- [ ] ¿Nivel 2 del RMM: recursos, verbos y códigos de estado correctos?
- [ ] ¿Entidades JPA fuera de los controladores?
- [ ] ¿Errores con `ProblemDetail` (RFC 9457)?
- [ ] ¿Estrategia de versionado definida? ¿Qué cambios rompen y cuáles no?
- [ ] ¿Contrato OpenAPI generado y consumido por el frontend, no escrito dos veces?

### API SOAP

- [ ] ¿Contrato primero: XSD escrito a mano y WSDL publicado a partir de él?
- [ ] ¿Endpoints sin lógica, llamando a los mismos casos de uso que la API REST?
- [ ] ¿Clases JAXB fuera del dominio, con su propio mapper?
- [ ] ¿Errores como SOAP Fault, resueltos en el adaptador y no con `@SoapFault` en el dominio?
- [ ] ¿Peticiones validadas contra el XSD (`PayloadValidatingInterceptor`)?
- [ ] ¿Pruebas con `MockWebServiceClient` que comprueban la respuesta contra el XSD?

### Frontend Angular

- [ ] ¿Standalone, signals, `inject()`, control flow nativo? ¿Sin `OnPush` explícito en v22+?
- [ ] ¿Organizado por feature, no por tipo?
- [ ] ¿Container/presentational, sin el punto medio?
- [ ] ¿Facade entre componentes y store?
- [ ] ¿`shared/` tiene solo lo que usan dos o más features?
- [ ] ¿Las fronteras las verifica el linter, o solo la buena voluntad?

### Operación

- [ ] ¿Health check, métricas, trazas, logs estructurados?
- [ ] ¿Migraciones versionadas (Flyway/Liquibase), no `ddl-auto: update`?
- [ ] ¿Tests de integración con Testcontainers?
- [ ] ¿Los tests de arquitectura corren en CI y rompen el build?

---

## 9. Bibliografía

Las referencias completas están en los documentos 1 y 2. Las específicas de la combinación de estilos y patrones:

### Libros

- Hombergs, T. (2023). *Get Your Hands Dirty on Clean Architecture*, 2ª ed. Packt. ISBN 9781805128373. — Caps. 4 (Organizing Code), 10 (Assembling the Application), 11 (Enforcing Architecture Boundaries), 12 (Taking Shortcuts Consciously), 15 (Deciding on an Architecture Style).
- Richards, M., Ford, N. (2025). *Fundamentals of Software Architecture*, 2ª ed. O'Reilly. — Parte II, estilos y sus trade-offs; cap. "Choosing the Appropriate Architecture Style".
- Ford, N., Richards, M., Sadalage, P., Dehghani, Z. *Software Architecture: The Hard Parts*. O'Reilly. — Descomposición y datos distribuidos.
- Richardson, C. (2018). *Microservices Patterns*. Manning. — Cap. 5 (organización de lógica de negocio: Transaction Script vs Domain Model vs DDD), cap. 4 (Saga), cap. 7 (consultas), cap. 8 (API externa).
- Fowler, M. (2002). *Patterns of Enterprise Application Architecture*. Addison-Wesley. — Cap. 1 (Layering), cap. 2 (Organizing Domain Logic), cap. 8 (Putting it all Together).
- Evans, E. (2003). *Domain-Driven Design*. Addison-Wesley. — Parte IV, diseño estratégico.
- Hohpe, G., Woolf, B. (2003). *Enterprise Integration Patterns*. Addison-Wesley.

### Documentación y herramientas

- Spring Boot Reference — *Structuring Your Code*: https://docs.spring.io/spring-boot/reference/using/structuring-your-code.html
- Spring Modulith Reference: https://docs.spring.io/spring-modulith/reference/
- ArchUnit — Library API (reglas para layered y onion): https://www.archunit.org/userguide/html/000_Index.html
- jMolecules + `jmolecules-archunit`: https://github.com/xmolecules/jmolecules
- Nx — `enforce-module-boundaries`
- springdoc-openapi: https://springdoc.org/
- OpenAPI Generator — `typescript-angular`: https://openapi-generator.tech/
- Testcontainers: https://testcontainers.com/
- RFC 9457 — Problem Details for HTTP APIs: https://www.rfc-editor.org/rfc/rfc9457

### Artículos

- Bogard, J. *Vertical Slice Architecture*: https://www.jimmybogard.com/vertical-slice-architecture/
- Fowler, M. *Strangler Fig Application*: https://martinfowler.com/bliki/StranglerFigApplication.html
- Fowler, M. *Richardson Maturity Model*: https://martinfowler.com/articles/richardsonMaturityModel.html
- Garrido de Paz, J. M. *Ports and Adapters Pattern*: https://jmgarridopaz.github.io/content/hexagonalarchitecture.html
- Richardson, C. *A pattern language for microservices*: https://microservices.io/patterns/
- InfoQ (2025). *Spring Framework 7 and Spring Boot 4 Deliver API Versioning, Resilience, and Null-Safe Annotations*: https://www.infoq.com/news/2025/11/spring-7-spring-boot-4

### Académico

- *A Survey-Based Empirical Evaluation of Clean Architecture*. Zenodo: https://zenodo.org/records/20676263
- *How Do Microservice API Patterns Impact Understandability? A Controlled Experiment*. arXiv:2402.13696
- *Understanding Software Architecture Erosion: A Systematic Mapping Study*. arXiv:2112.10934
- *Quantitative Analysis of Technical Debt and Architectural Erosion in AI-Synthesized Microservices*. arXiv:2512.04273
- Prechelt, L., Philippsen, M., Tichy, W. F. (2002). *Two controlled experiments assessing the usefulness of design pattern documentation in program maintenance*. IEEE TSE 28(6), 595–606.


