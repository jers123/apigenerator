# Arquitecturas de software con Java, Spring Boot y Angular

<!-- resumen: Qué es la arquitectura de software, los estilos monolíticos, centrados en el dominio y distribuidos, y cómo elegir entre ellos con Java, Spring Boot y Angular. -->
<!-- categoría: Arquitectura y patrones -->

> Documento 1 de 3. Compañeros: [02-patrones-de-diseno.md](02-patrones-de-diseno.md) y [03-combinaciones-arquitectura-patrones.md](03-combinaciones-arquitectura-patrones.md).
> Código en inglés por convención; el resto en español.

---

## Índice

1. [Qué es arquitectura de software (y qué no)](#1-qué-es-arquitectura-de-software-y-qué-no)
2. [Vocabulario preciso: estilo, patrón, táctica, decisión](#2-vocabulario-preciso-estilo-patrón-táctica-decisión)
3. [Los atributos de calidad: lo que la arquitectura realmente decide](#3-los-atributos-de-calidad-lo-que-la-arquitectura-realmente-decide)
4. [Patrones fundamentales](#4-patrones-fundamentales)
5. [Arquitecturas monolíticas](#5-arquitecturas-monolíticas)
6. [Arquitecturas centradas en el dominio](#6-arquitecturas-centradas-en-el-dominio)
7. [Arquitecturas distribuidas](#7-arquitecturas-distribuidas)
8. [Arquitectura en el frontend: Angular](#8-arquitectura-en-el-frontend-angular)
9. [Cómo elegir: criterios y matriz comparativa](#9-cómo-elegir-criterios-y-matriz-comparativa)
10. [Cómo evitar que la arquitectura se erosione](#10-cómo-evitar-que-la-arquitectura-se-erosione)
11. [Qué dice la evidencia empírica](#11-qué-dice-la-evidencia-empírica)
12. [Bibliografía](#12-bibliografía)

---

## 1. Qué es arquitectura de software (y qué no)

### La definición normativa

El estándar vigente es **ISO/IEC/IEEE 42010:2022 — *Software, systems and enterprise — Architecture description*** (2ª edición, publicada el 7 de noviembre de 2022; reemplaza a ISO/IEC/IEEE 42010:2011, que a su vez descendía de IEEE Std 1471-2000).

Su aporte conceptual central es una distinción que casi todo el mundo confunde:

| Concepto | Qué es |
|---|---|
| **Arquitectura** | Los conceptos o propiedades fundamentales de una entidad. Es algo que *existe*, aunque nadie lo haya escrito. |
| **Descripción de arquitectura (AD)** | El artefacto de trabajo que *expresa* esa arquitectura. Diagramas, documentos, ADRs. |
| **Entidad de interés (EoI)** | El sistema, software, empresa o producto cuya arquitectura se describe. |
| **Punto de vista (viewpoint)** | Especificación para construir una vista: define interesados, preocupaciones y técnicas de modelado. |
| **Vista (view)** | La representación concreta desde un punto de vista. |
| **Decisión de arquitectura** | Una elección clave del diseño. La norma **exige** documentarla. |
| **Razón de arquitectura (rationale)** | La justificación de esa decisión, ligada a las preocupaciones de los interesados. |

Importante: la norma **no** especifica procesos, métodos, modelos, notaciones ni herramientas. No te dice *cómo* arquitecturar; te dice qué debe contener una descripción para ser completa y trazable.

La definición clásica que todavía se cita en la literatura hispanoamericana viene de IEEE Std 1471-2000: *la organización fundamental de un sistema, enmarcada en sus componentes, las relaciones entre ellos y el ambiente, y los principios que orientan su diseño y evolución*.

### La definición pragmática

Mark Richards y Neal Ford, en *Fundamentals of Software Architecture* (O'Reilly; 1ª ed. 2020, 2ª ed. marzo 2025), descomponen la arquitectura en cuatro dimensiones:

1. **Estructura** — el estilo o estilos en que está implementado el sistema (capas, microservicios, microkernel…).
2. **Características de arquitectura** — los criterios de éxito, ortogonales a la funcionalidad (escalabilidad, mantenibilidad, disponibilidad…).
3. **Decisiones de arquitectura** — reglas duras sobre cómo debe construirse el sistema.
4. **Principios de diseño** — guías, no reglas.

Y las dos leyes que conviene tatuarse:

> **Primera ley de la arquitectura de software:** todo en arquitectura de software es un *trade-off*.
>
> **Segunda ley:** el *porqué* importa más que el *cómo*.

La consecuencia práctica: cuando alguien te presenta una arquitectura sin decirte qué está sacrificando, o no la entiende o te la está vendiendo.

### Qué NO es arquitectura

- No es la estructura de carpetas. La estructura de carpetas es el *reflejo visible* de una arquitectura; copiarla sin las reglas de dependencia produce lo que Tom Hombergs llama "una fachada bonita sobre un desorden sin estructura".
- No es el framework. Spring Boot no es una arquitectura; es una herramienta que puede servir a cualquiera de las que siguen.
- No es un diagrama. Es el conjunto de decisiones que el diagrama intenta comunicar.

---

## 2. Vocabulario preciso: estilo, patrón, táctica, decisión

La literatura usa estos términos de forma inconsistente. Esta es la jerarquía más útil:

```
Estilo de arquitectura        → organiza el sistema completo
   (architecture style)          ej.: capas, microservicios, event-driven
        │
        ▼
Patrón de arquitectura        → resuelve un problema estructural recurrente
   (architectural pattern)       ej.: MVC, Broker, Microkernel, CQRS
        │
        ▼
Patrón de diseño              → resuelve un problema de diseño OO recurrente
   (design pattern)              ej.: Strategy, Adapter, Observer  → doc 2
        │
        ▼
Idiom / modismo               → específico de un lenguaje
                                 ej.: try-with-resources, Optional, builder de records
```

Richards y Ford dedican el capítulo 9 de *Fundamentals* a distinguir estilo de patrón, precisamente porque la confusión es la norma.

Tres advertencias sobre nombres que vas a encontrar mal usados:

- **MVC no es una arquitectura de aplicación.** Es un patrón de *presentación* catalogado en POSA1 (1996) dentro de "Interactive Systems", y también en el catálogo de Fowler como patrón de presentación web. Cuando alguien dice "mi API REST es MVC", casi siempre describe una arquitectura en capas delgada.
- **Hexagonal no es "arquitectura de tres capas con otros nombres".** Cockburn la clasificó como *object structural pattern*, no como arquitectura en capas; el artículo original no menciona capas en ningún momento.
- **"Clean Architecture" es un paraguas.** Robert C. Martin explícitamente la derivó de Hexagonal (Cockburn, 2005), Onion (Palermo, 2008) y otras. Las tres comparten una sola regla; difieren en terminología y en cuántos anillos dibujan.

---

## 3. Los atributos de calidad: lo que la arquitectura realmente decide

La funcionalidad es casi independiente de la arquitectura: puedes crear un pedido en un *big ball of mud* o en un hexágono impecable. Lo que la arquitectura decide son los **atributos de calidad** (ISO/IEC 25010).

| Atributo | Qué significa en la práctica | Quién lo tensiona |
|---|---|---|
| **Mantenibilidad** | Cuánto cuesta cambiar algo | Acoplamiento, cohesión |
| **Testabilidad** | Si puedes probar una regla sin levantar infraestructura | Dependencias concretas vs. interfaces |
| **Despliegue / agilidad** | Si puedes liberar una parte sin liberar todo | Granularidad del artefacto desplegable |
| **Escalabilidad** | Si puedes escalar lo que se satura | Estado compartido, base de datos única |
| **Rendimiento** | Latencia y throughput | Red, mapeos, indirección |
| **Disponibilidad / tolerancia a fallos** | Si una caída parcial tumba todo | Aislamiento, bulkheads |
| **Simplicidad / coste** | Lo que pagas por todo lo anterior | Siempre, el contrapeso |

**La regla que ordena todo este documento:** cada arquitectura compra unos atributos vendiendo otros. Hexagonal compra testabilidad y flexibilidad tecnológica vendiendo simplicidad y velocidad inicial. Microservicios compran despliegue independiente y escalabilidad selectiva vendiendo consistencia transaccional y facilidad operativa. No existe la opción que no vende nada.

---

## 4. Patrones fundamentales

Richards y Ford arrancan la taxonomía con estos, antes de los estilos "reales":

### 4.1 Big Ball of Mud

Nombre acuñado por Brian Foote y Joseph Yoder (1997). No es un estilo que alguien elija: es lo que queda cuando nadie decide. Sin estructura reconocible, todo depende de todo, el cambio es impredecible.

Síntomas en un proyecto Spring Boot:
- Servicios que inyectan ocho o más dependencias.
- `Utils`, `Helper`, `Manager`, `Common` como paquetes grandes.
- Controladores que hablan directamente con repositorios *y* servicios *y* clientes HTTP.
- Entidades JPA usadas como DTO de entrada y de salida.

### 4.2 Unitary architecture

Todo en un único artefacto sin separación interna. Propia de sistemas embebidos y de las primeras generaciones de software.

### 4.3 Client-Server (two-tier)

La separación más antigua y todavía vigente: un cliente que presenta y un servidor que procesa y persiste. Angular + Spring Boot es, en su forma más simple, exactamente esto.

---

## 5. Arquitecturas monolíticas

### 5.1 Arquitectura en capas (Layered / N-tier)

**Fuente:** POSA1 (Buschmann et al., 1996), patrón *Layers*, categoría "From Mud to Structure". Formalizada para aplicaciones empresariales en Fowler, *PoEAA* (2002), capítulo 1 "Layering".

**Idea:** descomponer el sistema en grupos de subtareas, cada grupo en un nivel de abstracción. Las dependencias fluyen en una sola dirección, hacia abajo.

**Variante estricta vs. relajada:** en la estricta, la capa *i* solo puede usar la capa *i+1*. En la relajada, puede usar cualquier capa inferior. Palermo señaló que Fowler prefiere la relajada.

```
┌──────────────────────────────┐
│ Presentación  (controllers)  │
├──────────────────────────────┤
│ Negocio       (services)     │
├──────────────────────────────┤
│ Persistencia  (repositories) │
├──────────────────────────────┤
│ Base de datos                │
└──────────────────────────────┘
```

**Estructura Spring Boot (package-by-layer):**

```
src/main/java/com/acme/app/
├── AppApplication.java
├── config/
│   ├── SecurityConfig.java
│   ├── OpenApiConfig.java
│   └── HttpClientConfig.java
├── controller/
│   ├── OrderController.java
│   └── advice/GlobalExceptionHandler.java
├── dto/
│   ├── request/CreateOrderRequest.java
│   └── response/OrderResponse.java
├── service/
│   ├── OrderService.java
│   └── impl/OrderServiceImpl.java
├── repository/
│   └── OrderRepository.java
├── entity/
│   └── OrderEntity.java
├── mapper/
│   └── OrderMapper.java
├── client/
│   └── InventoryClient.java
└── exception/
    ├── OrderNotFoundException.java
    └── InsufficientStockException.java
```

**Cuándo usarla:** la mayoría de APIs y microservicios corporativos. Es el estilo que todo el mundo entiende, Spring no ofrece resistencia y el coste de arranque es mínimo. Richards y Ford la recomiendan como punto de partida para aplicaciones pequeñas y medianas y para equipos sin arquitecto dedicado.

**Lo que vende:**
- La capa de negocio depende de clases concretas de infraestructura (`JpaRepository`, cliente HTTP). Probar una regla exige mockear infraestructura.
- Las entidades JPA se usan como modelo de dominio → modelo anémico (ver doc 2, antipatrones).
- *Sinkhole antipattern*: peticiones que atraviesan todas las capas sin que ninguna aporte lógica. Richards estima que si más del 20 % de las peticiones son "pass-through", el estilo está mal elegido.
- No hay frontera entre funcionalidades: añadir "usuarios" significa tocar cinco paquetes y ninguno queda cohesionado.

> **Dato importante y poco conocido:** la documentación oficial de Spring Boot **no recomienda package-by-layer**. En *Structuring Your Code* el ejemplo canónico es package-by-feature (`customer/` y `order/`, cada uno con su `Controller`, `Service`, `Repository` y entidad dentro), y remite a Spring Modulith para estructura por dominios. El package-by-layer es una costumbre de la industria, no una recomendación del framework.

### 5.2 Package-by-feature (estructura recomendada por Spring)

```
com/acme/app/
├── AppApplication.java          ← en el paquete raíz, por el component scan
├── customer/
│   ├── Customer.java
│   ├── CustomerController.java
│   ├── CustomerService.java
│   └── CustomerRepository.java
└── order/
    ├── Order.java
    ├── OrderController.java
    ├── OrderService.java
    └── OrderRepository.java
```

Ventaja inmediata: todo lo que cambia junto vive junto, y puedes usar visibilidad de paquete (`package-private`) para que `OrderRepository` no sea accesible desde `customer`. En package-by-layer todo tiene que ser `public` y la encapsulación desaparece.

La clase `@SpringBootApplication` debe estar en el paquete raíz porque define implícitamente el paquete base de búsqueda para `@ComponentScan`, `@EntityScan` y `@ConfigurationPropertiesScan`.

### 5.3 Pipeline (Pipes and Filters)

**Fuente:** POSA1; Richards & Ford cap. 11.

Flujo unidireccional de datos a través de filtros independientes conectados por tuberías. Cuatro tipos de filtro: *producer*, *transformer*, *tester*, *consumer*.

En el mundo Java esto es **Apache Camel**, **Spring Batch** y los pipelines de Spring Integration. Si trabajas con ETL, integración de sistemas o procesamiento por lotes, este es tu estilo, no capas.

### 5.4 Microkernel (Plug-in)

**Fuente:** POSA1, categoría "Adaptable Systems"; POSA4 lo reclasifica en "functional variation".

Un núcleo mínimo más módulos enchufables. Separa lo esencial de lo específico del cliente. El núcleo es el socket donde se enchufan las extensiones.

Ejemplos reales: Eclipse, IntelliJ, navegadores, Jenkins, el propio sistema de *auto-configuration* de Spring Boot.

```
                ┌─────────────┐
   plugin A ────┤             ├──── plugin C
                │  CORE       │
   plugin B ────┤  SYSTEM     ├──── plugin D
                └─────────────┘
```

**Este estilo es directamente relevante para un generador de proyectos**: el núcleo orquesta la generación, y cada tipo de artefacto (entidad, controlador, test, `pom.xml`) es un plug-in que implementa un contrato común.

### 5.5 Monolito modular (Modular Monolith)

El camino medio que ha ganado tracción desde ~2020: **un solo artefacto desplegable, con fronteras internas tan estrictas como las de un microservicio.**

En el ecosistema Spring esto tiene herramienta oficial: **Spring Modulith** (`org.springframework.modulith`, versión 2.1.x), descrito por el propio equipo de Spring como *"an opinionated toolkit to build domain-driven, modular applications with Spring Boot"*.

Qué aporta concretamente:

| Capacidad | API |
|---|---|
| Declarar módulos | `@ApplicationModule` sobre `package-info.java` |
| Verificar la estructura en test | `ApplicationModules.of(App.class).verify()` |
| Test de módulo aislado | `@ApplicationModuleTest` |
| Documentación automática | `Documenter` → snippets Asciidoc + C4 (usa Structurizr) |
| Eventos de dominio fiables | *Event Publication Registry* + `@EnablePersistentDomainEvents` |
| Patrón Outbox | externalización de eventos a Kafka/RabbitMQ en la misma transacción |
| Observabilidad por módulo | endpoint `/actuator/modulith` |

```
com/acme/shop/
├── ShopApplication.java
├── order/                    ← módulo
│   ├── package-info.java       @ApplicationModule(allowedDependencies = "inventory::api")
│   ├── Order.java              package-private
│   ├── OrderService.java       package-private
│   └── api/                    ← lo único público del módulo
│       ├── OrderApi.java
│       └── OrderCompleted.java   ← domain event (record)
├── inventory/
│   ├── package-info.java
│   └── api/
└── notification/
    ├── package-info.java
    └── OrderCompletedListener.java
```

**La observación que importa:** un monolito modular bien hecho es fácil de extraer a microservicios porque las fronteras ya están limpias. Un *big ball of mud* es casi imposible de extraer. Si no estás seguro de necesitar microservicios, empieza modular y extrae cuando tengas la evidencia.

---

## 6. Arquitecturas centradas en el dominio

Las cuatro que siguen comparten **una sola idea**: invertir la dirección de las dependencias para que el dominio no dependa de nada. Difieren en terminología y granularidad.

### 6.1 Hexagonal (Ports & Adapters) — Cockburn, 2005

**Fuente primaria:** Alistair Cockburn, artículo publicado el 5 de septiembre de 2005. En 2015 se añadieron las nociones de adaptadores *driving* y *driven* y la convención de nombrar interfaces como `for_doing_something`. El propio Cockburn aclara que "Hexagonal Architecture" fue un nombre provisional y que el nombre correcto es **Ports & Adapters**: *"porque realmente hay puertos y realmente hay adaptadores, y tu arquitectura los mostrará"*.

**Objetivo, en una frase del autor:** permitir que una aplicación sea operada igualmente por usuarios, programas, pruebas automatizadas o scripts por lotes, y que pueda desarrollarse y probarse de forma aislada de sus dispositivos y bases de datos finales.

**Elementos (según la exposición canónica de Juan Manuel Garrido de Paz):**

| Elemento | Definición |
|---|---|
| **Hexágono** | La aplicación. Contiene la lógica de negocio sin referencias a tecnología. |
| **Actor driver / primario** | Inicia la interacción. Es un *usuario* de la aplicación. |
| **Actor driven / secundario** | La aplicación inicia la interacción. Dos subtipos: **repository** (la app también lee de él) y **recipient** (la app solo envía y olvida). |
| **Puerto driver** | Interfaz que ofrece funcionalidad a los drivers. Es **la API** de la aplicación. Frontera de casos de uso. |
| **Puerto driven** | Interfaz que la aplicación *necesita*. Es **la SPI** requerida por la aplicación. |
| **Adaptador driver** | *Usa* un puerto driver. Convierte una petición tecnológica en una petición agnóstica. |
| **Adaptador driven** | *Implementa* un puerto driven. Convierte métodos agnósticos en llamadas tecnológicas. |
| **Composition Root** | Arranca el sistema: elige qué adaptador se conecta a cada puerto. Martin lo llama *Main Component*. |

**Dos reglas que casi todos los tutoriales violan:**

1. **Los puertos pertenecen a la aplicación.** El flujo correcto es `Actor → Adapter → (Port) Hexágono`, **nunca** `Actor → Port → Adapter → Hexágono`. El adaptador es el intermediario entre el actor y el puerto, no al revés.
2. **El patrón no dice nada sobre capas.** Garrido de Paz es explícito: *"el patrón no dice nada sobre capas... no hay capas en ninguna parte"*. Dentro del hexágono puedes tener capas, componentes por feature, DDD táctico, CRUD puro o incluso espagueti. Es tu decisión.

**Cómo nombrar los puertos (convención del autor):** usa un verbo en gerundio y di *"este puerto es para …"*.
- Driver: *"for adding products to the shopping cart"* → `ForAddingProductsToCart`
- Driven repository: *"for obtaining information about orders"* → `ForObtainingOrders`
- Driven recipient: *"for sending notifications"* → `ForSendingNotifications`

En la práctica Java/Spring la convención dominante es más pragmática: `CreateOrderUseCase` (in) y `OrderRepositoryPort` / `NotificationPort` (out). Ambas son válidas; lo importante es que el nombre describa la *intención*, no la tecnología.

**El patrón que lo sostiene — Configurable Dependency:** nombre acuñado por Gerard Meszaros y preferido por Cockburn sobre "Dependency Injection" (que nombra la acción, no la propiedad) y sobre "Inversion of Control" (que es una doble negación). La asimetría clave:

- **Lado driver:** el adaptador tiene la dependencia configurable sobre el puerto. La aplicación *no sabe* quién la está conduciendo.
- **Lado driven:** la aplicación tiene la dependencia configurable sobre el puerto. La aplicación *sí sabe* con quién habla, porque ella inicia la conversación.

**Varios adaptadores driver sobre el mismo puerto.** Un caso de uso puede tener más de un adaptador de entrada, uno por protocolo: un `@RestController` que recibe JSON y un `@Endpoint` de Spring Web Services que recibe sobres SOAP en XML. Los dos traducen su petición y llaman al mismo puerto; el hexágono no sabe cuál lo condujo, y ni JAXB ni Spring Web Services entran al núcleo. En la estructura de abajo irían en `adapter/in/web/` y `adapter/in/soap/`. Ver [REST y SOAP en el mismo proyecto](rest-y-soap.md#5-rest-y-soap-en-el-mismo-proyecto).

**Estructura de paquetes (siguiendo a Hombergs, *Get Your Hands Dirty on Clean Architecture*, 2ª ed., Packt 2023 — el libro de referencia en Java para esto):**

```
com/acme/app/
├── AppApplication.java
├── account/                             ← módulo = caso de uso de negocio
│   ├── domain/
│   │   ├── Account.java                 ← POJO puro, cero anotaciones
│   │   ├── Activity.java
│   │   ├── AccountId.java               ← value object
│   │   └── Money.java
│   ├── application/
│   │   ├── port/
│   │   │   ├── in/
│   │   │   │   ├── SendMoneyUseCase.java
│   │   │   │   └── SendMoneyCommand.java
│   │   │   └── out/
│   │   │       ├── LoadAccountPort.java
│   │   │       ├── UpdateAccountStatePort.java
│   │   │       └── NotificationPort.java
│   │   └── service/
│   │       └── SendMoneyService.java    ← implementa el use case
│   └── adapter/
│       ├── in/
│       │   ├── web/
│       │   │   ├── SendMoneyController.java
│       │   │   └── dto/
│       │   ├── soap/
│       │   │   └── SendMoneyEndpoint.java   ← mismo puerto, mensajes SOAP (XML)
│       │   └── messaging/
│       └── out/
│           ├── persistence/
│           │   ├── AccountPersistenceAdapter.java
│           │   ├── AccountJpaEntity.java
│           │   ├── SpringDataAccountRepository.java
│           │   └── AccountMapper.java
│           └── notification/
│               └── EmailNotificationAdapter.java
└── common/
```

El criterio de Hombergs: *"encontrar un elemento de la arquitectura en el código debe ser cuestión de navegar hacia abajo por la estructura de paquetes siguiendo los nombres de las cajas del diagrama"*. Si tu diagrama tiene una caja llamada "puerto de salida de persistencia", debe haber un paquete que se llame así.

**El caso de uso, completo:**

```java
// application/port/in/SendMoneyUseCase.java
public interface SendMoneyUseCase {
    boolean sendMoney(SendMoneyCommand command);
}

public record SendMoneyCommand(
        AccountId sourceAccountId,
        AccountId targetAccountId,
        Money money) {
    public SendMoneyCommand {
        Objects.requireNonNull(sourceAccountId);
        Objects.requireNonNull(targetAccountId);
        if (!money.isPositive()) {
            throw new IllegalArgumentException("amount must be positive");
        }
    }
}

// application/port/out/LoadAccountPort.java  ← la define la aplicación, en su propio lenguaje
public interface LoadAccountPort {
    Account loadAccount(AccountId accountId, LocalDateTime baselineDate);
}

// application/service/SendMoneyService.java
@Service
@RequiredArgsConstructor
class SendMoneyService implements SendMoneyUseCase {

    private final LoadAccountPort loadAccount;
    private final UpdateAccountStatePort updateAccountState;
    private final AccountLock accountLock;

    @Override
    @Transactional
    public boolean sendMoney(SendMoneyCommand command) {
        LocalDateTime baseline = LocalDateTime.now().minusDays(10);

        Account source = loadAccount.loadAccount(command.sourceAccountId(), baseline);
        Account target = loadAccount.loadAccount(command.targetAccountId(), baseline);

        accountLock.lockAccount(source.id());
        if (!source.withdraw(command.money(), target.id())) {
            accountLock.releaseAccount(source.id());
            return false;
        }

        accountLock.lockAccount(target.id());
        target.deposit(command.money(), source.id());

        updateAccountState.update(source);
        updateAccountState.update(target);

        accountLock.releaseAccount(source.id());
        accountLock.releaseAccount(target.id());
        return true;
    }
}
```

```java
// adapter/out/persistence/AccountPersistenceAdapter.java  ← aquí, y solo aquí, vive JPA
@Component
@RequiredArgsConstructor
class AccountPersistenceAdapter implements LoadAccountPort, UpdateAccountStatePort {

    private final SpringDataAccountRepository accountRepository;
    private final SpringDataActivityRepository activityRepository;
    private final AccountMapper mapper;

    @Override
    public Account loadAccount(AccountId accountId, LocalDateTime baselineDate) {
        AccountJpaEntity account = accountRepository.findById(accountId.value())
                .orElseThrow(EntityNotFoundException::new);
        List<ActivityJpaEntity> activities =
                activityRepository.findByOwnerSince(accountId.value(), baselineDate);
        return mapper.mapToDomainEntity(account, activities, /* balances */);
    }

    @Override
    public void update(Account account) {
        account.activityWindow().newActivities()
               .forEach(a -> activityRepository.save(mapper.mapToJpaEntity(a)));
    }
}
```

**Pros (según la exposición canónica):** testabilidad (la aplicación se prueba aislada con adaptadores de test y mocks), mantenibilidad (es fácil localizar qué tocar), flexibilidad (cambiar de tecnología es cambiar un adaptador, a veces solo un fichero de configuración), inmunidad a la evolución tecnológica, y posibilidad de **aplazar decisiones técnicas** (empiezas por el negocio y eliges la base de datos después).

**Contras, sin maquillaje:**
- **Complejidad.** Muchos módulos y dependencias explícitas. Como mínimo: un módulo para el hexágono, uno por adaptador y uno de arranque.
- **Rendimiento del build.** Con muchos adaptadores, compilar + testear + ensamblar se vuelve lento.
- **Indirección y mapeos.** Llamadas extra y conversión entre objetos de dominio y objetos del mundo exterior. En la práctica son **tres modelos** (dominio, JPA, DTO) y **dos mapeos**.

**Cuándo aplicarla:** la respuesta canónica es "depende", con estas guías:
- Proyectos **pequeños**: "la cura es peor que la enfermedad".
- Proyectos **medianos/grandes de ciclo de vida largo**, con muchas modificaciones previstas: vale la pena a largo plazo.
- Incluso si sabes que la tecnología no va a cambiar, sigue siendo útil para tener adaptadores mock cuando los servicios reales no están disponibles, o adaptadores distintos por entorno.

**Orden de implementación recomendado por el autor:**
1. Adaptadores de test (driver) + mocks (driven) → el hexágono queda completo y testeable en aislamiento.
2. Adaptadores reales driver + mocks driven → pruebas de los adaptadores de entrada.
3. Adaptadores de test driver + adaptadores reales driven → pruebas de los adaptadores de salida.
4. Reales en ambos lados → end-to-end.

### 6.2 Onion — Palermo, 2008

**Fuente:** Jeffrey Palermo, serie de cuatro artículos (partes 1–3 en 2008; parte 4 "After Four Years" en 2013).

**Los cuatro principios del autor:**
1. La aplicación se construye alrededor de un modelo de objetos independiente.
2. Las capas internas definen interfaces; las externas las implementan.
3. La dirección del acoplamiento va hacia el centro.
4. Todo el código del núcleo puede compilarse y ejecutarse separado de la infraestructura.

Respecto a hexagonal, Onion aporta **anillos nombrados dentro del núcleo**, tomados de DDD:

```
        ┌─────────────────────────────────────┐
        │  UI / Infrastructure / Tests        │  ← cambia a menudo
        │  ┌───────────────────────────────┐  │
        │  │  Application Services         │  │
        │  │  ┌─────────────────────────┐  │  │
        │  │  │  Domain Services        │  │  │
        │  │  │  ┌───────────────────┐  │  │  │
        │  │  │  │  Domain Model     │  │  │  │  ← el centro
        │  │  │  └───────────────────┘  │  │  │
        │  │  └─────────────────────────┘  │  │
        │  └───────────────────────────────┘  │
        └─────────────────────────────────────┘
```

Palermo fue explícito sobre el alcance: **no es apropiada para sitios web pequeños**; es apropiada para aplicaciones de negocio de larga vida y para aplicaciones con comportamiento complejo.

### 6.3 Clean Architecture — Martin, 2012

**Fuente:** entrada de blog *The Clean Architecture* del 13 de agosto de 2012; desarrollada en el libro *Clean Architecture: A Craftsman's Guide to Software Structure and Design* (Prentice Hall, 2017), capítulo 22.

**La Regla de Dependencia**, única regla fija:

> Las dependencias del código fuente solo pueden apuntar hacia adentro. Nada en un círculo interior puede saber absolutamente nada sobre algo en un círculo exterior.

Los cuatro círculos (Entities → Use Cases → Interface Adapters → Frameworks & Drivers) son **un esquema, no una regla**: el propio Martin dice que puedes necesitar más de cuatro. Lo único inamovible es la dirección.

Su frase sobre el propósito: *"el objetivo de la arquitectura de software es minimizar los recursos humanos necesarios para construir y mantener el sistema requerido"*.

**Cómo se cruza la frontera hacia afuera:** mediante el *Dependency Inversion Principle*. Cuando un caso de uso necesita llamar a algo externo, llama a una interfaz que él mismo define, y el círculo externo la implementa.

### 6.4 Las tres, lado a lado

| | Hexagonal (2005) | Onion (2008) | Clean (2012) |
|---|---|---|---|
| **Autor** | Alistair Cockburn | Jeffrey Palermo | Robert C. Martin |
| **Metáfora** | Hexágono con puertos | Anillos concéntricos | Círculos concéntricos |
| **Nombre real** | Ports & Adapters | Onion | Clean |
| **Qué nombra** | Puertos y adaptadores | Anillos del núcleo | La Regla de Dependencia |
| **Habla de capas** | **No** | Sí, anillos | Sí, círculos |
| **Simetría entrada/salida** | Explícita (driver/driven) | Implícita | Implícita |

**Veredicto práctico:** son la misma idea con tres vocabularios. Elige uno, documenta cuál, y sé consistente. Mezclar términos ("puerto de la capa de aplicación del anillo de dominio") es la forma más rápida de que nadie entienda el código.

### 6.5 Domain-Driven Design (DDD)

DDD no es una arquitectura; es un **enfoque de diseño** que encaja dentro de cualquiera de las anteriores. Fuente: Eric Evans, *Domain-Driven Design* (2003, "libro azul"); Vaughn Vernon, *Implementing DDD* (2013, "libro rojo") y *DDD Distilled* (2016).

**Diseño estratégico** (decide fronteras de sistema):
- **Ubiquitous Language** — un vocabulario compartido entre negocio y código.
- **Bounded Context** — frontera donde un término significa una sola cosa. *Esta es la unidad de modularización*: un bounded context ≈ un módulo de Spring Modulith ≈ un microservicio candidato.
- **Context Map** — relaciones entre contextos: Shared Kernel, Customer/Supplier, Conformist, Anticorruption Layer, Open Host Service, Published Language.

**Diseño táctico** (decide estructuras dentro del contexto):
- **Entity** — identidad propia que persiste en el tiempo.
- **Value Object** — definido por sus atributos, inmutable. En Java moderno: `record`.
- **Aggregate** / **Aggregate Root** — grupo de objetos tratado como unidad de consistencia transaccional. Regla: **una transacción modifica un solo agregado**.
- **Repository** — colección de agregados. Uno por agregado raíz, no uno por tabla.
- **Domain Service** — lógica que no pertenece naturalmente a ninguna entidad.
- **Domain Event** — algo relevante que ocurrió, en pasado: `OrderConfirmed`.
- **Factory** — creación compleja de agregados.

```java
// Value object como record (Java 17+)
public record Money(BigDecimal amount, Currency currency) {
    public static final Money ZERO = new Money(BigDecimal.ZERO, Currency.getInstance("COP"));

    public Money {
        Objects.requireNonNull(amount);
        Objects.requireNonNull(currency);
    }

    public Money add(Money other) {
        requireSameCurrency(other);
        return new Money(amount.add(other.amount), currency);
    }

    public boolean isPositive() {
        return amount.compareTo(BigDecimal.ZERO) > 0;
    }

    private void requireSameCurrency(Money other) {
        if (!currency.equals(other.currency)) {
            throw new CurrencyMismatchException(currency, other.currency);
        }
    }
}

// Estados como sealed interface (Java 17+) — alternativa expresiva al enum
public sealed interface OrderState
        permits Draft, Confirmed, Shipped, Cancelled {}
```

### 6.6 Vertical Slice Architecture

**Fuente:** Jimmy Bogard (autor de MediatR y AutoMapper), ~2018.

**La frase que la resume:** *minimizar el acoplamiento entre funcionalidades no relacionadas y maximizar el acoplamiento dentro de una misma funcionalidad.*

En lugar de cortar horizontalmente (capas), corta verticalmente: cada *slice* contiene todo lo que una funcionalidad necesita — endpoint, validación, lógica, acceso a datos — en una carpeta.

```
com/acme/app/features/
├── createorder/
│   ├── CreateOrderEndpoint.java
│   ├── CreateOrderCommand.java
│   ├── CreateOrderHandler.java
│   ├── CreateOrderValidator.java
│   └── CreateOrderResponse.java
├── getorderbyid/
│   ├── GetOrderByIdEndpoint.java
│   ├── GetOrderByIdQuery.java
│   └── GetOrderByIdHandler.java
└── cancelorder/
    └── ...
```

**La libertad que concede, en palabras de Bogard:** *"cada slice decide por sí mismo cómo manejar su petición. Un slice puede usar CQRS, otro un transaction script, otro puede ir directo a la base de datos."* Una consulta de lectura puede usar SQL directo mientras una escritura compleja usa un agregado DDD.

**Patrón asociado: REPR** (Request–EndPoint–Response).

**Contras:** riesgo de duplicar utilidades entre slices; exige disciplina para no crear dependencias entre slices; en proyectos pequeños la ganancia no compensa.

**Nota para el frontend:** el equivalente en frontend se llama *Package by Feature* y es el enfoque dominante. Volveremos a esto en la sección de Angular.

### 6.7 CQRS y Event Sourcing

**CQRS** (Command Query Responsibility Segregation): separar el modelo de escritura del de lectura. Origen en Bertrand Meyer (CQS a nivel de método), elevado a nivel arquitectónico por Greg Young.

```
                   ┌──────────────┐
   Command ───────▶│ Write Model  │───▶ Event Store / BD transaccional
                   └──────────────┘             │
                                                │ proyección
                                                ▼
   Query   ◀───────┌──────────────┐◀─── Read Model (vista materializada)
                   └──────────────┘
```

Chris Richardson lo cataloga como patrón de microservicios: *implementar consultas manteniendo una o más vistas materializadas que puedan consultarse eficientemente*.

**Cuándo:** desequilibrio fuerte entre lecturas y escrituras; consultas que cruzan varios agregados o servicios; necesidad de modelos de lectura distintos por cliente.

**Cuándo NO:** un CRUD. CQRS sobre un CRUD duplica el trabajo sin ganancia.

**Event Sourcing:** persistir el agregado como una secuencia de eventos en vez de como estado actual. Da auditoría total y capacidad de "viajar en el tiempo", a cambio de complejidad alta en versionado de eventos y consultas. Richardson lo lista como patrón distinto de CQRS: se usan juntos a menudo, pero son independientes.

---

## 7. Arquitecturas distribuidas

### 7.1 La taxonomía de Richards & Ford

Los estilos distribuidos, ordenados de menor a mayor granularidad:

| Estilo | Granularidad | Base de datos | Cuándo |
|---|---|---|---|
| **Service-Based** | Pocos servicios de dominio gruesos | Normalmente compartida | El punto dulce: beneficios de distribución sin dolor de microservicios |
| **Event-Driven** | Procesadores de eventos | Varía | Alta escalabilidad, asincronía, reacción a eventos |
| **Space-Based** | Unidades de procesamiento + grid de memoria | Replicada en memoria | Picos extremos y elásticos (ticketing, subastas) |
| **SOA orquestada** | Servicios de negocio/empresa/aplicación/infra + motor de orquestación | Compartida | Histórico; integración de grandes empresas heterogéneas |
| **Microservicios** | Un servicio por capacidad de negocio | **Una por servicio** | Despliegue independiente real, escalado selectivo |

**Service-Based es el estilo más infravalorado.** Entre 4 y 12 servicios de dominio, base de datos compartida, sin la complejidad de sagas ni consistencia eventual. Para la mayoría de las empresas colombianas de tamaño medio es mejor elección que microservicios.

### 7.2 Las falacias de la computación distribuida

Richards y Ford abren la sección distribuida con ellas porque todo el dolor de microservicios sale de ignorarlas:

1. La red es fiable.
2. La latencia es cero.
3. El ancho de banda es infinito.
4. La red es segura.
5. La topología no cambia.
6. Hay un solo administrador.
7. El coste de transporte es cero.
8. La red es homogénea.

### 7.3 Microservicios

**Fuente:** James Lewis y Martin Fowler (2014); Chris Richardson, *Microservices Patterns* (Manning, 2018; 2ª ed. en MEAP), y el catálogo vivo en `microservices.io` — **44 patrones** organizados como *pattern language*.

Las categorías del lenguaje de patrones:

| Categoría | Patrones clave |
|---|---|
| **Descomposición** | Decompose by business capability, Decompose by subdomain, Strangler Fig |
| **Datos** | Database per Service, Shared Database, **Saga**, **CQRS**, Domain Event, Event Sourcing |
| **Consultas** | **API Composition**, CQRS |
| **Transacciones** | **Transactional Outbox**, Transaction Log Tailing, Polling Publisher |
| **API externa** | **API Gateway**, Backends for Frontends (BFF) |
| **Descubrimiento** | Client-side discovery, Server-side discovery, Service Registry, Self-registration, 3rd party registration |
| **Fiabilidad** | Circuit Breaker, Bulkhead, Retry, Timeout |
| **Despliegue** | Service per container, Service per host, Sidecar, Service mesh |
| **Observabilidad** | **Health Check API**, Log aggregation, Distributed tracing, Application metrics |
| **Transversal** | Microservice Chassis, Externalized configuration |
| **Testing** | Consumer-driven contract test, Service component test |
| **UI** | Server-side page fragment composition, Client-side UI composition |

**La verdad incómoda sobre Saga:** si tu transacción de negocio cruza servicios, pierdes ACID. Saga es una secuencia de transacciones locales, cada una con su **compensación**. Eso significa que tu lógica de negocio debe contemplar explícitamente "deshacer" cada paso, y que habrá ventanas de inconsistencia visibles para el usuario. Esto es una decisión de *producto*, no solo técnica.

```java
// Saga por coreografía con Spring Modulith (outbox incluido)
@Service
@RequiredArgsConstructor
class OrderService {

    private final OrderRepository orders;
    private final ApplicationEventPublisher events;

    @Transactional
    public OrderId place(PlaceOrderCommand command) {
        Order order = Order.pending(command.customerId(), command.lines());
        orders.save(order);
        // el evento se persiste en la misma transacción (Event Publication Registry)
        events.publishEvent(new OrderPlaced(order.id(), order.total()));
        return order.id();
    }
}

@Component
class PaymentSagaStep {

    @ApplicationModuleListener            // async + transaccional + reintentable
    void on(OrderPlaced event) {
        // ... cobrar; si falla, publicar PaymentFailed → compensación
    }
}
```

### 7.4 Novedades relevantes de Spring Boot 4 / Spring Framework 7

Broadcom liberó **Spring Framework 7.0 y Spring Boot 4.0 en noviembre de 2025**. Lo que cambia para la arquitectura:

| Novedad | Impacto arquitectónico |
|---|---|
| **Modularización del autoconfigure** | Los JAR monolíticos `spring-boot-autoconfigure` y `spring-boot-test-autoconfigure` se sustituyen por módulos por tecnología (`spring-boot-starter-webmvc`, etc.). Dependencias más finas. |
| **Clientes HTTP declarativos** (`@ImportHttpServices`) | Reemplaza el boilerplate de `BeanDefinitionRegistryPostProcessor`; compatible con GraalVM native. Los *adaptadores driven* HTTP se escriben casi solos. |
| **Versionado de API nativo** | `@GetMapping(version = "1.0")` en MVC y WebFlux; estrategias por path, header, query param y media type. |
| **Resiliencia integrada** (`@EnableResilientMethods`, `@Retryable`, `@ConcurrencyLimit`) | Patrones de fiabilidad sin Resilience4j. |
| **JSpecify** | Anotaciones de nulidad estandarizadas (OpenJDK, Broadcom, Google, JetBrains, Sonar). |
| **Jackson 3** | Fechas en ISO-8601 por defecto, no timestamps numéricos. |
| **Jakarta EE 11, JDK 17 mínimo / JDK 25 recomendado** | |
| **`RestTemplate` deprecado** (marcado `@Deprecated` en 7.1) | Migrar a `RestClient` / clientes HTTP declarativos. |
| **Project Leyden / AOT** | Trabajo movido a tiempo de compilación. |

Decisión de stack que Broadcom plantea explícitamente como dos vías:
- **Framework 6 + Boot 3 + AI 1.1** — estable, maduro, para sistemas en mantenimiento. Boot 3.5 tiene soporte libre hasta junio de 2026 y de pago hasta junio de 2032.
- **Framework 7 + Boot 4 + AI 2.x** — para proyectos nuevos de largo plazo.

---

## 8. Arquitectura en el frontend: Angular

### 8.1 Qué ha cambiado (y por qué tu conocimiento puede estar desactualizado)

La guía oficial de Angular (angular.dev) ha cambiado sustancialmente. Lo vigente:

| Regla oficial | Detalle |
|---|---|
| **Standalone siempre** | Usar componentes standalone en lugar de `NgModule`. **No** poner `standalone: true` en el decorador — es el valor por defecto. |
| **`OnPush` por defecto** | A partir de Angular v22+, `OnPush` es el valor por defecto; **no** declararlo explícitamente. |
| **Señales para el estado** | `signal()`, `computed()`, `linkedSignal()` para estado derivado de varias fuentes reactivas. |
| **`input()` / `output()` / `model()`** | Funciones en lugar de decoradores `@Input` / `@Output`. `model()` para two-way binding. |
| **`inject()`** | En lugar de inyección por constructor. |
| **Control flow nativo** | `@if`, `@for`, `@switch` en lugar de `*ngIf`, `*ngFor`, `*ngSwitch`. |
| **No `CommonModule`** | Importar solo las directivas y pipes que la plantilla usa. |
| **No `ngClass` / `ngStyle`** | Usar bindings `class` y `style`. |
| **No `@HostBinding` / `@HostListener`** | Usar el objeto `host` del decorador. |
| **Signal Forms** | `@angular/forms/signals`, estable en v22+. Si no, Reactive Forms antes que Template-driven. |
| **`@Service`** | Preferido sobre `@Injectable({providedIn:'root'})` para singletons nuevos (v22+). |
| **Nomenclatura de ficheros** | La guía actual elimina los sufijos: `user-profile.ts` en lugar de `user-profile.component.ts`. |
| **Lazy loading** | Obligatorio para rutas de feature. |
| **`NgOptimizedImage`** | Para todas las imágenes estáticas. |

```ts
// Componente Angular moderno (v20+)
import { Component, computed, inject, input, signal } from '@angular/core';

@Component({
  selector: 'app-order-summary',
  templateUrl: './order-summary.html',
  styleUrl: './order-summary.css',
})
export class OrderSummary {
  // input como señal
  readonly orderId = input.required<string>();

  private readonly facade = inject(OrderFacade);

  protected readonly order = this.facade.order;
  protected readonly isEmpty = computed(() => this.order()?.lines.length === 0);
}
```

```html
<section class="summary">
  @if (order(); as current) {
    <h2>{{ current.reference }}</h2>
    @for (line of current.lines; track line.id) {
      <app-order-line [line]="line" />
    } @empty {
      <p>No hay líneas en este pedido.</p>
    }
  } @else {
    <app-spinner />
  }
</section>
```

### 8.2 La estructura: organizar por feature, no por tipo

La guía de estilo oficial pide organizar el proyecto en subdirectorios **basados en las funcionalidades de la aplicación o en temas comunes del código**, con todo el código en `src/` y el bootstrap en `src/main.ts`. Componente, plantilla y estilos van juntos en el mismo directorio.

```
src/
├── main.ts
├── app/
│   ├── app.ts
│   ├── app.routes.ts
│   ├── core/                      ← singletons de aplicación
│   │   ├── auth/
│   │   ├── interceptors/
│   │   └── guards/
│   ├── shared/                    ← componentes y utilidades reutilizables
│   │   ├── ui/
│   │   └── util/
│   └── features/
│       ├── orders/
│       │   ├── orders.routes.ts
│       │   ├── data-access/
│       │   │   ├── order-api.ts        ← HttpClient
│       │   │   ├── order-store.ts      ← signalStore
│       │   │   └── order-facade.ts     ← fachada
│       │   ├── feature-list/
│       │   │   ├── order-list.ts
│       │   │   └── order-list.html
│       │   ├── feature-detail/
│       │   └── ui/                     ← componentes presentacionales
│       │       └── order-line.ts
│       └── customers/
└── styles.css
```

### 8.3 La "regla de ámbito" (scope rule)

Regla simple y efectiva para decidir dónde vive un componente:

| Uso | Ubicación |
|---|---|
| Lo usa **una** feature | `features/<feature>/ui/` |
| Lo usan **dos o más** features | `shared/ui/` |
| Es un singleton de aplicación | `core/` |

Corolario: no muevas algo a `shared/` "por si acaso". Muévelo cuando aparezca el segundo consumidor.

### 8.4 Angular Modulith con Nx: cuando el proyecto crece

El problema de la estructura por carpetas: **no garantiza nada**. Nada impide que un componente de `shared/ui` importe algo de `features/orders`, y aparezcan dependencias circulares.

Nx resuelve esto con **librerías etiquetadas** y la regla de lint `enforce-module-boundaries`. Dos ejes:

- **Scope** (`scope:orders`, `scope:billing`, `scope:shared`) — frontera vertical, el dominio.
- **Type** (`type:feature`, `type:ui`, `type:data-access`, `type:util`) — frontera horizontal, el propósito.

**Los cuatro tipos de librería:**

| Tipo | Contiene | Puede importar |
|---|---|---|
| `feature` | Componentes inteligentes, rutas, orquestación de página. Es el punto de entrada del dominio. | `feature`*, `ui`, `data-access`, `util` |
| `ui` | Solo componentes presentacionales ("tontos"), sin servicios inyectados | `ui`, `util` |
| `data-access` | Acceso HTTP, interfaces, gestión de estado. **Headless** (sin componentes) | `data-access`, `util` |
| `util` | Funciones puras, helpers, tipos | `util` |

\* Regla habitual más estricta: una librería `feature` **no** importa otra `feature`, nunca.

```
apps/
├── shell/                      ← contenedor de despliegue, delgado
└── admin-portal/
libs/
├── orders/
│   ├── feature-list/
│   ├── feature-detail/
│   ├── data-access/
│   ├── ui/
│   └── util/
├── billing/
│   ├── feature-invoices/
│   └── data-access/
└── shared/
    ├── ui/                     ← design system, SOLO eso
    └── util/
```

```json
// nx.json — la regla que el linter aplica en cada commit
{
  "sourceTag": "type:ui",
  "onlyDependOnLibsWithTags": ["type:ui", "type:util"]
}
```

La frase que resume el valor: *esta estructura no es orden cosmético; hace que el linter atrape cada violación, cada vez.*

**Principios del enfoque:**
1. **Dominio sobre técnica** — organiza por dominios de negocio, no por tipos técnicos.
2. **App shell delgado** — las apps son contenedores de despliegue; la lógica vive en `libs`.
3. **Fronteras explícitas** — proyectos Nx, no solo carpetas.

### 8.5 La simetría con el backend

| Backend (Java/Spring) | Frontend (Angular/Nx) |
|---|---|
| Bounded context | `scope:<dominio>` |
| Módulo de Spring Modulith | Carpeta de dominio en `libs/` |
| Puerto driver (caso de uso) | Fachada (`facade`) |
| Adaptador driven de persistencia | `data-access` (HttpClient + store) |
| Dominio puro | Modelos + lógica en `util`/`data-access` |
| ArchUnit | `enforce-module-boundaries` de Nx |
| `package-private` | Barrel `index.ts` restrictivo |

---

## 9. Cómo elegir: criterios y matriz comparativa

### 9.1 Matriz de atributos

Escala: ★ bajo · ★★ medio · ★★★ alto

| Estilo | Simplicidad | Testabilidad | Desplegabilidad | Escalabilidad | Coste inicial | Tolerancia a fallos |
|---|---|---|---|---|---|---|
| Capas | ★★★ | ★ | ★ | ★ | ★ (bajo) | ★ |
| Package-by-feature | ★★★ | ★★ | ★ | ★ | ★ | ★ |
| Modular monolith | ★★ | ★★ | ★ | ★★ | ★★ | ★ |
| Hexagonal / Clean | ★ | ★★★ | ★ | ★ | ★★★ (alto) | ★ |
| Vertical Slice | ★★ | ★★ | ★ | ★ | ★★ | ★ |
| Microkernel | ★★ | ★★ | ★★ | ★ | ★★ | ★★ |
| Service-Based | ★★ | ★★ | ★★ | ★★ | ★★ | ★★ |
| Event-Driven | ★ | ★★ | ★★★ | ★★★ | ★★★ | ★★★ |
| Microservicios | ★ | ★★ | ★★★ | ★★★ | ★★★ | ★★★ |
| Space-Based | ★ | ★ | ★★ | ★★★ | ★★★ | ★★★ |

### 9.2 Árbol de decisión

```
¿El sistema es esencialmente CRUD sobre tablas?
├── SÍ  → Capas o package-by-feature. No compliques.
└── NO  ↓

¿Hay reglas de negocio reales (invariantes, máquinas de estado, cálculos)?
├── NO  → Capas con transaction scripts bien nombrados.
└── SÍ  ↓

¿Cuántos actores externos hay? (BD, colas, APIs de terceros, ERPs…)
├── 1-2 → Capas + interfaces propias para lo externo. Dominio rico. Suficiente.
└── 3+  ↓

¿Vida esperada del sistema > 3 años y con cambios frecuentes?
├── NO  → Package-by-feature + dominio rico.
└── SÍ  ↓

¿Varios subdominios claramente separables?
├── NO  → Hexagonal / Clean en un solo módulo.
└── SÍ  ↓

¿Necesitas despliegue independiente o escalado selectivo REAL y demostrable?
├── NO  → Monolito modular (Spring Modulith) + hexagonal dentro de cada módulo.
└── SÍ  → Microservicios. Y asume saga, outbox, trazas distribuidas y DevOps.
```

### 9.3 Las tres preguntas que bastan en la práctica

1. **¿Hay reglas de negocio de verdad, o es leer-mapear-guardar?** Si es lo segundo, las arquitecturas centradas en el dominio solo agregan mapeos.
2. **¿Cuántos actores externos?** Un servicio que solo habla con su base de datos no necesita puertos.
3. **¿Cuánto va a vivir?** El coste de hexagonal se paga el mes uno y se cobra el año tres.

---

## 10. Cómo evitar que la arquitectura se erosione

La erosión arquitectónica (*architectural erosion* / *degradation*) es un campo de estudio propio en ingeniería de software, con mapeos sistemáticos publicados en ICSA e ICPC. El consenso: **las convenciones no se sostienen solas; hay que automatizarlas.**

### 10.1 ArchUnit — tests de arquitectura en Java

Librería de TNG Technology. Ejecuta reglas de arquitectura como tests JUnit normales, con API de alto nivel para estilos conocidos.

```java
@AnalyzeClasses(packages = "com.acme.app")
class ArchitectureTest {

    @ArchTest
    static final ArchRule domain_is_framework_free =
        noClasses().that().resideInAPackage("..domain..")
            .should().dependOnClassesThat().resideInAnyPackage(
                "..adapter..",
                "org.springframework..",
                "jakarta.persistence..",
                "tools.jackson..",           // Jackson 3 (Spring Boot 4)
                "com.fasterxml.jackson..");  // Jackson 2 y las anotaciones, que siguen aquí en Jackson 3

    @ArchTest
    static final ArchRule hexagonal_layers =
        onionArchitecture()
            .domainModels("..domain.model..")
            .domainServices("..domain.service..")
            .applicationServices("..application..")
            .adapter("web", "..adapter.in.web..")
            .adapter("persistence", "..adapter.out.persistence..");

    @ArchTest
    static final ArchRule no_cycles =
        slices().matching("com.acme.app.(*)..").should().beFreeOfCycles();

    @ArchTest
    static final ArchRule controllers_do_not_touch_repositories =
        noClasses().that().areAnnotatedWith(RestController.class)
            .should().dependOnClassesThat().areAnnotatedWith(Repository.class);
}
```

### 10.2 jMolecules — hacer explícita la arquitectura en el código

Librería de anotaciones (`org.jmolecules`, v1.9.0) con **cero dependencias en runtime**, que funciona con Spring Boot, Quarkus, Micronaut o Java puro.

Módulos disponibles:

| Artefacto | Anotaciones |
|---|---|
| `jmolecules-ddd` | `@Entity`, `@ValueObject`, `@AggregateRoot`, `@Repository`, `@Service`, `@Factory` |
| `jmolecules-events` | `@DomainEvent`, `@DomainEventHandler` |
| `jmolecules-layered-architecture` | `@DomainLayer`, `@ApplicationLayer`, `@InfrastructureLayer`, `@InterfaceLayer` |
| `jmolecules-onion-architecture` | anillos clásicos y simplificados |
| `jmolecules-hexagonal-architecture` | `@Application`, `@PrimaryPort`, `@SecondaryPort`, `@PrimaryAdapter`, `@SecondaryAdapter` |
| `jmolecules-cqrs-architecture` | `@Command`, `@CommandHandler`, `@CommandDispatcher`, `@QueryModel` |
| `jmolecules-archunit` | reglas ArchUnit listas para verificar todo lo anterior |

```java
// domain/package-info.java
@DomainLayer
package com.acme.app.account.domain;

import org.jmolecules.architecture.layered.DomainLayer;
```

```java
// También por clase
import org.jmolecules.ddd.annotation.AggregateRoot;
import org.jmolecules.architecture.hexagonal.Application;

@AggregateRoot
public class Order { /* ... */ }

@Application
public class PlaceOrderService implements PlaceOrderUseCase { /* ... */ }
```

```xml
<dependency>
  <groupId>org.jmolecules</groupId>
  <artifactId>jmolecules-ddd</artifactId>
  <version>1.9.0</version>
</dependency>
<dependency>
  <groupId>org.jmolecules.integrations</groupId>
  <artifactId>jmolecules-archunit</artifactId>
  <version>1.9.0</version>
  <scope>test</scope>
</dependency>
```

**La ventaja real:** la arquitectura deja de ser un acuerdo verbal y pasa a ser evidencia en el código, verificable en CI/CD, sin revisiones manuales.

### 10.3 Módulos Maven multi-módulo

El compilador es el guardián más estricto. Si el dominio es un módulo que no declara dependencia a Spring, es **imposible** importar `@Entity` ahí:

```
order-service/
├── pom.xml                      <packaging>pom</packaging>
├── order-domain/                sin dependencias (Java puro)
├── order-application/           depende de: domain
├── order-infrastructure/        depende de: application, domain, spring-boot-starter-*
└── order-bootstrap/             depende de todo; contiene @SpringBootApplication
```

Coste: builds más lentos y navegación menos cómoda en el IDE. Es el precio que Garrido de Paz señala como principal desventaja de hexagonal.

### 10.4 Jerarquía de mecanismos de gobierno

De más débil a más fuerte:

1. Documento en Confluence → **no funciona**
2. Convención de nombres de paquete → funciona una semana
3. Visibilidad de paquete (`package-private`) → funciona dentro de un módulo
4. ArchUnit + jMolecules en CI → funciona de verdad
5. Spring Modulith `verify()` → funciona y además documenta
6. Módulos Maven / JPMS → imposible violarlo
7. Repositorios separados (microservicios) → imposible, pero caro

### 10.5 ADRs: documentar la decisión, no el diagrama

ISO/IEC/IEEE 42010:2022 **exige** que las decisiones de arquitectura y su justificación estén documentadas. El formato ligero estándar es el **Architecture Decision Record**:

```markdown
# ADR-0007: Usar arquitectura hexagonal en el módulo de pagos

## Estado
Aceptada — 2026-10-28

## Contexto
El módulo de pagos integra tres pasarelas distintas y se prevé una cuarta.
Las reglas de conciliación cambian por normativa al menos una vez al año.

## Decisión
Adoptar Ports & Adapters en este módulo. El dominio no dependerá de Spring
ni de JPA. Cada pasarela será un adaptador driven de `PaymentGatewayPort`.

## Consecuencias
+ Añadir una pasarela no toca la lógica de conciliación.
+ Las reglas se prueban con JUnit puro, sin contexto de Spring.
− Tres modelos (dominio, JPA, DTO) y dos mapeos. Más código.
− El equipo necesita formación; se agenda sesión el 2026-11-05.

## Alternativas consideradas
- Capas con interfaces propias: menor coste, pero el dominio seguiría
  acoplado a JPA, y las reglas de conciliación son el activo a proteger.
```

---

## 11. Qué dice la evidencia empírica

Esta sección existe porque la literatura de arquitectura está dominada por blogs y opinión. Lo que hay de evidencia revisada por pares es más matizado de lo que sugiere el marketing.

### 11.1 Clean Architecture

Un estudio por encuesta (N = 106 desarrolladores, reclutados vía LinkedIn/GitHub y bola de nieve) encontró **correlaciones positivas significativas entre la adopción de Clean Architecture y la calidad del software percibida (r = 0,428, p < 0,001)**, mapeadas contra atributos de ISO/IEC 25010. Es evidencia de percepción, no de métricas objetivas de producto: hay que leerla como tal.

### 11.2 Patrones de diseño y mantenibilidad: resultados contradictorios

Este es el punto donde la evidencia incomoda:

- **Prechelt, Unger, Tichy, Brössler y Votta (2001)**, *IEEE TSE* 27(12):1134–1144 — experimento controlado comparando mantenimiento de programas con patrones frente a soluciones más simples. Resultados mixtos, no un respaldo limpio a los patrones.
- **Prechelt, Philippsen y Tichy (2002)**, *IEEE TSE* 28(6):595–606 — dos experimentos: **documentar explícitamente los patrones usados mejora el mantenimiento**. La documentación importa tanto como el patrón.
- **Ali y Elish (2013)** — análisis comparativo de 17 estudios empíricos sobre patrones GoF: solo un subconjunto pequeño de patrones y de atributos de calidad muestra efecto consistente.
- **"Do Rules and Patterns Affect Design Maintainability?"** (*Journal of Computer Science and Technology*, Springer) — experimento y réplica: los diagramas **con** reglas y patrones resultaron **más difíciles de entender** y requirieron **más esfuerzo** para modificarse que las versiones sin ellos.
- Varios estudios encuentran que **las clases que participan en patrones de diseño son más propensas al cambio** que las que no — posiblemente por co-ocurrencia con los *code smells* Divergent Change y Shotgun Surgery.
- En contrapartida, un estudio sobre patrones y *code smells* confirma que esas mismas clases tienen **menor propensión y frecuencia de smells**.
- A nivel de patrón individual, cinco muestran asociación significativa con propensión a fallos: **builder, factory method, adapter, composite y decorator**.

### 11.3 Patrones orientados a servicios

Experimento controlado (*PeerJ Computer Science* 213, N = 69 estudiantes de grado) sobre cuatro patrones basados en servicios (Process Abstraction, Service Façade, Decomposed Capability, Event-Driven Messaging): ambos grupos completaron un número similar de tareas en 90 minutos, y **el análisis de métricas estructurales no mostró mejoras decisivas de mantenibilidad** en la versión con patrones.

### 11.4 Patrones de API de microservicios

Experimento controlado (N = 65) sobre seis *Microservice API Patterns*: **cinco de los seis mostraron impacto positivo significativo en la comprensibilidad**, con tamaños de efecto de pequeños a medianos. Pero los autores subrayan que **la familiaridad con el patrón es condición previa**, por la complejidad ligeramente mayor que introducen. Documentación clara y compartir conocimiento son prerrequisitos.

### 11.5 Cómo leer todo esto

Tres conclusiones honestas:

1. **Un patrón o arquitectura aplicado sin que el equipo lo entienda empeora el sistema.** Esto aparece una y otra vez en la evidencia. La formación no es un extra.
2. **La documentación explícita de las decisiones es lo que convierte un patrón en una ventaja.** Es el hallazgo más replicado. Y es exactamente lo que ISO 42010 exige.
3. **La indirección tiene un coste cognitivo real y medible.** Cuando leas "hexagonal mejora la mantenibilidad", traduce: "mejora la mantenibilidad *a largo plazo* para un equipo que domina el estilo, a costa de comprensibilidad inmediata".

> **Nota de 2025–2026:** hay trabajo emergente sobre erosión arquitectónica en código generado por LLM. Un estudio piloto comparativo midió violaciones de la Regla de Dependencia en microservicios sintetizados por distintos modelos bajo instrucciones estrictas de arquitectura hexagonal, y concluye que **sin linting arquitectónico automatizado, usar modelos pequeños para andamiaje acelera la acumulación de deuda técnica estructural**. Si generas código — con un generador propio o con IA — las reglas ArchUnit no son opcionales.

---

## 12. Bibliografía

### Normas

- **ISO/IEC/IEEE 42010:2022** — *Software, systems and enterprise — Architecture description*. 2ª ed., 62 pp., ISO/IEC JTC 1/SC 7. Publicada 2022-11-07. https://www.iso.org/standard/74393.html
- **IEEE Std 1471-2000** — *Recommended Practice for Architectural Description of Software-Intensive Systems*. (Reemplazada.)
- **ISO/IEC 25010** — *Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model*.

### Libros fundacionales

- Buschmann, F., Meunier, R., Rohnert, H., Sommerlad, P., Stal, M. (1996). *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*. Wiley. ISBN 978-0471958697.
- Buschmann, F., Henney, K., Schmidt, D. C. (2007). *POSA Volume 4: A Pattern Language for Distributed Computing*. Wiley. ISBN 978-0470059029.
- Fowler, M. (2002). *Patterns of Enterprise Application Architecture*. Addison-Wesley. ISBN 978-0321127426. Catálogo en línea: https://martinfowler.com/eaaCatalog/
- Evans, E. (2003). *Domain-Driven Design: Tackling Complexity in the Heart of Software*. Addison-Wesley.
- Vernon, V. (2013). *Implementing Domain-Driven Design*. Addison-Wesley.
- Vernon, V. (2016). *Domain-Driven Design Distilled*. Addison-Wesley.
- Martin, R. C. (2017). *Clean Architecture: A Craftsman's Guide to Software Structure and Design*. Prentice Hall. (Cap. 22.)
- Richards, M., Ford, N. (2020, 1ª ed.; 2025, 2ª ed.). *Fundamentals of Software Architecture: An Engineering Approach*. O'Reilly. ISBN 9781492043454 / 9781098175504.
- Richards, M. *Software Architecture Patterns*, 2ª ed. O'Reilly.
- Ford, N., Richards, M., Sadalage, P., Dehghani, Z. *Software Architecture: The Hard Parts*. O'Reilly.
- Richardson, C. (2018). *Microservices Patterns*. Manning. ISBN 9781617294549. (2ª ed. en MEAP.)
- Hombergs, T. (2023). *Get Your Hands Dirty on Clean Architecture*, 2ª ed. Packt. ISBN 9781805128373.
- Bass, L., Clements, P., Kazman, R. *Software Architecture in Practice*. Addison-Wesley / SEI.
- Alur, D., Crupi, J., Malks, D. (2001). *Core J2EE Patterns: Best Practices and Design Strategies*. Prentice Hall. ISBN 9780130648846.

### Artículos y fuentes primarias en línea

- Cockburn, A. (2005). *Hexagonal Architecture / Ports and Adapters*. https://alistair.cockburn.us/hexagonal-architecture/ — y https://alistaircockburn.com/Articles/Hexagonal-Architecture
- Cockburn, A., Garrido de Paz, J. M. *Hexagonal Architecture Explained* (libro).
- Garrido de Paz, J. M. (2018). *Ports and Adapters Pattern (Hexagonal Architecture)*. https://jmgarridopaz.github.io/content/hexagonalarchitecture.html
- Garrido de Paz, J. M. (2022). *Hexagonal Architecture: What is it?* https://jmgarridopaz.github.io/content/whathais.html
- Palermo, J. (2008–2013). *The Onion Architecture*, partes 1–4. https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/
- Martin, R. C. (2012). *The Clean Architecture*. https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html
- Graça, H. *The Software Architecture Chronicles*. https://herbertograca.com/
- Bogard, J. *Vertical Slice Architecture*. https://www.jimmybogard.com/vertical-slice-architecture/
- Richardson, C. *A pattern language for microservices*. https://microservices.io/patterns/
- Microservice API Patterns (MAP). https://www.microservice-api-patterns.org/
- Fowler, M. *AnemicDomainModel*. https://martinfowler.com/bliki/AnemicDomainModel.html
- Fowler, M. *Richardson Maturity Model*. https://martinfowler.com/articles/richardsonMaturityModel.html
- Fielding, R. T. (2000). *Architectural Styles and the Design of Network-based Software Architectures*. Tesis doctoral, UC Irvine.
- arc42 patterns — Hexagonal. https://patterns.arc42.org/patterns/hexagonal/

### Documentación oficial

- Spring Boot Reference — *Structuring Your Code*. https://docs.spring.io/spring-boot/reference/using/structuring-your-code.html
- Spring Modulith Reference. https://docs.spring.io/spring-modulith/reference/ — https://spring.io/projects/spring-modulith
- Angular — Style Guide. https://angular.dev/style-guide
- Angular — Essentials (components, signals, templates, DI). https://angular.dev/essentials/
- Nx — Library types y `enforce-module-boundaries`.
- ArchUnit. https://www.archunit.org/
- jMolecules. https://github.com/xmolecules/jmolecules
- Oracle — *Core J2EE Patterns catalog*. https://www.oracle.com/java/technologies/design-patterns-catalog.html
- InfoQ (2025). *Spring Framework 7 and Spring Boot 4 Deliver API Versioning, Resilience, and Null-Safe Annotations*. https://www.infoq.com/news/2025/11/spring-7-spring-boot-4

### Literatura académica

- Prechelt, L., Unger, B., Tichy, W. F., Brössler, P., Votta, L. G. (2001). *A controlled experiment in maintenance comparing design patterns to simpler solutions*. IEEE TSE 27(12), 1134–1144.
- Prechelt, L., Philippsen, M., Tichy, W. F. (2002). *Two controlled experiments assessing the usefulness of design pattern documentation in program maintenance*. IEEE TSE 28(6), 595–606.
- Ali, M., Elish, M. O. (2013). *A comparative literature survey of design patterns impact on software quality*.
- *Do Rules and Patterns Affect Design Maintainability?* Journal of Computer Science and Technology, Springer. https://link.springer.com/article/10.1007/s11390-009-9222-7
- *On the impact of service-oriented patterns on software evolvability: a controlled experiment and metric-based analysis*. PeerJ Computer Science 213. https://peerj.com/articles/cs-213/
- *How Do Microservice API Patterns Impact Understandability? A Controlled Experiment*. arXiv:2402.13696.
- *Empirical study of the relationship between design patterns and code smells*. PMC7162509.
- *Understanding Software Architecture Erosion: A Systematic Mapping Study*. arXiv:2112.10934.
- *Architectural Degradation: Definition, Motivations, Measurement and Remediation Approaches*. arXiv:2507.14547.
- *A Survey-Based Empirical Evaluation of Clean Architecture: Perceived Effects on Software Quality and Developer Productivity*. Zenodo, https://zenodo.org/records/20676263

### Literatura académica en español

- Jiménez-Torres, V. H., Tello-Borja, W., Ríos-Patiño, J. I. (2014). *Lenguajes de Patrones de Arquitectura de Software: Una Aproximación Al Estado del Arte*. Scientia et Technica, Año XIX, Vol. 19, No. 4. Universidad Tecnológica de Pereira. https://ojs2.utp.edu.co/index.php/revistaciencia/
- Quilindo, L. A., Vega, J. S. (2021). *Especificando una Arquitectura de Software*. Revista TIA (Tecnología, Investigación y Academia), Vol. 10 No. 2, ISSN 2344-8288. Universidad Distrital Francisco José de Caldas, Bogotá.
- *Especificación de la arquitectura de software*. Revista TIA, Vol. 11 No. 2, 2023. Universidad Distrital, Bogotá.
- Vera Vera, J. B. (2023). *Arquitectura de Software con Programación Orientada a Objeto*. Polo del Conocimiento, Vol. 8 No. 12, ISSN 2550-682X.
- Calle Gallego, J. M. (2016). *Identificación de patrones de diseño para software científico a partir de esquemas preconceptuales*. Tesis, Universidad Nacional de Colombia, Facultad de Minas, Medellín.
- REICIS — *Revista Española de Innovación, Calidad e Ingeniería del Software*. ISSN 1885-4486. ATI. https://www.ati.es/reicis


