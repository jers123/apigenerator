# Java 17, 21, 25 y 27: características, ejemplos y comparativo

<!-- resumen: Características de Java 17, 21, 25 y 27 con ejemplos, su comparación y lo que usa el generador según la versión elegida. -->
<!-- categoría: Java -->

> Documento de referencia en español. Fuentes principales: OpenJDK (JEPs) y la documentación oficial de Oracle (release notes y guías de migración). Fecha de corte: diciembre de 2026.
> Otros documentos: [01-arquitecturas-de-software.md](01-arquitecturas-de-software.md), [02-patrones-de-diseno.md](02-patrones-de-diseno.md), [03-combinaciones-arquitectura-patrones.md](03-combinaciones-arquitectura-patrones.md) y [tipos-datos-sql-java.md](tipos-datos-sql-java.md).

---

## Índice

1. [Conceptos previos](#1-conceptos-previos)
2. [Java 17 (LTS)](#2-java-17-lts--septiembre-2021)
3. [Java 21 (LTS)](#3-java-21-lts--septiembre-2023)
4. [Java 25 (LTS)](#4-java-25-lts--septiembre-2025)
5. [Java 27 (no LTS)](#5-java-27-no-lts--septiembre-2026)
6. [Comparativo entre versiones](#6-comparativo-entre-versiones)
7. [Recomendaciones de migración](#7-recomendaciones-de-migración)
8. [Qué usa el generador según la versión](#8-qué-usa-el-generador-según-la-versión)
9. [Referencias](#9-referencias)

---

## 1. Conceptos previos

| Término | Significado |
|---|---|
| **JEP** (JDK Enhancement Proposal) | Propuesta formal de mejora del JDK. Cada característica importante tiene un número de JEP. |
| **LTS** (Long-Term Support) | Versión con soporte extendido (años). 17, 21 y 25 son LTS; 27 no lo es. |
| **Preview** | Funcionalidad completa pero no definitiva. Requiere `--enable-preview` al compilar y ejecutar; puede cambiar o desaparecer. |
| **Incubator** | API experimental en un módulo `jdk.incubator.*`. Requiere `--add-modules`. |
| **Final / estándar** | Funcionalidad definitiva, usable sin flags. |

Cadencia: desde Java 10 sale una versión cada seis meses (marzo y septiembre). Las LTS salen cada dos años (17 → 21 → 25 → 29 previsto).

Cómo usar una característica en preview:

```bash
javac --release 27 --enable-preview Main.java
java --enable-preview Main
# o ejecutando directamente el código fuente:
java --enable-preview Main.java
```

---

## 2. Java 17 (LTS) — septiembre 2021

Java 17 consolida lo que se fue terminando entre las versiones 12 y 17. Es la **línea base mínima de Spring Boot 3 y de Spring Boot 4**.

### 2.1 Lenguaje

#### Records (JEP 395, final en 16)
Clases inmutables portadoras de datos. El compilador genera el constructor, los accesores, `equals`, `hashCode` y `toString`.

```java
public record Cliente(String nombre, String email) {
    // constructor compacto para validar
    public Cliente {
        if (email == null || !email.contains("@")) {
            throw new IllegalArgumentException("Email inválido");
        }
    }
}

var c = new Cliente("Julián", "julian@correo.com");
System.out.println(c.nombre()); // accesor sin "get"
```

#### Clases selladas (JEP 409, final en 17)
Restringen qué clases pueden extender o implementar un tipo.

```java
public sealed interface Figura permits Circulo, Cuadrado, Rectangulo {}

public record Circulo(double radio) implements Figura {}
public record Cuadrado(double lado) implements Figura {}

public non-sealed class Rectangulo implements Figura { // abierta a extensión
    private final double ancho;
    private final double alto;

    public Rectangulo(double ancho, double alto) {
        this.ancho = ancho;
        this.alto = alto;
    }

    public double ancho() { return ancho; }
    public double alto() { return alto; }
}
```

#### Pattern matching para `instanceof` (JEP 394, final en 16)
Evita el cast manual.

```java
// Antes
if (obj instanceof String) {
    String s = (String) obj;
    System.out.println(s.length());
}

// Java 16+
if (obj instanceof String s && !s.isBlank()) {
    System.out.println(s.length());
}
```

#### Switch expressions (JEP 361, final en 14)
`switch` como expresión, con flechas y sin `break`.

```java
int dias = switch (mes) {
    case FEBRERO -> 28;
    case ABRIL, JUNIO, SEPTIEMBRE, NOVIEMBRE -> 30;
    default -> {
        System.out.println("Mes de 31 días");
        yield 31;
    }
};
```

#### Text blocks (JEP 378, final en 15)
Cadenas multilínea.

```java
String sql = """
    SELECT id, nombre
    FROM clientes
    WHERE estado = 'ACTIVO'
    ORDER BY nombre
    """;
```

### 2.2 Librerías y JVM

| Característica | JEP | Versión | Descripción breve |
|---|---|---|---|
| NullPointerException útiles | 358 | 14 | El mensaje indica qué variable era `null`. |
| Generadores pseudoaleatorios mejorados | 356 | 17 | Nueva interfaz `RandomGenerator`. |
| Encapsulamiento fuerte de internos del JDK | 403 | 17 | `--illegal-access` ya no funciona. |
| ZGC y Shenandoah en producción | 377 / 379 | 15 | Recolectores de baja latencia. |
| `jpackage` | 392 | 16 | Empaqueta aplicaciones como instaladores nativos. |
| Sockets de dominio Unix | 380 | 16 | Soporte en `SocketChannel`. |
| Filtros de deserialización por contexto | 415 | 17 | Más seguridad en la deserialización. |
| Puerto macOS/AArch64 | 391 | 17 | Soporte nativo para Apple Silicon. |
| `Stream.toList()` | — | 16 | Atajo para obtener una lista inmutable. |

```java
// Generadores pseudoaleatorios (JEP 356)
RandomGenerator rng = RandomGenerator.of("L64X128MixRandom");
int dado = rng.nextInt(1, 7);

// Stream.toList()
List<String> nombres = clientes.stream().map(Cliente::nombre).toList();
```

### 2.3 Preview / incubación en 17
- Pattern matching para `switch` (JEP 406, primera preview).
- Foreign Function & Memory API (JEP 412, incubadora).
- Vector API (JEP 414, segunda incubadora).

### 2.4 Deprecaciones y eliminaciones
- Se depreca la API de Applets (JEP 398) y el Security Manager (JEP 411).
- Se eliminan RMI Activation (JEP 407) y el compilador experimental AOT/JIT Graal (JEP 410).

---

## 3. Java 21 (LTS) — septiembre 2023

Trae **15 JEPs**. Lo más importante: **virtual threads** y el cierre del ciclo de **pattern matching**.

### 3.1 Lenguaje

#### Record patterns (JEP 440, final)
Desestructuran records directamente en un patrón, y se pueden anidar.

```java
record Punto(int x, int y) {}
record Linea(Punto inicio, Punto fin) {}

static void imprimir(Object o) {
    if (o instanceof Linea(Punto(var x1, var y1), Punto(var x2, var y2))) {
        System.out.printf("De (%d,%d) a (%d,%d)%n", x1, y1, x2, y2);
    }
}
```

#### Pattern matching para `switch` (JEP 441, final)
Patrones de tipo en los `case`, guardas con `when`, manejo de `null` y exhaustividad con tipos sellados.

```java
static double area(Figura f) {
    return switch (f) {           // exhaustivo: no hace falta "default"
        case Circulo c   -> Math.PI * c.radio() * c.radio();
        case Cuadrado(double l) -> l * l;
        case Rectangulo r -> r.ancho() * r.alto();
    };
}

static String describir(Object o) {
    return switch (o) {
        case null -> "nulo";
        case Integer i when i > 100 -> "entero grande: " + i;
        case Integer i -> "entero: " + i;
        case String s -> "texto de " + s.length() + " caracteres";
        default -> "otro tipo";
    };
}
```

### 3.2 Librerías

#### Virtual threads (JEP 444, final)
Hilos ligeros gestionados por la JVM. Permiten miles o millones de tareas concurrentes con código bloqueante tradicional.

```java
try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    IntStream.range(0, 10_000).forEach(i ->
        executor.submit(() -> {
            Thread.sleep(Duration.ofSeconds(1)); // bloquear es barato
            return i;
        })
    );
} // close() espera a que todas las tareas terminen

// Creación directa
Thread.ofVirtual().name("worker-1").start(() -> System.out.println("Hola"));
```

En Spring Boot 3.2+: `spring.threads.virtual.enabled=true`.

> **Ojo en Java 21:** un bloque `synchronized` que bloquea "fija" (pinning) el virtual thread a su hilo portador. Se resolvió en Java 24 (JEP 491); ver sección 4.

#### Sequenced Collections (JEP 431, final)
Nuevas interfaces `SequencedCollection`, `SequencedSet` y `SequencedMap` para colecciones con orden definido.

```java
List<String> lista = new ArrayList<>(List.of("a", "b", "c"));
lista.getFirst();     // "a"
lista.getLast();      // "c"
lista.addFirst("z");  // [z, a, b, c]
lista.reversed();     // vista invertida: [c, b, a, z]

LinkedHashMap<String, Integer> mapa = new LinkedHashMap<>();
mapa.put("uno", 1); mapa.put("dos", 2);
mapa.firstEntry();    // uno=1
mapa.putFirst("cero", 0);
```

#### Key Encapsulation Mechanism API (JEP 452, final)
Base para la criptografía post-cuántica.

```java
KeyPair kp = KeyPairGenerator.getInstance("X25519").generateKeyPair();
KEM kem = KEM.getInstance("DHKEM");

// Emisor
KEM.Encapsulator enc = kem.newEncapsulator(kp.getPublic());
KEM.Encapsulated encapsulado = enc.encapsulate();
SecretKey claveEmisor = encapsulado.key();
byte[] mensaje = encapsulado.encapsulation();

// Receptor
KEM.Decapsulator dec = kem.newDecapsulator(kp.getPrivate());
SecretKey claveReceptor = dec.decapsulate(mensaje);
```

### 3.3 JVM y herramientas (incluye lo acumulado desde la 18)

| Característica | JEP | Versión | Ejemplo / nota |
|---|---|---|---|
| ZGC generacional | 439 | 21 | `-XX:+UseZGC -XX:+ZGenerational` |
| UTF-8 por defecto | 400 | 18 | `Charset.defaultCharset()` devuelve UTF-8 en todos los SO. |
| Servidor web simple | 408 | 18 | `jwebserver -p 8000` sirve archivos estáticos. |
| Fragmentos de código en Javadoc | 413 | 18 | Etiqueta `{@snippet ...}` |
| SPI de resolución de direcciones | 418 | 18 | Resolver DNS personalizado. |
| Reflexión con method handles | 416 | 18 | Cambio interno de rendimiento. |
| Puerto Linux/RISC-V | 422 | 19 | — |
| Aviso por carga dinámica de agentes | 451 | 21 | Advertencia al cargar agentes en caliente. |

```java
/**
 * Ejemplo de snippet en Javadoc (JEP 413):
 * {@snippet :
 *   var c = new Cliente("Ana", "ana@correo.com");
 *   System.out.println(c.nombre());
 * }
 */
```

### 3.4 Preview / incubación en 21
- String Templates (JEP 430) — **retirado después**, no existe en 25.
- Unnamed patterns and variables (JEP 443) → final en 22.
- Unnamed classes and instance main methods (JEP 445) → evolucionó a JEP 512 (final en 25).
- Foreign Function & Memory API (JEP 442) → final en 22.
- Scoped Values (JEP 446) → final en 25.
- Structured Concurrency (JEP 453) → sigue en preview en 27.
- Vector API (JEP 448, sexta incubadora).

### 3.5 Deprecaciones
- Finalización (`finalize()`) deprecada para eliminación (JEP 421, en 18).
- Puerto Windows 32-bit x86 deprecado (JEP 449).

---

## 4. Java 25 (LTS) — septiembre 2025

**18 JEPs.** Primera LTS desde la 21. Incluye todo lo terminado en 22, 23, 24 y 25. Ejes principales: **simplificar el lenguaje**, **arranque más rápido (Proyecto Leyden)** e **"integridad por defecto"**.

### 4.1 Lenguaje

#### Variables y patrones sin nombre (JEP 456, final en 22)
`_` para lo que no se usa.

```java
try {
    Integer.parseInt(texto);
} catch (NumberFormatException _) {
    System.out.println("No es un número");
}

for (var _ : lista) contador++;

if (obj instanceof Punto(int x, _)) {
    System.out.println("x = " + x);
}
```

#### Archivos fuente compactos y `main` de instancia (JEP 512, final en 25)
Programas sin declarar la clase, con `main` sin `static` ni parámetros. Se incorpora la clase `java.lang.IO` para entrada y salida por consola.

```java
// Hola.java — se ejecuta con: java Hola.java
void main() {
    String nombre = IO.readln("¿Cómo te llamas? ");
    IO.println("Hola, " + nombre);
}
```

Un archivo compacto importa automáticamente todo el módulo `java.base` (`List`, `Map`, etc.).

#### Declaraciones `import module` (JEP 511, final en 25)
Importan todos los paquetes exportados por un módulo.

```java
import module java.base;      // java.util, java.io, java.time, ...
import module java.sql;

public class Reporte {
    List<LocalDate> fechas = new ArrayList<>();
}
```

#### Cuerpos de constructor flexibles (JEP 513, final en 25)
Se permiten sentencias **antes** de `super(...)` o `this(...)` (validar y preparar argumentos), siempre que no usen `this`.

```java
public class Empleado extends Persona {
    public Empleado(String nombre, int edad) {
        if (edad < 18) {
            throw new IllegalArgumentException("Debe ser mayor de edad");
        }
        String normalizado = nombre.trim().toUpperCase();
        super(normalizado, edad);  // antes era obligatorio que fuera la primera línea
    }
}
```

### 4.2 Librerías

#### Foreign Function & Memory API (JEP 454, final en 22)
Reemplazo moderno y seguro de JNI para llamar a código nativo y manejar memoria fuera del heap.

```java
Linker linker = Linker.nativeLinker();
MethodHandle strlen = linker.downcallHandle(
    linker.defaultLookup().find("strlen").orElseThrow(),
    FunctionDescriptor.of(ValueLayout.JAVA_LONG, ValueLayout.ADDRESS)
);

try (Arena arena = Arena.ofConfined()) {
    MemorySegment cadena = arena.allocateFrom("Hola mundo");
    long largo = (long) strlen.invokeExact(cadena); // 10
}
```

#### Stream Gatherers (JEP 485, final en 24)
Operaciones intermedias personalizadas en streams.

```java
List<List<Integer>> ventanas = Stream.of(1, 2, 3, 4, 5, 6, 7)
    .gather(Gatherers.windowFixed(3))
    .toList();  // [[1, 2, 3], [4, 5, 6], [7]]

List<List<Integer>> deslizantes = Stream.of(1, 2, 3, 4)
    .gather(Gatherers.windowSliding(2))
    .toList();  // [[1, 2], [2, 3], [3, 4]]
```

#### Scoped Values (JEP 506, final en 25)
Alternativa inmutable y eficiente a `ThreadLocal`, pensada para virtual threads.

```java
static final ScopedValue<String> USUARIO = ScopedValue.newInstance();

void atenderPeticion(String usuario) {
    ScopedValue.where(USUARIO, usuario).run(this::procesar);
}

void procesar() {
    System.out.println("Procesando para " + USUARIO.get());
}
```

#### Class-File API (JEP 484, final en 24)
API estándar para leer, generar y transformar archivos `.class` (reemplaza el uso interno de ASM).

```java
ClassModel modelo = ClassFile.of().parse(Path.of("Cliente.class"));
for (MethodModel m : modelo.methods()) {
    System.out.println(m.methodName().stringValue());
}
```

### 4.3 Rendimiento y JVM

| Característica | JEP | Versión | Uso / efecto |
|---|---|---|---|
| Virtual threads sin pinning en `synchronized` | 491 | 24 | Ya no hace falta cambiar `synchronized` por `ReentrantLock`. |
| Carga y enlazado AOT de clases | 483 | 24 | Arranque más rápido con un caché AOT. |
| Ergonomía AOT por línea de comandos | 514 | 25 | Crear el caché en un solo paso. |
| Perfilado de métodos AOT | 515 | 25 | El JIT calienta más rápido. |
| Compact Object Headers | 519 | 25 | Cabecera de objeto de 64 bits (antes 96–128): menos memoria. |
| Shenandoah generacional | 521 | 25 | `-XX:+UseShenandoahGC -XX:ShenandoahGCMode=generational` |
| ZGC generacional por defecto | 474 / 490 | 23 / 24 | Se elimina el modo no generacional. |
| Region Pinning en G1 | 423 | 22 | Menos pausas con JNI. |
| JFR: muestreo cooperativo, CPU-time, tiempos de métodos | 518 / 509 / 520 | 25 | Mejor perfilado en producción. |

```bash
# Caché AOT (JEP 514): 1) entrenamiento, 2) ejecución con caché
java -XX:AOTCacheOutput=app.aot -jar app.jar
java -XX:AOTCache=app.aot -jar app.jar

# Compact Object Headers en 25 (opcional; en 27 ya es el comportamiento por defecto)
java -XX:+UseCompactObjectHeaders -jar app.jar
```

### 4.4 Seguridad y criptografía

| Característica | JEP | Versión |
|---|---|---|
| Key Derivation Function API (HKDF) | 510 | 25 |
| ML-KEM (encapsulación de claves resistente a computación cuántica) | 496 | 24 |
| ML-DSA (firma digital resistente a computación cuántica) | 497 | 24 |
| Security Manager desactivado permanentemente | 486 | 24 |

```java
// KDF API (JEP 510)
KDF hkdf = KDF.getInstance("HKDF-SHA256");
AlgorithmParameterSpec params = HKDFParameterSpec.ofExtract()
        .addIKM(materialInicial)
        .addSalt(sal)
        .thenExpand(info, 32);
SecretKey clave = hkdf.deriveKey("AES", params);

// ML-DSA (JEP 497)
KeyPair kp = KeyPairGenerator.getInstance("ML-DSA").generateKeyPair();
Signature firma = Signature.getInstance("ML-DSA");
firma.initSign(kp.getPrivate());
firma.update(datos);
byte[] resultado = firma.sign();
```

### 4.5 Herramientas

| Característica | JEP | Versión | Ejemplo |
|---|---|---|---|
| Ejecutar programas de varios archivos fuente | 458 | 22 | `java Main.java` compila también las clases vecinas. |
| Comentarios Javadoc en Markdown | 467 | 23 | Comentarios con `///` |
| Enlazar imágenes de runtime sin JMODs | 493 | 24 | `jlink` más liviano. |

```java
/// Calcula el **IVA** de un valor.
///
/// - `valor`: monto base
/// - retorna el impuesto al 19 %
double iva(double valor) { return valor * 0.19; }
```

### 4.6 Integridad por defecto
- Aviso al usar JNI (JEP 472) y al usar los métodos de acceso a memoria de `sun.misc.Unsafe` (JEP 498).

### 4.7 Preview / incubación en 25
- Tipos primitivos en patrones, `instanceof` y `switch` (JEP 507, tercera preview).
- Stable Values (JEP 502, preview) → renombrado a **Lazy Constants** después.
- Structured Concurrency (JEP 505, quinta preview).
- Codificación PEM de objetos criptográficos (JEP 470, preview).
- Vector API (JEP 508, décima incubadora).

### 4.8 Eliminaciones
- Puerto x86 de 32 bits (JEP 503) y puerto Windows 32-bit (JEP 479).

---

## 5. Java 27 (no LTS) — septiembre 2026

**9 JEPs**: 4 finales y 5 en preview o incubación. Disponible el 15 de septiembre de 2026; recibe actualizaciones hasta marzo de 2027, cuando sale la 28. Java 26 (marzo de 2026) es la versión intermedia entre la 25 y la 27.

> Lo principal de esta versión son **cambios de valores por defecto en la JVM**. Ninguno exige modificar código.

### 5.1 Características finales

#### G1 como recolector por defecto en todos los entornos (JEP 523)
Antes, en máquinas pequeñas (1 CPU o poca memoria) la JVM elegía Serial GC. Ahora, si no se especifica un recolector, siempre se usa G1.

```bash
java -XX:+PrintCommandLineFlags -version   # muestra -XX:+UseG1GC
java -XX:+UseSerialGC -jar app.jar          # para volver al comportamiento anterior en contenedores pequeños
```

#### Compact Object Headers por defecto (JEP 534)
Lo que en la 25 era opcional (JEP 519) ahora viene activado: menos memoria de heap sin cambiar código.

```bash
java -XX:-UseCompactObjectHeaders -jar app.jar   # desactivarlo si hay alguna incompatibilidad
```

#### Intercambio de claves híbrido post-cuántico en TLS 1.3 (JEP 527)
Combina ML-KEM con curvas elípticas tradicionales para proteger contra el ataque "cosechar ahora, descifrar después". Añade tres grupos: `X25519MLKEM768`, `SecP256r1MLKEM768` y `SecP384r1MLKEM1024`. Solo `X25519MLKEM768` queda primero en la lista de preferencia por defecto. Las aplicaciones que usan `javax.net.ssl` lo obtienen sin cambiar código.

```bash
# Personalizar el orden de grupos (opcional)
java -Djdk.tls.namedGroups=X25519MLKEM768,x25519,secp256r1 -jar app.jar
```

#### Redacción de datos sensibles dentro de JFR (JEP 536)
JDK Flight Recorder enmascara, antes de escribir la grabación, los argumentos de línea de comandos, las variables de entorno y las propiedades del sistema que parecen secretos (nombres como `password`, `token`, `secret`...). Viene activado por defecto y se puede personalizar o desactivar. Las opciones exactas están en el JEP.

```bash
java -XX:StartFlightRecording -Ddb.password=secreto -jar app.jar
jfr print --events jdk.InitialSystemProperty grabacion.jfr
# db.password = [REDACTED]
```

### 5.2 Preview e incubación en 27

> El código de esta sección requiere `--enable-preview` y la API puede cambiar.

#### Lazy Constants (JEP 531, tercera preview)
Valores que se inicializan una sola vez, de forma perezosa, y que la JVM trata como constantes (antes se llamaban *Stable Values*).

```java
class ServicioPedidos {
    private final LazyConstant<Logger> logger =
        LazyConstant.of(() -> Logger.getLogger("pedidos"));

    void procesar() {
        logger.get().info("Procesando pedido"); // se crea en el primer get()
    }
}
```

#### Tipos primitivos en patrones, `instanceof` y `switch` (JEP 532, quinta preview)

```java
int codigo = obtenerCodigo();
String estado = switch (codigo) {
    case 200 -> "OK";
    case 404 -> "No encontrado";
    case int c when c >= 500 -> "Error del servidor: " + c;
    case int c -> "Otro: " + c;
};

long grande = 42L;
if (grande instanceof int i) {          // solo coincide si cabe sin pérdida
    System.out.println("Cabe en int: " + i);
}
```

#### Structured Concurrency (JEP 533, séptima preview)
Trata un grupo de subtareas concurrentes como una sola unidad: si una falla, se cancelan las demás.

```java
Respuesta obtener(long id) throws InterruptedException {
    try (var scope = StructuredTaskScope.open()) {
        Subtask<Usuario> usuario = scope.fork(() -> buscarUsuario(id));
        Subtask<Pedido>  pedido  = scope.fork(() -> buscarPedido(id));
        scope.join();                       // espera a ambas; lanza excepción si alguna falla
        return new Respuesta(usuario.get(), pedido.get());
    }
}
```

#### Codificación PEM de objetos criptográficos (JEP 538, tercera preview)

```java
String pem = PEMEncoder.of().encodeToString(clavePublica);
PublicKey clave = PEMDecoder.of().decode(pem, PublicKey.class);
```

#### Vector API (JEP 537, duodécima incubadora)
Operaciones SIMD aprovechando las instrucciones vectoriales de la CPU. Sigue en incubación hasta que existan los tipos de valor del Proyecto Valhalla.

```java
// javac/java --add-modules jdk.incubator.vector
static final VectorSpecies<Float> ESPECIE = FloatVector.SPECIES_PREFERRED;

void sumar(float[] a, float[] b, float[] r) {
    int i = 0;
    for (; i < ESPECIE.loopBound(a.length); i += ESPECIE.length()) {
        var va = FloatVector.fromArray(ESPECIE, a, i);
        var vb = FloatVector.fromArray(ESPECIE, b, i);
        va.add(vb).intoArray(r, i);
    }
    for (; i < a.length; i++) r[i] = a[i] + b[i];
}
```

---

## 6. Comparativo entre versiones

### 6.1 Datos generales

| | **Java 17** | **Java 21** | **Java 25** | **Java 27** |
|---|---|---|---|---|
| Fecha GA | Sept. 2021 | Sept. 2023 | Sept. 2025 | 15 sept. 2026 |
| Tipo | LTS | LTS | LTS | No LTS (6 meses) |
| JEPs en la versión | 14 | 15 | 18 | 9 |
| Especificación | JSR 392 | JSR 396 | JSR 400 | JSR 402 |
| Spring Boot | 3.x / 4.x (mínimo) | 3.x / 4.x | 3.5+ / 4.x | 4.x (no recomendado en producción) |
| Recolector por defecto | G1 (Serial en máquinas pequeñas) | Igual | Igual | **G1 siempre** |

### 6.2 Evolución de las características (estado en cada versión)

Leyenda: ✅ final · 🧪 preview · 🔬 incubadora · ❌ no existe · ⚠️ retirada

| Característica | 17 | 21 | 25 | 27 |
|---|---|---|---|---|
| Records | ✅ | ✅ | ✅ | ✅ |
| Clases selladas | ✅ | ✅ | ✅ | ✅ |
| Pattern matching `instanceof` | ✅ | ✅ | ✅ | ✅ |
| Pattern matching en `switch` | 🧪 | ✅ | ✅ | ✅ |
| Record patterns | ❌ | ✅ | ✅ | ✅ |
| Variables/patrones sin nombre (`_`) | ❌ | 🧪 | ✅ | ✅ |
| Tipos primitivos en patrones | ❌ | ❌ | 🧪 | 🧪 |
| `main` de instancia / archivos compactos | ❌ | 🧪 | ✅ | ✅ |
| `import module` | ❌ | ❌ | ✅ | ✅ |
| Constructores flexibles | ❌ | ❌ | ✅ | ✅ |
| String Templates | ❌ | 🧪 | ⚠️ | ⚠️ |
| Virtual threads | ❌ | ✅ | ✅ (sin pinning) | ✅ |
| Sequenced Collections | ❌ | ✅ | ✅ | ✅ |
| Scoped Values | ❌ | 🧪 | ✅ | ✅ |
| Structured Concurrency | ❌ | 🧪 | 🧪 | 🧪 |
| Foreign Function & Memory API | 🔬 | 🧪 | ✅ | ✅ |
| Stream Gatherers | ❌ | ❌ | ✅ | ✅ |
| Class-File API | ❌ | ❌ | ✅ | ✅ |
| Stable Values / Lazy Constants | ❌ | ❌ | 🧪 | 🧪 |
| Vector API | 🔬 | 🔬 | 🔬 | 🔬 |
| KEM API | ❌ | ✅ | ✅ | ✅ |
| ML-KEM / ML-DSA (post-cuántico) | ❌ | ❌ | ✅ | ✅ |
| TLS 1.3 híbrido post-cuántico | ❌ | ❌ | ❌ | ✅ |
| KDF API | ❌ | ❌ | ✅ | ✅ |
| PEM API | ❌ | ❌ | 🧪 | 🧪 |
| ZGC generacional | ❌ | ✅ (opcional) | ✅ (único modo) | ✅ |
| Compact Object Headers | ❌ | ❌ | ✅ (opcional) | ✅ (por defecto) |
| Caché AOT (Leyden) | ❌ | ❌ | ✅ | ✅ |
| Javadoc en Markdown | ❌ | ❌ | ✅ | ✅ |
| Redacción de secretos en JFR | ❌ | ❌ | ❌ | ✅ |
| UTF-8 por defecto | ❌ | ✅ | ✅ | ✅ |
| Security Manager | Deprecado | Deprecado | Desactivado | Desactivado |

### 6.3 Mismo problema, distinta versión

**Procesar un tipo de dato:**

```java
// Java 17: instanceof con patrón + if/else
if (f instanceof Circulo c) area = Math.PI * c.radio() * c.radio();
else if (f instanceof Cuadrado q) area = q.lado() * q.lado();

// Java 21+: switch exhaustivo con record patterns
double area = switch (f) {
    case Circulo(double r)  -> Math.PI * r * r;
    case Cuadrado(double l) -> l * l;
    case Rectangulo r       -> r.ancho() * r.alto();
};
```

**Concurrencia de E/S:**

```java
// Java 17: pool de hilos de plataforma (limitado y costoso)
ExecutorService pool = Executors.newFixedThreadPool(200);

// Java 21+: un virtual thread por tarea
ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor();

// Java 25/27 (preview): structured concurrency
try (var scope = StructuredTaskScope.open()) { ... }
```

**Contexto por petición:**

```java
// Java 17/21: ThreadLocal (mutable y costoso con millones de virtual threads)
static final ThreadLocal<String> USUARIO = new ThreadLocal<>();

// Java 25+: ScopedValue (inmutable y acotado)
static final ScopedValue<String> USUARIO = ScopedValue.newInstance();
```

**Programa mínimo:**

```java
// Java 17/21
public class Hola {
    public static void main(String[] args) {
        System.out.println("Hola");
    }
}

// Java 25+
void main() { IO.println("Hola"); }
```

### 6.4 Rendimiento y operación (cualitativo)

| Aspecto | 17 | 21 | 25 | 27 |
|---|---|---|---|---|
| Concurrencia masiva de E/S | Limitada (hilos de plataforma) | Muy alta (virtual threads, con pinning) | Muy alta (sin pinning) | Igual que la 25 |
| Tiempo de arranque | Base | Similar | Mejor con caché AOT | Igual que la 25 |
| Consumo de memoria | Base | Mejor con ZGC generacional | Mejor con Compact Headers (opcional) | Mejor por defecto |
| Seguridad post-cuántica | No | KEM API | ML-KEM, ML-DSA, KDF | + TLS híbrido por defecto |

---

## 7. Recomendaciones de migración

1. **De 17 a 21:** revisar los usos de `finalize()`, activar virtual threads en servicios con mucha E/S y adoptar pattern matching en `switch` y record patterns. Tener en cuenta el pinning con `synchronized`.
2. **De 21 a 25:** es el salto recomendado hoy. Revisar dependencias que usen `sun.misc.Unsafe`, JNI o el Security Manager (ya no funciona). Probar el caché AOT y Compact Object Headers. Eliminar cualquier uso de String Templates.
3. **De 25 a 27:** solo para evaluar las novedades; no es LTS. Verificar el consumo de memoria con G1 en contenedores pequeños y probar las conexiones TLS con servidores antiguos.
4. Usar siempre `jdeps --jdk-internals` y la guía oficial de migración de Oracle antes de cambiar de versión.

---

## 8. Qué usa el generador según la versión

El generador ofrece solo las versiones LTS que admite Spring Boot 4: **17, 21 y 25**. La 27 se documenta para conocerla, pero no se ofrece: no es LTS y deja de recibir actualizaciones en marzo de 2027.

En el paso «Proyecto», el bloque **«Estilo del código Java»** muestra lo que se puede elegir. Al empezar viene marcado todo lo que permite la versión elegida. Si se baja la versión, lo que deja de aplicar se desmarca y se bloquea, con un aviso. Nada de lo que está en preview o incubación se usa nunca, porque exigiría `--enable-preview` y puede cambiar.

### 8.1 Clases de datos: record o clase

Son los DTO de entrada y salida, el DTO de error, los resultados paginados, los comandos y consultas de CQRS y los value objects.

| Opción | Cómo se genera |
|---|---|
| **record** (recomendado) | `public record ClienteResponse(Long id, String nombre) {}`: el compilador escribe constructor, accesores, `equals`, `hashCode` y `toString`. Disponible desde Java 17. Ver [Records](#records-jep-395-final-en-16). |
| **Clase** | Si el proyecto generado tiene la dependencia Lombok, la clase usa sus anotaciones; si no, se escriben el constructor, los getters, `equals`, `hashCode` y `toString`. |

Las **entidades JPA nunca son records**: JPA necesita un constructor vacío y poder modificar los campos. Con Lombok usan `@Getter`, `@Setter` y `@NoArgsConstructor`, nunca `@Data`, que rompe `equals` y `hashCode` con relaciones perezosas. Sin Lombok, los getters y setters se escriben.

Las **clases JAXB de una API SOAP** (los mensajes `…Request` y `…Response`) tampoco son records: JAXB necesita un constructor vacío y accesores para leer y escribir el XML. Se generan siempre como clases, aunque se elija record, y los records se siguen usando para los DTO de la API REST. Ver [Clases JAXB](rest-y-soap.md#43-clases-jaxb).

### 8.2 Opciones que se eligen

| Opción | Desde | Además necesita |
|---|---|---|
| Excepciones de dominio selladas | Java 17 | — |
| Text blocks en consultas y SQL | Java 17 | — |
| `var` en variables locales | Java 17 | — |
| Pattern matching en `switch` | Java 21 | — |
| Virtual threads | Java 21 | Un proyecto no reactivo |
| Javadoc en Markdown | Java 25 | El Javadoc activado en «Opciones» |
| JVM optimizada en la imagen | Java 25 | Docker o Podman |

#### Excepciones de dominio selladas (`sealed`)
Las excepciones del dominio forman una jerarquía cerrada; el manejador de errores sabe que no hay otras. Ver [Clases selladas](#clases-selladas-jep-409-final-en-17).

```java
public sealed abstract class DomainException extends RuntimeException
        permits RecursoNoEncontradoException, ValorRepetidoException {
    protected DomainException(String mensaje) { super(mensaje); }
}
```

#### Text blocks en consultas y SQL
Las `@Query` largas y el SQL de las pruebas se escriben en varias líneas. Ver [Text blocks](#text-blocks-jep-378-final-en-15).

```java
@Query("""
        SELECT p FROM Pedido p
        WHERE p.cliente.id = :clienteId
        ORDER BY p.fecha DESC
        """)
List<Pedido> findByCliente(Long clienteId);
```

#### `var` en variables locales
Las variables locales cuyo tipo es evidente por el lado derecho usan `var`. Nunca en campos, parámetros ni retornos, donde Java no lo permite.

```java
var cliente = repository.findById(id).orElseThrow(() -> new RecursoNoEncontradoException("Cliente", id));
```

#### Pattern matching en `switch`
Los mappers y el manejador de errores usan `switch` con patrones en lugar de cadenas de `if`/`instanceof`. Ver [Pattern matching para switch](#pattern-matching-para-switch-jep-441-final).

```java
HttpStatus status = switch (excepcion) {
    case RecursoNoEncontradoException e -> HttpStatus.NOT_FOUND;
    case ValorRepetidoException e -> HttpStatus.CONFLICT;
};
```

Con excepciones selladas, el `switch` es exhaustivo y no necesita `default`.

#### Virtual threads
Se agrega `spring.threads.virtual.enabled=true`: cada petición se atiende en un virtual thread. No aplica a WebFlux, que ya atiende muchas peticiones con pocos hilos. En Java 21 un `synchronized` que bloquea fija el hilo; desde Java 24 ya no. Ver [Virtual threads](#virtual-threads-jep-444-final).

#### Javadoc en Markdown
Con el Javadoc activado, los comentarios se escriben con `///` en Markdown en lugar de `/** */` con HTML. Ver [Herramientas de Java 25](#45-herramientas).

```java
/// Busca un cliente por su id.
///
/// @param id id del cliente
/// @return el cliente encontrado
ClienteResponse buscar(Long id);
```

#### JVM optimizada en la imagen
El `Dockerfile` o `Containerfile` genera el caché AOT en una ejecución de entrenamiento y arranca con él, y activa Compact Object Headers. El arranque es más rápido y usa menos memoria. Ver [Rendimiento y JVM de Java 25](#43-rendimiento-y-jvm).

```dockerfile
RUN java -XX:AOTCacheOutput=app.aot -Dspring.context.exit=onRefresh -jar app.jar
ENTRYPOINT ["java", "-XX:AOTCache=app.aot", "-XX:+UseCompactObjectHeaders", "-jar", "app.jar"]
```

### 8.3 Lo que se aplica solo

Esto no se elige: el generador lo usa siempre que la versión lo permite.

| Qué | Desde | Ejemplo |
|---|---|---|
| `Stream.toList()` | Java 17 | `clientes.stream().map(mapper::toResponse).toList()` |
| `getFirst()` y `getLast()` | Java 21 | `pedidos.getFirst()` en lugar de `pedidos.get(0)` |
| `_` en lo que no se usa | Java 25 | `catch (NumberFormatException _)` |

### 8.4 Lo que no se ofrece

| Qué | Por qué |
|---|---|
| Todo lo que está en preview o incubación | Exige `--enable-preview` y puede cambiar o desaparecer. |
| `main` de instancia y archivos compactos | Spring Boot necesita su `main` clásico en la clase de la aplicación. |
| Scoped Values | Spring ya maneja el contexto de cada petición; un CRUD no lo necesita. |
| Constructores flexibles | Con records y validación de Jakarta casi no hay dónde usarlos. |
| Foreign Function & Memory, Vector API y Class-File API | No tienen uso en una API REST. |

---

## 9. Referencias

### Documentación oficial de OpenJDK
- JDK 17: https://openjdk.org/projects/jdk/17/
- JDK 21: https://openjdk.org/projects/jdk/21/
- JEPs integrados en JDK 21 desde JDK 17: https://openjdk.org/projects/jdk/21/jeps-since-jdk-17
- JDK 25: https://openjdk.org/projects/jdk/25/
- JEPs integrados en JDK 25 desde JDK 21: https://openjdk.org/projects/jdk/25/jeps-since-jdk-21
- JDK 27: https://openjdk.org/projects/jdk/27/
- Índice de todos los JEPs: https://openjdk.org/jeps/0
- Descargas de OpenJDK: https://jdk.java.net/

### Documentación oficial de Oracle
- Documentación Java SE 17: https://docs.oracle.com/en/java/javase/17/
- Documentación Java SE 21: https://docs.oracle.com/en/java/javase/21/
- Documentación Java SE 25: https://docs.oracle.com/en/java/javase/25/
- Guía de migración (cambios importantes por versión): https://docs.oracle.com/en/java/javase/25/migrate/
- Cambios importantes en JDK 21: https://docs.oracle.com/en/java/javase/25/migrate/significant-changes-jdk-21.html
- Cambios importantes en JDK 25: https://docs.oracle.com/en/java/javase/25/migrate/significant-changes-jdk-25.html
- Release notes JDK 17: https://www.oracle.com/java/technologies/javase/17-relnote-issues.html
- Release notes JDK 21: https://www.oracle.com/java/technologies/javase/21-relnote-issues.html
- Release notes JDK 25: https://www.oracle.com/java/technologies/javase/25-relnote-issues.html
- Release notes JDK 27: https://www.oracle.com/java/technologies/javase/27-relnote-issues.html
- Hoja de ruta de soporte de Oracle Java SE: https://www.oracle.com/java/technologies/java-se-support-roadmap.html
- Especificaciones del lenguaje y la JVM (JLS/JVMS): https://docs.oracle.com/javase/specs/

### JEPs citados (https://openjdk.org/jeps/NÚMERO)

| Versión | JEPs |
|---|---|
| ≤ 17 | [358](https://openjdk.org/jeps/358), [361](https://openjdk.org/jeps/361), [378](https://openjdk.org/jeps/378), [394](https://openjdk.org/jeps/394), [395](https://openjdk.org/jeps/395), [356](https://openjdk.org/jeps/356), [403](https://openjdk.org/jeps/403), [409](https://openjdk.org/jeps/409), [415](https://openjdk.org/jeps/415) |
| 18–21 | [400](https://openjdk.org/jeps/400), [408](https://openjdk.org/jeps/408), [413](https://openjdk.org/jeps/413), [421](https://openjdk.org/jeps/421), [431](https://openjdk.org/jeps/431), [439](https://openjdk.org/jeps/439), [440](https://openjdk.org/jeps/440), [441](https://openjdk.org/jeps/441), [444](https://openjdk.org/jeps/444), [451](https://openjdk.org/jeps/451), [452](https://openjdk.org/jeps/452) |
| 22–25 | [454](https://openjdk.org/jeps/454), [456](https://openjdk.org/jeps/456), [458](https://openjdk.org/jeps/458), [467](https://openjdk.org/jeps/467), [472](https://openjdk.org/jeps/472), [483](https://openjdk.org/jeps/483), [484](https://openjdk.org/jeps/484), [485](https://openjdk.org/jeps/485), [486](https://openjdk.org/jeps/486), [491](https://openjdk.org/jeps/491), [496](https://openjdk.org/jeps/496), [497](https://openjdk.org/jeps/497), [506](https://openjdk.org/jeps/506), [510](https://openjdk.org/jeps/510), [511](https://openjdk.org/jeps/511), [512](https://openjdk.org/jeps/512), [513](https://openjdk.org/jeps/513), [514](https://openjdk.org/jeps/514), [519](https://openjdk.org/jeps/519), [521](https://openjdk.org/jeps/521) |
| 27 | [523](https://openjdk.org/jeps/523), [527](https://openjdk.org/jeps/527), [531](https://openjdk.org/jeps/531), [532](https://openjdk.org/jeps/532), [533](https://openjdk.org/jeps/533), [534](https://openjdk.org/jeps/534), [536](https://openjdk.org/jeps/536), [537](https://openjdk.org/jeps/537), [538](https://openjdk.org/jeps/538) |

### Fuentes complementarias (no oficiales, para la versión 27)
- Inside.java — Post-Quantum Hybrid Key Exchange for TLS 1.3: https://inside.java/2026/02/17/tls-post-quantum-hybrid-key-exchange/
- InfoQ — JDK 27 so far: https://infoq.com/news/2026/08/java-27-so-far
- InfoQ — Java 27 released: https://infoq.com/news/2026/09/java27-released
- Oracle — Anuncio de Java 27: https://www.oracle.com/news/announcement/oracle-releases-java-27-2026-09-15/

---

*Nota: los ejemplos marcados como preview o incubadora se escribieron según la API documentada en los JEPs correspondientes y pueden cambiar en versiones futuras. Verifica siempre contra el JEP de la versión exacta que uses.*

