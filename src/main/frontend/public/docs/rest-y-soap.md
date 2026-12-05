# REST y SOAP en Spring Boot 4

<!-- resumen: Las dos formas de exponer las APIs: REST con Spring MVC y SOAP con Spring Web Services, cuándo elegir cada una, cómo conviven y qué genera el generador. -->
<!-- categoría: Spring Boot -->

Guía de las dos formas de exponer las APIs que ofrece el paso **Proyecto** del generador: qué es cada una, cuándo conviene, qué dependencias necesita, cómo se configura, cómo se manejan los errores, cómo se prueba y qué cambia al usar las dos en el mismo proyecto. Cada sección termina con sus referencias oficiales.

> **Versiones.** Escrita para **Spring Boot 4.1** (el parent del catálogo es 4.1.2), que trae **Spring Framework 7** y **Spring Web Services 5.0**, con Java 17 o superior. Los paquetes son los de Jakarta EE (`jakarta.*`).
>
> **Pila.** SOAP con Spring Web Services funciona solo sobre **Spring MVC** (servlet). Por eso el generador bloquea SOAP en un proyecto reactivo; la sección 6 explica por qué.

## Índice

1. [Qué son REST y SOAP](#1-qué-son-rest-y-soap)
   - [1.1 REST](#11-rest)
   - [1.2 SOAP](#12-soap)
   - [1.3 Comparación](#13-comparación)
2. [Cuándo elegir cada uno](#2-cuándo-elegir-cada-uno)
3. [REST con Spring MVC](#3-rest-con-spring-mvc)
   - [3.1 Dependencias](#31-dependencias)
   - [3.2 Controlador](#32-controlador)
   - [3.3 Errores: DTO propio o ProblemDetail](#33-errores-dto-propio-o-problemdetail)
   - [3.4 Documentación con SpringDoc](#34-documentación-con-springdoc)
   - [3.5 Pruebas](#35-pruebas)
4. [SOAP con Spring Web Services](#4-soap-con-spring-web-services)
   - [4.1 Dependencias](#41-dependencias)
   - [4.2 Contrato primero: el XSD](#42-contrato-primero-el-xsd)
   - [4.3 Clases JAXB](#43-clases-jaxb)
   - [4.4 Endpoint](#44-endpoint)
   - [4.5 Configuración y WSDL](#45-configuración-y-wsdl)
   - [4.6 Errores: SOAP Fault](#46-errores-soap-fault)
   - [4.7 Validación contra el XSD](#47-validación-contra-el-xsd)
   - [4.8 Operaciones, búsquedas y paginación](#48-operaciones-búsquedas-y-paginación)
   - [4.9 Pruebas](#49-pruebas)
   - [4.10 Consumir un servicio SOAP](#410-consumir-un-servicio-soap)
5. [REST y SOAP en el mismo proyecto](#5-rest-y-soap-en-el-mismo-proyecto)
6. [SOAP y la pila reactiva](#6-soap-y-la-pila-reactiva)
7. [Seguridad con SOAP](#7-seguridad-con-soap)
8. [Arquitecturas y patrones](#8-arquitecturas-y-patrones)
9. [Postman con SOAP](#9-postman-con-soap)
10. [Qué genera el generador](#10-qué-genera-el-generador)
11. [Referencias generales](#11-referencias-generales)

---

## 1. Qué son REST y SOAP

### 1.1 REST

**REST** (*Representational State Transfer*) es un estilo de arquitectura, no un protocolo. Una API REST expone **recursos** con URL (`/api/v1/clientes/7`) y usa los **métodos HTTP** con su significado: `GET` lee, `POST` crea, `PUT` reemplaza, `PATCH` modifica una parte y `DELETE` borra. El resultado se indica con el **código de estado** (`200`, `201`, `404`, `422`…), y el cuerpo suele ir en **JSON**.

No hay un contrato obligatorio: se documenta con **OpenAPI**, que puede generarse del código (SpringDoc) o escribirse primero.

```http
GET /api/v1/clientes/7 HTTP/1.1
Accept: application/json

HTTP/1.1 200 OK
Content-Type: application/json

{"id": 7, "nombre": "Ana Pérez", "email": "ana@example.com"}
```

### 1.2 SOAP

**SOAP** (*Simple Object Access Protocol*) es un **protocolo de mensajes XML**. Cada petición y cada respuesta es un **sobre** (`Envelope`) con una cabecera opcional (`Header`) y un cuerpo (`Body`). Casi siempre viaja por HTTP, siempre con `POST` y a una sola URL; la operación la decide el elemento raíz del cuerpo, no la URL ni el método.

El contrato es obligatorio y formal: un **WSDL** describe las operaciones, y un **XSD** describe la forma exacta de cada mensaje. Los errores van en un elemento estándar, el **SOAP Fault**.

```xml
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                  xmlns:cli="http://jers.org/apiclientes/clientes">
  <soapenv:Header/>
  <soapenv:Body>
    <cli:obtenerClienteRequest>
      <cli:id>7</cli:id>
    </cli:obtenerClienteRequest>
  </soapenv:Body>
</soapenv:Envelope>
```

```xml
<SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
  <SOAP-ENV:Body>
    <ns2:obtenerClienteResponse xmlns:ns2="http://jers.org/apiclientes/clientes">
      <ns2:cliente>
        <ns2:id>7</ns2:id>
        <ns2:nombre>Ana Pérez</ns2:nombre>
        <ns2:email>ana@example.com</ns2:email>
      </ns2:cliente>
    </ns2:obtenerClienteResponse>
  </SOAP-ENV:Body>
</SOAP-ENV:Envelope>
```

Hay dos versiones: **SOAP 1.1** (`text/xml`) y **SOAP 1.2** (`application/soap+xml`). Spring Web Services usa 1.1 por defecto y admite las dos.

### 1.3 Comparación

| | REST | SOAP |
|---|---|---|
| Qué es | Estilo de arquitectura | Protocolo de mensajes |
| Formato | Normalmente JSON | Siempre XML (sobre SOAP) |
| Contrato | Opcional (OpenAPI) | Obligatorio (WSDL + XSD) |
| URL y método | Una URL por recurso; `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | Una URL por servicio; siempre `POST` |
| Qué operación se ejecuta | La decide la URL y el método | La decide el elemento raíz del cuerpo |
| Errores | Código HTTP y un cuerpo (DTO o ProblemDetail) | SOAP Fault, con `faultcode`, `faultstring` y `detail` |
| Validación del mensaje | En el código (Jakarta Validation) | Contra el XSD, además de la del código |
| Caché HTTP | Sí, en `GET` | No, todo es `POST` |
| Seguridad | La de HTTP: Basic, API Key, tokens Bearer, OAuth2 | La de HTTP y, además, WS-Security (firma y cifrado del mensaje) |
| Clientes típicos | Navegadores, apps móviles, front-ends, otros servicios | Sistemas empresariales, integraciones B2B, plataformas que exigen WSDL |
| Herramientas | Postman, curl, Swagger UI | SoapUI, Postman, clientes generados desde el WSDL |

**Referencias**
- [RFC 9110 – HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110)
- [SOAP 1.1 (W3C Note)](https://www.w3.org/TR/2000/NOTE-SOAP-20000508/)
- [SOAP 1.2 Part 1: Messaging Framework (W3C)](https://www.w3.org/TR/soap12-part1/)
- [WSDL 1.1 (W3C Note)](https://www.w3.org/TR/2001/NOTE-wsdl-20010315)
- [XML Schema 1.1 Part 1: Structures (W3C)](https://www.w3.org/TR/xmlschema11-1/)
- [OpenAPI Specification 3.1](https://spec.openapis.org/oas/v3.1.0)

---

## 2. Cuándo elegir cada uno

| Situación | Elige |
|---|---|
| La API la consume un front-end (Angular, React) o una app móvil | **REST** |
| API pública o para terceros que esperan JSON | **REST** |
| Integración con un sistema que exige WSDL (banca, aseguradoras, entidades públicas, un ESB) | **SOAP** |
| El cliente genera su código desde un contrato estricto y no acepta cambios informales | **SOAP** |
| Se necesita firmar o cifrar el mensaje mismo (WS-Security), no solo el canal | **SOAP** |
| La misma lógica debe servir a un front-end y a un sistema heredado | **REST y SOAP** |
| El proyecto es reactivo (WebFlux) | **REST** (SOAP no funciona en reactivo) |

Si no hay un cliente que exija SOAP, **REST** es la opción por defecto: es más simple, más liviano y lo entiende cualquier herramienta. **REST y SOAP** tiene sentido cuando conviven clientes de los dos tipos; los dos adaptadores llaman a los mismos servicios, así que la lógica no se duplica.

---

## 3. REST con Spring MVC

### 3.1 Dependencias

| Artefacto | Ámbito | Para qué |
|---|---|---|
| `org.springframework.boot:spring-boot-starter-webmvc` | compile | Spring MVC, Jackson y Tomcat |
| `org.springframework.boot:spring-boot-starter-webmvc-test` | test | `@WebMvcTest` y `MockMvc` |
| `org.springdoc:springdoc-openapi-starter-webmvc-ui` | compile, opcional | OpenAPI y Swagger UI |

Las dos primeras vienen en el grupo **Spring Web** del catálogo; la tercera, en **SpringDoc OpenAPI**.

### 3.2 Controlador

Un `@RestController` traduce HTTP a llamadas al servicio. Recibe y devuelve DTO (records), nunca entidades JPA.

```java
@RestController
@RequestMapping("/api/v1/clientes")
@RequiredArgsConstructor
public class ClienteController {

    private final ClienteService service;

    @GetMapping("/{id}")
    public ClienteResponse obtener(@PathVariable Long id) {
        return service.obtener(id);
    }

    @PostMapping
    public ResponseEntity<ClienteResponse> crear(@Valid @RequestBody ClienteRequest request) {
        ClienteResponse creado = service.crear(request);
        return ResponseEntity.created(URI.create("/api/v1/clientes/" + creado.id())).body(creado);
    }

    @GetMapping
    public Page<ClienteResponse> listar(Pageable pageable) {
        return service.listar(pageable);
    }
}
```

### 3.3 Errores: DTO propio o ProblemDetail

En REST, el error se indica con el **código HTTP** y se explica en el **cuerpo**. El paso **Modelo** permite elegir el cuerpo:

- **DTO propio** (`ErrorResponse`), con los campos y los casos que se configuren.
- **ProblemDetail** (RFC 9457), el formato estándar que Spring ya trae.

```java
@RestControllerAdvice
public class ManejadorDeErrores {

    @ExceptionHandler(RecursoNoEncontradoException.class)
    public ProblemDetail noEncontrado(RecursoNoEncontradoException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Recurso no encontrado");
        return problem;
    }
}
```

Este manejador solo atiende a los controladores de Spring MVC: **no** se aplica a los endpoints SOAP, que tienen su propio mecanismo (sección 4.6).

### 3.4 Documentación con SpringDoc

SpringDoc lee los controladores y publica el contrato OpenAPI en `/v3/api-docs` y Swagger UI en `/swagger-ui.html`. Documenta **solo la API REST**: los endpoints SOAP no son controladores de Spring MVC y su contrato es el WSDL. Por eso el generador bloquea SpringDoc cuando el proyecto solo tiene SOAP.

### 3.5 Pruebas

`@WebMvcTest` levanta solo la capa web y prueba el controlador con `MockMvc`, con el servicio reemplazado por un doble.

```java
@WebMvcTest(ClienteController.class)
class ClienteControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ClienteService service;

    @Test
    void obtieneUnCliente() throws Exception {
        given(service.obtener(7L)).willReturn(new ClienteResponse(7L, "Ana Pérez", "ana@example.com"));

        mockMvc.perform(get("/api/v1/clientes/7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Ana Pérez"));
    }
}
```

**Referencias**
- [Spring Framework – Spring Web MVC](https://docs.spring.io/spring-framework/reference/web/webmvc.html)
- [Spring Framework – Annotated Controllers](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller.html)
- [Spring Framework – Error Responses (ProblemDetail)](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html)
- [Spring Boot – Servlet Web Applications](https://docs.spring.io/spring-boot/reference/web/servlet.html)
- [RFC 9457 – Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)
- [SpringDoc OpenAPI](https://springdoc.org/)

---

## 4. SOAP con Spring Web Services

Spring Web Services (Spring-WS) está pensado para servicios **contract-first** (contrato primero): primero se escribe el XSD con la forma de los mensajes, y a partir de él se publica el WSDL y se escribe el código. Es lo contrario de *contract-last*, donde el WSDL se deduce de las clases Java y cualquier cambio en el código rompe el contrato sin avisar.

### 4.1 Dependencias

| Artefacto | Ámbito | Para qué |
|---|---|---|
| `org.springframework.boot:spring-boot-starter-webservices` | compile | Spring-WS, Spring OXM y la autoconfiguración de Spring Boot |
| `wsdl4j:wsdl4j` | compile | Arma el WSDL a partir del XSD (`DefaultWsdl11Definition`) |
| `org.glassfish.jaxb:jaxb-runtime` | compile | Implementación de JAXB que convierte XML en objetos y al revés |
| `org.springframework.boot:spring-boot-starter-webservices-test` | test | `@WebServiceServerTest` y `MockWebServiceClient` |

Las cuatro vienen en el grupo **Spring Web Services** del catálogo, que el generador incluye solo al elegir SOAP o REST y SOAP. Sus versiones las gestiona Spring Boot.

El starter de Web Services **no** trae Tomcat ni Spring MVC por sí solo para exponer REST; el proyecto sigue necesitando **Spring Web**, que es el que levanta el servidor.

### 4.2 Contrato primero: el XSD

El XSD define cada mensaje. Spring-WS sigue una convención: un elemento que termina en `Request` y otro con el mismo nombre que termina en `Response` forman una **operación** del WSDL.

`src/main/resources/xsd/clientes.xsd`:

```xml
<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"
           xmlns:tns="http://jers.org/apiclientes/clientes"
           targetNamespace="http://jers.org/apiclientes/clientes"
           elementFormDefault="qualified">

  <xs:complexType name="cliente">
    <xs:sequence>
      <xs:element name="id" type="xs:long"/>
      <xs:element name="nombre" type="xs:string"/>
      <xs:element name="email" type="xs:string" minOccurs="0"/>
    </xs:sequence>
  </xs:complexType>

  <xs:element name="obtenerClienteRequest">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="id" type="xs:long"/>
      </xs:sequence>
    </xs:complexType>
  </xs:element>

  <xs:element name="obtenerClienteResponse">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="cliente" type="tns:cliente"/>
      </xs:sequence>
    </xs:complexType>
  </xs:element>

  <xs:element name="crearClienteRequest">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="nombre">
          <xs:simpleType>
            <xs:restriction base="xs:string">
              <xs:minLength value="1"/>
              <xs:maxLength value="100"/>
            </xs:restriction>
          </xs:simpleType>
        </xs:element>
        <xs:element name="email" type="xs:string" minOccurs="0"/>
      </xs:sequence>
    </xs:complexType>
  </xs:element>

  <xs:element name="crearClienteResponse">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="cliente" type="tns:cliente"/>
      </xs:sequence>
    </xs:complexType>
  </xs:element>
</xs:schema>
```

Las restricciones del modelo (obligatorio, longitud, rango, patrón) se escriben aquí como `minOccurs`, `minLength`, `maxLength`, `minInclusive`, `pattern`… Así el cliente conoce las reglas desde el contrato.

### 4.3 Clases JAXB

JAXB (Jakarta XML Binding) convierte cada mensaje XML en un objeto Java y al revés. Las clases suelen generarse del XSD con un plugin de Maven o Gradle; el generador, en cambio, **las escribe él mismo** junto con el XSD, así el proyecto no depende de un plugin de generación y el código queda a la vista.

```java
@XmlRootElement(name = "obtenerClienteRequest")
@XmlAccessorType(XmlAccessType.FIELD)
@XmlType(name = "", propOrder = {"id"})
public class ObtenerClienteRequest {

    @XmlElement(required = true)
    private Long id;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }
}
```

El espacio de nombres se declara una vez por paquete, en `package-info.java`:

```java
@XmlSchema(namespace = "http://jers.org/apiclientes/clientes", elementFormDefault = XmlNsForm.QUALIFIED)
package org.jers.apiclientes.soap.clientes;

import jakarta.xml.bind.annotation.XmlNsForm;
import jakarta.xml.bind.annotation.XmlSchema;
```

JAXB necesita un constructor sin argumentos y accesores, así que estas clases **no** pueden ser records, aunque el proyecto use records para los DTO de REST.

### 4.4 Endpoint

Un `@Endpoint` es el equivalente SOAP de un `@RestController`. `@PayloadRoot` elige el método por el espacio de nombres y el nombre del elemento raíz del cuerpo.

```java
@Endpoint
@RequiredArgsConstructor
public class ClienteEndpoint {

    private static final String NAMESPACE = "http://jers.org/apiclientes/clientes";

    private final ClienteService service;
    private final ClienteSoapMapper mapper;

    @PayloadRoot(namespace = NAMESPACE, localPart = "obtenerClienteRequest")
    @ResponsePayload
    public ObtenerClienteResponse obtener(@RequestPayload ObtenerClienteRequest request) {
        ObtenerClienteResponse response = new ObtenerClienteResponse();
        response.setCliente(mapper.toSoap(service.obtener(request.getId())));
        return response;
    }

    @PayloadRoot(namespace = NAMESPACE, localPart = "crearClienteRequest")
    @ResponsePayload
    public CrearClienteResponse crear(@RequestPayload CrearClienteRequest request) {
        CrearClienteResponse response = new CrearClienteResponse();
        response.setCliente(mapper.toSoap(service.crear(mapper.toDomain(request))));
        return response;
    }
}
```

El endpoint, igual que el controlador, no tiene lógica: traduce el mensaje y llama al servicio.

### 4.5 Configuración y WSDL

Spring Boot registra el `MessageDispatcherServlet` de Spring-WS. Por defecto lo publica en `/services`; el generador lo mueve a `/ws`:

```yaml
spring:
  webservices:
    path: /ws
```

El WSDL no se escribe a mano: `DefaultWsdl11Definition` lo arma a partir del XSD. El nombre del bean es el nombre del archivo publicado, así que este se sirve en **`/ws/clientes.wsdl`**.

```java
@Configuration
public class WebServiceConfig {

    private static final String NAMESPACE = "http://jers.org/apiclientes/clientes";

    @Bean
    public XsdSchema clientesSchema() {
        return new SimpleXsdSchema(new ClassPathResource("xsd/clientes.xsd"));
    }

    @Bean(name = "clientes")
    public DefaultWsdl11Definition clientes(XsdSchema clientesSchema) {
        DefaultWsdl11Definition wsdl = new DefaultWsdl11Definition();
        wsdl.setPortTypeName("ClientesPort");
        wsdl.setLocationUri("/ws");
        wsdl.setTargetNamespace(NAMESPACE);
        wsdl.setSchema(clientesSchema);
        return wsdl;
    }
}
```

Con la aplicación en marcha, `http://localhost:8080/ws/clientes.wsdl` devuelve el contrato que se le entrega al cliente.

Si se prefiere publicar archivos ya escritos, Spring Boot también puede crear los beans `SimpleWsdl11Definition` y `SimpleXsdSchema` desde una carpeta con `spring.webservices.wsdl-locations=classpath:/wsdl`.

### 4.6 Errores: SOAP Fault

En SOAP **no** se usa el código HTTP para cada error ni el DTO de error: toda falla viaja en un **SOAP Fault**, con la respuesta HTTP en `500`. El Fault tiene:

| Elemento (SOAP 1.1) | Contenido |
|---|---|
| `faultcode` | `Client` si el error es de quien llama (datos inválidos, recurso inexistente) o `Server` si es del servicio |
| `faultstring` | Mensaje legible |
| `detail` | Datos estructurados, por ejemplo los errores de validación por campo |

```xml
<SOAP-ENV:Fault>
  <faultcode>SOAP-ENV:Client</faultcode>
  <faultstring xml:lang="es">No existe el cliente 99</faultstring>
  <detail>
    <ns2:error xmlns:ns2="http://jers.org/apiclientes/clientes">
      <ns2:codigo>NOT_FOUND</ns2:codigo>
    </ns2:error>
  </detail>
</SOAP-ENV:Fault>
```

Spring-WS ofrece dos maneras de convertir excepciones en Faults:

- `@SoapFault` en la clase de la excepción. Es lo más corto, pero obliga a que la excepción dependa de Spring-WS; en una arquitectura hexagonal o limpia, las excepciones del dominio no pueden hacerlo.
- Un **resolvedor** en el adaptador SOAP, por ejemplo extendiendo `SoapFaultMappingExceptionResolver` y sobrescribiendo `customizeFault` para escribir el `detail`. El dominio no se entera de que existe SOAP. Es lo que usa el generador.

```java
@Component
public class ResolvedorDeFaults extends SoapFaultMappingExceptionResolver {

    public ResolvedorDeFaults() {
        Properties mappings = new Properties();
        mappings.setProperty(RecursoNoEncontradoException.class.getName(), "CLIENT");
        mappings.setProperty(ValidacionException.class.getName(), "CLIENT");
        setExceptionMappings(mappings);
        SoapFaultDefinition porDefecto = new SoapFaultDefinition();
        porDefecto.setFaultCode(SoapFaultDefinition.SERVER);
        setDefaultFault(porDefecto);
        setOrder(1);
    }

    @Override
    protected void customizeFault(Object endpoint, Exception ex, SoapFault fault) {
        // Escribe en fault.addFaultDetail() el código del caso y los errores por campo.
    }
}
```

Los **casos** del DTO de error que se configuran en el paso Modelo (no encontrado, validación, conflicto, excepciones propias) se usan igual en SOAP: el mismo mensaje del caso va en `faultstring`, y su código, en el `detail`. Lo que **no** se usa es la forma del DTO (sus campos y nombres), porque el Fault tiene una estructura fija.

### 4.7 Validación contra el XSD

`PayloadValidatingInterceptor` valida cada petición contra el XSD antes de que llegue al endpoint. Si no cumple el contrato, responde un Fault `Client` sin ejecutar nada.

```java
@Configuration
public class WebServiceInterceptors implements WsConfigurer {

    private final XsdSchema clientesSchema;

    public WebServiceInterceptors(XsdSchema clientesSchema) {
        this.clientesSchema = clientesSchema;
    }

    @Override
    public void addInterceptors(List<EndpointInterceptor> interceptors) {
        PayloadValidatingInterceptor validador = new PayloadValidatingInterceptor();
        validador.setXsdSchema(clientesSchema);
        validador.setValidateRequest(true);
        validador.setValidateResponse(false);
        interceptors.add(validador);
    }
}
```

La validación del XSD no reemplaza a la del dominio: las reglas que dependen de la base (un email repetido) o de varios campos siguen en el servicio, y llegan al cliente como Fault por el resolvedor.

### 4.8 Operaciones, búsquedas y paginación

En REST, cada operación es una combinación de URL y método. En SOAP, cada una es un par de elementos `…Request` / `…Response` del XSD y, por lo tanto, una operación del WSDL:

| Operación del paso Modelo | REST | SOAP |
|---|---|---|
| Listar | `GET /api/v1/clientes` | `listarClientesRequest` / `listarClientesResponse` |
| Obtener | `GET /api/v1/clientes/{id}` | `obtenerClienteRequest` / `obtenerClienteResponse` |
| Crear | `POST /api/v1/clientes` | `crearClienteRequest` / `crearClienteResponse` |
| Actualizar | `PUT /api/v1/clientes/{id}` | `actualizarClienteRequest` / `actualizarClienteResponse` |
| Borrar | `DELETE /api/v1/clientes/{id}` | `borrarClienteRequest` / `borrarClienteResponse` |
| Buscar por un atributo | `GET /api/v1/clientes/email/{email}` | `obtenerClientePorEmailRequest` / `…Response` |
| Sub‑recurso | `GET /api/v1/clientes/{id}/pedidos` | `listarPedidosDeClienteRequest` / `…Response` |

Un listado **paginado** recibe la página y el tamaño en la petición y devuelve los elementos con los totales:

```xml
<xs:element name="listarClientesRequest">
  <xs:complexType>
    <xs:sequence>
      <xs:element name="pagina" type="xs:int" minOccurs="0" default="0"/>
      <xs:element name="tamano" type="xs:int" minOccurs="0" default="20"/>
    </xs:sequence>
  </xs:complexType>
</xs:element>

<xs:element name="listarClientesResponse">
  <xs:complexType>
    <xs:sequence>
      <xs:element name="cliente" type="tns:cliente" minOccurs="0" maxOccurs="unbounded"/>
      <xs:element name="totalElementos" type="xs:long"/>
      <xs:element name="totalPaginas" type="xs:int"/>
    </xs:sequence>
  </xs:complexType>
</xs:element>
```

### 4.9 Pruebas

`MockWebServiceClient` envía mensajes al endpoint sin levantar un servidor HTTP y verifica la respuesta. Con `@WebServiceServerTest` (del starter de pruebas de Web Services) Spring Boot levanta solo la capa SOAP y deja listo el cliente, igual que `@WebMvcTest` con `MockMvc`.

```java
@WebServiceServerTest(ClienteEndpoint.class)
class ClienteEndpointTest {

    @Autowired
    private MockWebServiceClient client;

    @MockitoBean
    private ClienteService service;

    @Test
    void obtieneUnCliente() {
        given(service.obtener(7L)).willReturn(new Cliente(7L, "Ana Pérez", "ana@example.com"));

        Source request = new StringSource("""
                <obtenerClienteRequest xmlns="http://jers.org/apiclientes/clientes">
                  <id>7</id>
                </obtenerClienteRequest>""");

        client.sendRequest(RequestCreators.withPayload(request))
                .andExpect(ResponseMatchers.noFault())
                .andExpect(ResponseMatchers.xpath("//*[local-name()='nombre']").evaluatesTo("Ana Pérez"));
    }

    @Test
    void unClienteInexistenteEsUnFaultDelCliente() {
        given(service.obtener(99L)).willThrow(new RecursoNoEncontradoException("No existe el cliente 99"));

        client.sendRequest(RequestCreators.withPayload(new StringSource("""
                        <obtenerClienteRequest xmlns="http://jers.org/apiclientes/clientes">
                          <id>99</id>
                        </obtenerClienteRequest>""")))
                .andExpect(ResponseMatchers.clientOrSenderFault("No existe el cliente 99"));
    }
}
```

`ResponseMatchers` también trae `validPayload(xsd)`, que comprueba que la respuesta cumple el XSD: así una prueba detecta cuándo el código dejó de cumplir el contrato.

### 4.10 Consumir un servicio SOAP

Para llamar a otro servicio SOAP se usa `WebServiceTemplate`. Spring Boot no crea uno directamente, pero sí un `WebServiceTemplateBuilder` para armarlo con sus tiempos de espera.

```java
@Service
public class PaisesClient {

    private final WebServiceTemplate template;

    public PaisesClient(WebServiceTemplateBuilder builder) {
        this.template = builder.setDefaultUri("https://paises.example.com/ws").build();
    }

    public ObtenerPaisResponse obtener(String nombre) {
        ObtenerPaisRequest request = new ObtenerPaisRequest();
        request.setNombre(nombre);
        return (ObtenerPaisResponse) template.marshalSendAndReceive(request);
    }
}
```

El generador no crea clientes SOAP; esta sección es de referencia.

**Referencias**
- [Spring Web Services – Reference Documentation](https://docs.spring.io/spring-ws/docs/current/reference/html/)
- [Spring Web Services – API (Javadoc)](https://docs.spring.io/spring-ws/docs/current/api/)
- [Spring Boot – Web Services](https://docs.spring.io/spring-boot/reference/io/webservices.html)
- [Spring Guide – Producing a SOAP web service](https://spring.io/guides/gs/producing-web-service)
- [Spring Guide – Consuming a SOAP web service](https://spring.io/guides/gs/consuming-web-service)
- [Jakarta XML Binding 4.0](https://jakarta.ee/specifications/xml-binding/4.0/)
- [WS-I Basic Profile 1.1](https://www.ws-i.org/Profiles/BasicProfile-1.1.html)

---

## 5. REST y SOAP en el mismo proyecto

Con **REST y SOAP**, cada entidad se expone por las dos vías. Lo importante es que **comparten los servicios**: el controlador y el endpoint son dos adaptadores de entrada que llaman a los mismos casos de uso.

```text
                ┌──────────────────────┐
  JSON  ───────►│ ClienteController     │──┐
  /api/v1/...   └──────────────────────┘  │     ┌────────────────┐     ┌──────────────┐
                                           ├────►│ ClienteService │────►│ Repositorio  │
  XML   ───────►┌──────────────────────┐  │     └────────────────┘     └──────────────┘
  /ws           │ ClienteEndpoint       │──┘
                └──────────────────────┘
```

| | Vale para REST | Vale para SOAP |
|---|---|---|
| Servicios, entidades, repositorios y validaciones del dominio | Sí | Sí |
| Operaciones, búsquedas, sub‑recursos y paginación del paso Modelo | Sí | Sí, como operaciones del WSDL |
| DTO (records) y su mapper | Sí | No: usa las clases JAXB y su propio mapper |
| DTO de error o ProblemDetail | Sí | No: usa SOAP Fault con el mismo mensaje de cada caso |
| SpringDoc / Swagger UI | Sí | No: su contrato es el WSDL |
| HTTP Basic, API Key, JWT, OAuth2 Resource Server | Sí | Sí |
| Formulario con sesión, OAuth2 / OIDC Login | Sí | No |
| CORS | Sí | No hace falta |
| Seguridad por método (`@PreAuthorize`) | Sí | Sí, porque está en los servicios |

Por eso, con **REST y SOAP** el generador no bloquea nada: lo que solo sirve a REST se puede elegir y lleva la nota «Solo para la API REST». Con **SOAP** solo, esas opciones quedan deshabilitadas con su motivo.

Las rutas no chocan: REST vive en `/api/v1/**` y SOAP en `/ws/**`.

---

## 6. SOAP y la pila reactiva

Spring Web Services funciona sobre la **API de Servlet**: su punto de entrada es el `MessageDispatcherServlet`, y su procesamiento de mensajes es bloqueante. Un proyecto reactivo usa **WebFlux**, que corre sobre Netty sin contenedor de servlets, así que no hay dónde registrar ese servlet. Spring no ofrece una versión reactiva de Spring-WS.

Por eso el generador:

- Bloquea **SOAP** y **REST y SOAP** cuando «Reactivo» está activado, con el motivo.
- Si ya había SOAP elegido y se activa «Reactivo», vuelve a **REST** y lo avisa.
- Un borrador reactivo con SOAP, por ejemplo uno editado a mano, se abre con REST.

Si un proyecto necesita SOAP y mucha concurrencia, la alternativa es Spring MVC con **virtual threads** (Java 21 o superior), que el paso Proyecto ofrece en el estilo del código.

**Referencias**
- [Spring Framework – Spring WebFlux](https://docs.spring.io/spring-framework/reference/web/webflux.html)
- [Spring Web Services – Reference Documentation (capítulo «MessageDispatcherServlet»)](https://docs.spring.io/spring-ws/docs/current/reference/html/)
- [Spring Boot – Task Execution and Scheduling (virtual threads)](https://docs.spring.io/spring-boot/reference/features/task-execution-and-scheduling.html)

---

## 7. Seguridad con SOAP

Los endpoints SOAP son peticiones HTTP `POST` a `/ws`, así que pasan por la misma **cadena de filtros de Spring Security** que la API REST. Los métodos que leen una cabecera HTTP funcionan igual:

| Método del paso Seguridad | Con SOAP | Cómo envía la credencial el cliente SOAP |
|---|---|---|
| HTTP Basic | Sí | Cabecera `Authorization: Basic …` |
| API Key | Sí | Cabecera de la clave, por ejemplo `X-API-Key` |
| JWT propio | Sí | Cabecera `Authorization: Bearer …`; el login de JWT sigue siendo un endpoint REST |
| OAuth2 Resource Server | Sí | Cabecera `Authorization: Bearer …` |
| Seguridad por método | Sí | Se aplica en los servicios |
| Servidor de autorización propio | Sí | Emite los tokens que luego se envían en la cabecera |
| Formulario con sesión | No | Necesita un navegador que siga redirecciones y guarde la cookie |
| OAuth2 / OIDC Login | No | Igual: es un flujo de navegador |
| CORS | No hace falta | Los clientes SOAP no son navegadores |

Dos ajustes propios de SOAP:

- **CSRF**: una API sin sesión lo desactiva; si el proyecto tiene sesión por un login de navegador, el generador excluye `/ws/**` de la protección CSRF, porque un cliente SOAP no envía el token.
- **Errores de seguridad**: un `401` o `403` lo responde Spring Security antes de llegar a Spring-WS, así que llega como respuesta HTTP sin sobre SOAP. Los clientes SOAP lo manejan como error de transporte.

```java
@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    return http
            .securityMatcher("/api/**", "/ws/**")
            .authorizeHttpRequests(auth -> auth
                    .requestMatchers(HttpMethod.GET, "/ws/*.wsdl").permitAll()
                    .anyRequest().authenticated())
            .httpBasic(Customizer.withDefaults())
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .build();
}
```

Publicar el WSDL sin autenticación es opcional: facilita que el cliente genere su código, pero muestra el contrato a cualquiera.

**WS-Security** (firma, cifrado y `UsernameToken` dentro del sobre) va más allá: protege el mensaje y no solo el canal. Spring-WS lo implementa en el módulo `spring-ws-security` con `Wss4jSecurityInterceptor`. El generador no lo configura; si un cliente lo exige, se agrega ese módulo y el interceptor.

**Referencias**
- [Spring Security – Servlet Applications](https://docs.spring.io/spring-security/reference/servlet/index.html)
- [Spring Security – CSRF](https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html)
- [Spring Web Services – Reference Documentation (capítulo «Securing Your Web services with Spring-WS»)](https://docs.spring.io/spring-ws/docs/current/reference/html/)
- [OASIS – Web Services Security 1.1.1](https://docs.oasis-open.org/wss-m/wss/v1.1.1/wss-SOAPMessageSecurity-v1.1.1.html)

---

## 8. Arquitecturas y patrones

SOAP es compatible con todas las arquitecturas del paso **Arquitectura**: el endpoint es un **adaptador de entrada** más, igual que el controlador REST.

| Estilo | Dónde va lo de SOAP |
|---|---|
| Capas | Junto a los controladores: `controller/rest` y `controller/soap`, con su XSD en `resources/xsd` |
| Package-by-feature | En cada funcionalidad: `clientes/ClienteEndpoint`, `clientes/soap/…` |
| Hexagonal, Onion, Clean | En la infraestructura, como adaptador de entrada: `infrastructure/soap/…`. El núcleo no conoce JAXB ni Spring-WS |
| Vertical Slice | En cada caso de uso, junto a su controlador |
| Modulith | En la API pública de cada módulo |

Patrones relacionados:

- **Adapter**: el endpoint adapta el mensaje SOAP al caso de uso.
- **DTO** y **Mapper**: las clases JAXB son DTO del adaptador SOAP, con su propio mapper; no se reutilizan los records de REST.
- **Separated Interface**: en hexagonal, el endpoint depende del puerto de entrada, no del servicio concreto.

La regla de ArchUnit del generador se extiende: el núcleo no puede depender de `jakarta.xml.bind` ni de `org.springframework.ws`.

---

## 9. Postman con SOAP

Postman envía peticiones SOAP como cualquier `POST` con cuerpo XML:

| Campo | Valor |
|---|---|
| Método | `POST` |
| URL | `{{baseUrl}}/ws` |
| `Content-Type` | `text/xml; charset=utf-8` (SOAP 1.1) |
| `SOAPAction` | Vacío (`""`); Spring-WS elige la operación por el cuerpo |
| Cuerpo | *raw* → XML, con el sobre completo |

Al elegir XML, Postman agrega `Content-Type: application/xml`; hay que cambiarlo por `text/xml`, que es el que espera SOAP 1.1.

```xml
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                  xmlns:cli="http://jers.org/apiclientes/clientes">
  <soapenv:Body>
    <cli:crearClienteRequest>
      <cli:nombre>Ana Pérez</cli:nombre>
      <cli:email>ana@example.com</cli:email>
    </cli:crearClienteRequest>
  </soapenv:Body>
</soapenv:Envelope>
```

Las verificaciones se escriben sobre el XML de la respuesta:

```javascript
pm.test('Responde sin Fault', () => {
  pm.response.to.have.status(200);
  pm.expect(pm.response.text()).to.not.include('Fault>');
});
```

Con curl:

```bash
curl -s -X POST http://localhost:8080/ws \
  -H 'Content-Type: text/xml; charset=utf-8' \
  -d @crear-cliente.xml
```

En la colección que genera el generador:

- **SOAP**: una carpeta por entidad con una petición por operación.
- **REST y SOAP**: por entidad, una carpeta REST (JSON) y otra SOAP (XML).
- La autenticación de la colección sigue el método elegido en Seguridad; con SOAP solo se usan los que van por cabecera.

**Referencias**
- [Postman – Make HTTP calls using the SOAP protocol](https://learning.postman.com/docs/sending-requests/soap/making-soap-requests/)

---

## 10. Qué genera el generador

> Esta sección describe lo que generará el **generador (M9)** según lo elegido en **Proyecto → APIs**. Puede ajustarse cuando se implemente.

### 10.1 Con REST

- Un `@RestController` por entidad, con las operaciones, búsquedas, sub‑recursos y paginación del paso Modelo, en `/api/v1/…`.
- DTO de entrada y salida (records o clases, según el estilo del código) y su mapper.
- El manejador de errores (`@RestControllerAdvice`) con el DTO de error o ProblemDetail.
- La configuración de SpringDoc, si se eligió.
- Pruebas con `@WebMvcTest` y `MockMvc`.

### 10.2 Con SOAP

- `src/main/resources/xsd/<entidad>.xsd` por entidad, con un elemento `…Request` / `…Response` por operación y las restricciones del modelo.
- Las clases JAXB de cada mensaje y su `package-info.java`, escritas por el generador sin plugin de generación.
- Un `@Endpoint` por entidad que llama al mismo servicio que usaría REST.
- `WebServiceConfig` con un `DefaultWsdl11Definition` por entidad: el WSDL se publica en `/ws/<entidad>.wsdl`.
- `spring.webservices.path=/ws` en la configuración.
- El resolvedor de Faults, con los casos y mensajes configurados en el paso Modelo.
- `PayloadValidatingInterceptor` contra el XSD de cada entidad.
- Pruebas con `@WebServiceServerTest` y `MockWebServiceClient`.
- El grupo **Spring Web Services** del catálogo, que se agrega solo, y sin SpringDoc.

### 10.3 Con REST y SOAP

- Todo lo de 10.1 y 10.2, con los **mismos servicios**.
- SpringDoc, si se eligió, documenta solo `/api/**`.
- La seguridad cubre `/api/**` y `/ws/**`, con el WSDL (`GET /ws/*.wsdl`) público; lo que solo sirve a REST se aplica solo a REST.
- La colección Postman tiene, por entidad, una carpeta REST y otra SOAP.

### 10.4 Reglas que aplica el asistente

| Regla | Dónde |
|---|---|
| SOAP se bloquea en un proyecto reactivo; al activar «Reactivo» vuelve a REST | Proyecto |
| Spring Web Services entra solo con SOAP y no se puede desmarcar | Dependencias |
| SpringDoc se bloquea con solo SOAP; con REST y SOAP lleva la nota «Solo para la API REST» | Dependencias |
| Formulario, OIDC Login y CORS se bloquean con solo SOAP; con REST y SOAP llevan la nota | Seguridad |
| Cada método de seguridad indica en la administración si «Sirve para SOAP» | Administración → Seguridad |
| El DTO de error es solo para REST; SOAP responde con SOAP Fault | Modelo |
| La colección Postman usa sobres XML para SOAP | Opciones |

---

## 11. Referencias generales

- [Spring Web Services – Project](https://spring.io/projects/spring-ws)
- [Spring Web Services – Reference Documentation](https://docs.spring.io/spring-ws/docs/current/reference/html/)
- [Spring Boot – Web Services](https://docs.spring.io/spring-boot/reference/io/webservices.html)
- [Spring Boot – Servlet Web Applications](https://docs.spring.io/spring-boot/reference/web/servlet.html)
- [Spring Framework – Spring Web MVC](https://docs.spring.io/spring-framework/reference/web/webmvc.html)
- [Spring Guide – Producing a SOAP web service](https://spring.io/guides/gs/producing-web-service)
- [SOAP 1.1 (W3C Note)](https://www.w3.org/TR/2000/NOTE-SOAP-20000508/)
- [SOAP 1.2 Part 1 (W3C)](https://www.w3.org/TR/soap12-part1/)
- [WSDL 1.1 (W3C Note)](https://www.w3.org/TR/2001/NOTE-wsdl-20010315)
- [Jakarta XML Binding 4.0](https://jakarta.ee/specifications/xml-binding/4.0/)
- [RFC 9110 – HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110)
- [RFC 9457 – Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)
- [OpenAPI Specification 3.1](https://spec.openapis.org/oas/v3.1.0)
- [SpringDoc OpenAPI](https://springdoc.org/)
- Documento relacionado: [Seguridad en Spring Boot 4](seguridad-spring-boot.md)
- Documento relacionado: [Pruebas en Java y Spring Boot](pruebas-unitarias-java-spring-boot.md)
- Documento relacionado: [Arquitecturas de software](01-arquitecturas-de-software.md)
