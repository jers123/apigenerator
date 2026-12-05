# Seguridad en Spring Boot 4 con Spring Security 7

<!-- resumen: Los métodos del paso Seguridad con Spring Security 7: qué es cada uno, cómo se configura y se prueba, cuáles sirven con SOAP y qué genera el generador. -->
<!-- categoría: Spring Boot -->

Guía de los métodos de seguridad que ofrece el paso **Seguridad** del generador: qué es cada uno, cómo funciona, qué dependencias necesita, cómo se configura y cómo se prueba. Cada sección termina con sus referencias oficiales.

> **Versiones.** Escrita para **Spring Boot 4.1** (el parent del catálogo es 4.1.2), que trae **Spring Security 7.1** y Java 17 o superior. El código usa el DSL con lambdas, el único que existe desde Spring Security 7.
>
> **Código.** Los ejemplos son de proyectos **servlet** (Spring MVC). Cada método termina con una nota de lo que cambia en un proyecto **reactivo** (WebFlux).

## Índice

1. [Conceptos básicos](#1-conceptos-básicos)
   - [1.6 APIs SOAP](#16-apis-soap)
2. [Autenticación de la API](#2-autenticación-de-la-api)
   - [2.1 HTTP Basic](#21-http-basic)
   - [2.2 API Key](#22-api-key)
   - [2.3 JWT propio](#23-jwt-propio)
   - [2.4 OAuth2 Resource Server](#24-oauth2-resource-server)
3. [Inicio de sesión en navegador](#3-inicio-de-sesión-en-navegador)
   - [3.1 Formulario con sesión](#31-formulario-con-sesión)
   - [3.2 OAuth2 / OIDC Login](#32-oauth2--oidc-login)
4. [Complementos](#4-complementos)
   - [4.1 Seguridad por método (@PreAuthorize)](#41-seguridad-por-método-preauthorize)
   - [4.2 CORS](#42-cors)
5. [Emisor de tokens](#5-emisor-de-tokens)
   - [5.1 Servidor de autorización propio](#51-servidor-de-autorización-propio)
   - [5.2 Proveedores externos](#52-proveedores-externos)
6. [Cómo elegir](#6-cómo-elegir)
7. [Qué genera el generador](#7-qué-genera-el-generador)
8. [Otros métodos de Spring Security](#8-otros-métodos-de-spring-security)
9. [Referencias generales](#9-referencias-generales)

---

## 1. Conceptos básicos

### 1.1 Autenticación y autorización

- **Autenticación**: saber **quién** hace la petición (usuario y contraseña, una clave, un token).
- **Autorización**: decidir si **puede** hacer lo que pide (roles, permisos, scopes).

Los métodos de las secciones 2 y 3 resuelven la autenticación. La autorización se escribe con `authorizeHttpRequests` (por URL) y, si se elige el complemento de la sección 4.1, con `@PreAuthorize` (por método).

### 1.2 La cadena de filtros

Spring Security funciona como una **cadena de filtros** que se ejecuta antes de llegar al controlador. Cada método de autenticación agrega su filtro: `BasicAuthenticationFilter`, `BearerTokenAuthenticationFilter`, `UsernamePasswordAuthenticationFilter`, etc. Al final, `AuthorizationFilter` aplica las reglas de acceso.

```text
Petición ─► CorsFilter ─► CsrfFilter ─► [filtro de autenticación] ─► AuthorizationFilter ─► Controlador
                                               │                           │
                                     401 si las credenciales      403 si no tiene permiso
                                        no son válidas
```

Un proyecto puede tener **varias cadenas** (`SecurityFilterChain`), cada una con su `securityMatcher` y su `@Order`. Así conviven una API sin sesión (`/api/**`) y unas páginas con login (el resto).

### 1.3 Servlet y reactivo

| | Servlet (Spring MVC) | Reactivo (WebFlux) |
|---|---|---|
| Configuración | `HttpSecurity` → `SecurityFilterChain` | `ServerHttpSecurity` → `SecurityWebFilterChain` |
| Reglas por URL | `authorizeHttpRequests` | `authorizeExchange` |
| Usuarios | `UserDetailsService` | `ReactiveUserDetailsService` |
| Seguridad por método | `@EnableMethodSecurity` | `@EnableReactiveMethodSecurity` |
| Pruebas | `MockMvc` / `MockMvcTester` | `WebTestClient` |

### 1.4 Dependencias base

Cualquier método de seguridad agrega estas dos dependencias, que el generador toma de la «base» del catálogo de seguridad:

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-security</artifactId>
</dependency>
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-security-test</artifactId>
    <scope>test</scope>
</dependency>
```

```groovy
implementation 'org.springframework.boot:spring-boot-starter-security'
testImplementation 'org.springframework.boot:spring-boot-starter-security-test'
```

Sin versión: la fija el parent de Spring Boot.

> En Spring Boot 4 los starters de OAuth2 cambiaron de nombre: `spring-boot-starter-oauth2-resource-server` pasó a `spring-boot-starter-security-oauth2-resource-server`, y lo mismo ocurrió con `-oauth2-client` y `-oauth2-authorization-server`. Los nombres viejos siguen publicados, pero están deprecados.

### 1.5 Lo que cambió en Spring Security 7

- **Solo DSL con lambdas**: se quitó `and()` de `HttpSecurity`, y también `authorizeRequests` en favor de `authorizeHttpRequests`.
- **`PathPatternRequestMatcher` por defecto**: `AntPathRequestMatcher` y `MvcRequestMatcher` ya no existen. Las rutas de `requestMatchers(...)` son absolutas, sin el context path.
- **Spring Authorization Server forma parte de Spring Security**. El artefacto sigue siendo `org.springframework.security:spring-security-oauth2-authorization-server`, ahora con versión 7.
- **El servidor de autorización usa PKCE por defecto**, y se quitó el grant `password` de OAuth 2.0.
- **Autenticación multifactor (MFA)** integrada, con `@EnableMultiFactorAuthentication`.
- **CSRF para SPA** con `csrf((csrf) -> csrf.spa())`.

**Referencias**

- [What's New in Spring Security 7.0](https://docs.spring.io/spring-security/reference/7.0/whats-new.html)
- [Spring Security: arquitectura](https://docs.spring.io/spring-security/reference/servlet/architecture.html)
- [Spring Boot: Spring Security](https://docs.spring.io/spring-boot/reference/web/spring-security.html)
- [Spring Boot 4.0 Migration Guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)
- [Spring Authorization Server moving to Spring Security 7.0](https://spring.io/blog/2025/09/11/spring-authorization-server-moving-to-spring-security-7-0)

### 1.6 APIs SOAP

Si en el paso **Proyecto** se elige **SOAP** o **REST y SOAP**, los endpoints SOAP se publican en `/ws` con Spring Web Services. Son peticiones `POST` comunes, así que pasan por la **misma cadena de filtros** que la API REST: la autenticación y la autorización se configuran igual, con `/ws/**` en el `securityMatcher` de la cadena de la API.

No todos los métodos sirven. Los que leen una cabecera HTTP sí; los que necesitan un navegador que siga redirecciones y guarde una cookie, no.

| Método | Con SOAP | Por qué |
|---|---|---|
| HTTP Basic | Sí | El cliente SOAP envía `Authorization: Basic …` |
| API Key | Sí | Envía la cabecera de la clave, por ejemplo `X-API-Key` |
| JWT propio | Sí | Envía `Authorization: Bearer …`; el login (`POST /api/auth/login`) sigue siendo REST |
| OAuth2 Resource Server | Sí | Envía `Authorization: Bearer …` con el token del emisor |
| Formulario con sesión | No | Es un flujo de navegador |
| OAuth2 / OIDC Login | No | Es un flujo de navegador |
| Seguridad por método | Sí | `@PreAuthorize` está en los servicios, que REST y SOAP comparten |
| CORS | No hace falta | Los clientes SOAP no son navegadores |
| Servidor de autorización propio | Sí | Emite los tokens que el cliente envía en la cabecera |

Cada método del catálogo declara si sirve con SOAP en la casilla **«Sirve para SOAP»** de la administración de seguridad (el campo `soapSupported` de `security.json`). Si un método no lo declara, vale lo de su rol: sí, salvo los inicios de sesión en navegador. §7.1 explica qué hace el paso Seguridad con esa marca.

Dos ajustes propios de SOAP:

- **CSRF:** la cadena de la API no tiene sesión y lo desactiva. Si además hay una cadena con sesión, `/ws/**` queda fuera de ella, porque un cliente SOAP no envía el token CSRF.
- **Errores de seguridad:** un `401` o un `403` lo responde Spring Security antes de llegar a Spring Web Services, así que llega como respuesta HTTP sin sobre SOAP, no como SOAP Fault.

**WS-Security** (firma, cifrado y `UsernameToken` dentro del sobre) es otra cosa: protege el mensaje y no solo el canal, y se configura con el módulo `spring-ws-security`. El generador no lo incluye.

**Referencias**

- [REST y SOAP en Spring Boot 4 — Seguridad con SOAP](rest-y-soap.md#7-seguridad-con-soap)
- [Spring Web Services — Reference Documentation](https://docs.spring.io/spring-ws/docs/current/reference/html/)
- [OASIS — Web Services Security 1.1.1](https://docs.oasis-open.org/wss-m/wss/v1.1.1/wss-SOAPMessageSecurity-v1.1.1.html)

---

## 2. Autenticación de la API

Cómo se identifica quien llama a la API REST. En el paso Seguridad se elige **uno** o **Ninguna**, y con Ninguna la API queda pública. Todos estos métodos son **sin estado**: no usan sesión ni cookies, así que CSRF se desactiva en la cadena de la API.

### 2.1 HTTP Basic

#### Qué es y cuándo conviene

Quien llama envía usuario y contraseña en **cada** petición, en la cabecera `Authorization: Basic base64(usuario:contraseña)`. Está definido en el RFC 7617.

- **Conviene** para APIs internas, herramientas de administración, prototipos y comunicación entre servicios en una red de confianza.
- **No conviene** para APIs públicas o expuestas a navegadores: la contraseña viaja en cada petición, codificada en Base64 pero **no cifrada**. Exige **HTTPS** siempre.

#### Flujo

```text
Cliente                                   API
  │  GET /api/clientes                     │
  │  Authorization: Basic dXNlcjpwYXNz     │
  │ ─────────────────────────────────────► │  BasicAuthenticationFilter decodifica,
  │                                        │  UserDetailsService busca el usuario,
  │                                        │  PasswordEncoder compara la contraseña
  │ ◄───────────────────────────────────── │  200, o 401 con WWW-Authenticate: Basic
```

#### Dependencias

Solo las de la base (§1.4).

#### Configuración

```yaml
app:
  security:
    users:
      - username: ${APP_USER:user}
        password: ${APP_USER_PASSWORD}
        roles: USER
      - username: ${APP_ADMIN:admin}
        password: ${APP_ADMIN_PASSWORD}
        roles: ADMIN
```

Spring Boot ofrece `spring.security.user.name` y `spring.security.user.password` para **un** solo usuario. Esa configuración automática desaparece cuando el proyecto declara su propio `UserDetailsService`.

#### Código

```java
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http) throws Exception {
        http
            .authorizeHttpRequests((authorize) -> authorize
                .requestMatchers("/actuator/health").permitAll()
                .anyRequest().authenticated())
            .httpBasic(Customizer.withDefaults())
            .csrf((csrf) -> csrf.disable())
            .sessionManagement((session) -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        return http.build();
    }

    @Bean
    UserDetailsService userDetailsService(PasswordEncoder encoder,
                                          @Value("${APP_USER_PASSWORD}") String password) {
        UserDetails user = User.withUsername("user")
            .password(encoder.encode(password))
            .roles("USER")
            .build();
        return new InMemoryUserDetailsManager(user);
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }
}
```

`createDelegatingPasswordEncoder()` guarda las contraseñas con prefijo, por ejemplo `{bcrypt}$2a$10$...`. Eso permite cambiar de algoritmo más adelante sin invalidar las contraseñas que ya existen.

#### En reactivo

`ServerHttpSecurity` con `.httpBasic(Customizer.withDefaults())` y `.authorizeExchange(...)`. Los usuarios se declaran con `MapReactiveUserDetailsService`. Para no crear sesión se usa `.securityContextRepository(NoOpServerSecurityContextRepository.getInstance())`.

#### Pruebas

```java
@WebMvcTest(ClienteController.class)
@Import(SecurityConfig.class)
class ClienteControllerSecurityTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void withoutCredentialsReturns401() {
        assertThat(mvc.get().uri("/api/clientes")).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void withValidCredentialsReturns200() {
        assertThat(mvc.get().uri("/api/clientes").with(httpBasic("user", "secreto")))
            .hasStatusOk();
    }
}
```

`httpBasic(...)` viene de `SecurityMockMvcRequestPostProcessors`. Para probar solo la autorización, sin contraseña, sirve `@WithMockUser(roles = "ADMIN")`.

#### Errores comunes

- Usarlo sin HTTPS.
- Dejar la contraseña en el `application.yml` en lugar de una variable de entorno.
- Olvidar `STATELESS`: el servidor crea una sesión que nadie usa.
- Llamar a la API desde un navegador y que aparezca el diálogo nativo de login. Ocurre porque la respuesta 401 trae la cabecera `WWW-Authenticate: Basic`.

#### Referencias

- [Spring Security: Basic Authentication](https://docs.spring.io/spring-security/reference/servlet/authentication/passwords/basic.html)
- [Spring Security: almacenamiento de contraseñas](https://docs.spring.io/spring-security/reference/features/authentication/password-storage.html)
- [RFC 7617 — The 'Basic' HTTP Authentication Scheme](https://www.rfc-editor.org/rfc/rfc7617)

### 2.2 API Key

#### Qué es y cuándo conviene

Quien llama envía una **clave fija** en una cabecera, por ejemplo `X-API-Key: 7f3c...`. La clave identifica a una **aplicación**, no a una persona.

- **Conviene** para integraciones máquina a máquina sencillas: webhooks, servicios internos o un cliente conocido.
- **No conviene** cuando hay que saber **qué usuario** hace cada acción, ni cuando la clave podría quedar expuesta en un navegador o en una app móvil.

Spring Security **no trae** un filtro de API Key: se arma con sus piezas genéricas, `AuthenticationFilter`, `AuthenticationConverter` y `AuthenticationManager`.

#### Flujo

```text
Cliente                                   API
  │  GET /api/clientes                     │
  │  X-API-Key: 7f3c...                    │
  │ ─────────────────────────────────────► │  AuthenticationConverter lee la cabecera,
  │                                        │  AuthenticationManager la compara en
  │                                        │  tiempo constante con la configurada
  │ ◄───────────────────────────────────── │  200, o 401 si falta o no coincide
```

#### Dependencias

Solo las de la base (§1.4).

#### Configuración

```yaml
app:
  security:
    api-key:
      header: X-API-Key
      value: ${API_KEY}
```

#### Código

```java
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http,
                                    @Value("${app.security.api-key.header}") String header,
                                    @Value("${app.security.api-key.value}") String expected) throws Exception {
        AuthenticationEntryPoint unauthorized = new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED);

        AuthenticationConverter converter = (request) -> {
            String key = request.getHeader(header);
            return key == null ? null : UsernamePasswordAuthenticationToken.unauthenticated("api-client", key);
        };
        AuthenticationManager manager = (authentication) -> {
            byte[] given = String.valueOf(authentication.getCredentials()).getBytes(StandardCharsets.UTF_8);
            if (!MessageDigest.isEqual(given, expected.getBytes(StandardCharsets.UTF_8))) {
                throw new BadCredentialsException("API Key inválida");
            }
            return UsernamePasswordAuthenticationToken.authenticated(
                "api-client", null, AuthorityUtils.createAuthorityList("ROLE_API"));
        };

        AuthenticationFilter apiKeyFilter = new AuthenticationFilter(manager, converter);
        apiKeyFilter.setSuccessHandler((request, response, authentication) -> { });
        apiKeyFilter.setFailureHandler(new AuthenticationEntryPointFailureHandler(unauthorized));

        http
            .authorizeHttpRequests((authorize) -> authorize
                .requestMatchers("/actuator/health").permitAll()
                .anyRequest().authenticated())
            .addFilterBefore(apiKeyFilter, AuthorizationFilter.class)
            .exceptionHandling((exceptions) -> exceptions.authenticationEntryPoint(unauthorized))
            .csrf((csrf) -> csrf.disable())
            .sessionManagement((session) -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        return http.build();
    }
}
```

- Si la cabecera no viene, el conversor devuelve `null` y la petición sigue sin autenticar. Entonces `AuthorizationFilter` la rechaza con 401.
- `MessageDigest.isEqual` compara en **tiempo constante**, para no revelar por el tiempo de respuesta cuántos caracteres coinciden.

#### En reactivo

Se usa `AuthenticationWebFilter` con un `ReactiveAuthenticationManager` y un `ServerAuthenticationConverter` que devuelve `Mono.empty()` cuando no hay cabecera. Se agrega con `.addFilterAt(filtro, SecurityWebFiltersOrder.AUTHENTICATION)`.

#### Pruebas

```java
@Test
void withTheRightKeyReturns200() {
    assertThat(mvc.get().uri("/api/clientes").header("X-API-Key", "clave-de-prueba")).hasStatusOk();
}

@Test
void withAWrongKeyReturns401() {
    assertThat(mvc.get().uri("/api/clientes").header("X-API-Key", "otra")).hasStatus(HttpStatus.UNAUTHORIZED);
}
```

La clave de prueba va en `src/test/resources/application.yml` o con `@TestPropertySource(properties = "app.security.api-key.value=clave-de-prueba")`.

#### Errores comunes

- **No cambiar el manejador de éxito de `AuthenticationFilter`.** El que trae por defecto redirige, así que la API respondería con un 302 en vez de procesar la petición.
- Comparar con `equals`, que no es de tiempo constante.
- Enviar la clave en la URL (`?api_key=`): queda en los logs de proxies y servidores.
- Una sola clave compartida por todos los clientes: no se puede revocar a uno sin afectar a los demás.

#### Referencias

- [Spring Security: arquitectura de autenticación (`AuthenticationManager`, `AuthenticationProvider`)](https://docs.spring.io/spring-security/reference/servlet/authentication/architecture.html)
- [Spring Security: filtros personalizados](https://docs.spring.io/spring-security/reference/servlet/configuration/java.html)
- [OWASP API Security Top 10 — API2: Broken Authentication](https://owasp.org/API-Security/editions/2023/en/0xa2-broken-authentication/)

### 2.3 JWT propio

#### Qué es y cuándo conviene

El proyecto **emite** tokens JWT firmados en un endpoint de login y los **valida** en cada petición. El cliente cambia usuario y contraseña por un token y después solo envía `Authorization: Bearer <token>`.

- **Conviene** para una API con sus propios usuarios, sin un proveedor de identidad, consumida por un front (Angular, móvil) o por otros servicios.
- **No conviene** si ya hay un proveedor de identidad (§2.4), si se necesita revocar tokens al instante (un JWT es válido hasta que vence) o si hay muchas APIs que deban confiar en el mismo emisor.

Para validar, Spring Security reutiliza el soporte de **Resource Server**, con una clave propia en lugar de un emisor externo. Para emitir, usa `JwtEncoder` (Nimbus).

#### Flujo

```text
Cliente                                   API
  │  POST /api/auth/login                  │
  │  {"username":"ana","password":"…"}     │
  │ ─────────────────────────────────────► │  AuthenticationManager valida al usuario
  │ ◄───────────────────────────────────── │  {"accessToken":"eyJ…","expiresIn":3600}
  │                                        │
  │  GET /api/clientes                     │
  │  Authorization: Bearer eyJ…            │
  │ ─────────────────────────────────────► │  BearerTokenAuthenticationFilter:
  │                                        │  JwtDecoder verifica la firma y el vencimiento
  │ ◄───────────────────────────────────── │  200, o 401 si el token no es válido
```

#### Dependencias

Las de la base (§1.4), más:

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-security-oauth2-resource-server</artifactId>
</dependency>
```

```groovy
implementation 'org.springframework.boot:spring-boot-starter-security-oauth2-resource-server'
```

Trae `spring-security-oauth2-jose` y Nimbus, que sirven tanto para firmar como para verificar.

#### Configuración

```yaml
app:
  security:
    jwt:
      secret: ${JWT_SECRET}     # al menos 32 bytes para HS256
      expiration: 1h
      issuer: mi-api
```

#### Código

```java
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http) throws Exception {
        http
            .authorizeHttpRequests((authorize) -> authorize
                .requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
                .anyRequest().authenticated())
            .oauth2ResourceServer((resourceServer) -> resourceServer.jwt(Customizer.withDefaults()))
            .csrf((csrf) -> csrf.disable())
            .sessionManagement((session) -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        return http.build();
    }

    @Bean
    JwtEncoder jwtEncoder(@Value("${app.security.jwt.secret}") String secret) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(secretKey(secret)));
    }

    @Bean
    JwtDecoder jwtDecoder(@Value("${app.security.jwt.secret}") String secret) {
        return NimbusJwtDecoder.withSecretKey(secretKey(secret)).macAlgorithm(MacAlgorithm.HS256).build();
    }

    /** Los roles van en el claim "roles" y ya traen el prefijo ROLE_. */
    @Bean
    JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtGrantedAuthoritiesConverter authorities = new JwtGrantedAuthoritiesConverter();
        authorities.setAuthoritiesClaimName("roles");
        authorities.setAuthorityPrefix("");
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(authorities);
        return converter;
    }

    @Bean
    AuthenticationManager authenticationManager(UserDetailsService users, PasswordEncoder encoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(users);
        provider.setPasswordEncoder(encoder);
        return new ProviderManager(provider);
    }

    private static SecretKey secretKey(String secret) {
        return new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }
}
```

```java
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtEncoder jwtEncoder;
    private final Duration expiration;
    private final String issuer;

    // constructor con @Value("${app.security.jwt.expiration}") y @Value("${app.security.jwt.issuer}")

    @PostMapping("/login")
    public TokenResponse login(@RequestBody @Valid LoginRequest request) {
        Authentication user = authenticationManager.authenticate(
            UsernamePasswordAuthenticationToken.unauthenticated(request.username(), request.password()));
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer(issuer)
            .subject(user.getName())
            .issuedAt(now)
            .expiresAt(now.plus(expiration))
            .claim("roles", user.getAuthorities().stream().map(GrantedAuthority::getAuthority).toList())
            .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new TokenResponse(token, "Bearer", expiration.toSeconds());
    }
}
```

Si las credenciales no son válidas, `authenticate` lanza `BadCredentialsException`. El manejador de errores del proyecto la convierte en 401.

#### En reactivo

- **Decodificador:** `NimbusReactiveJwtDecoder.withSecretKey(...)`.
- **Cadena:** `.oauth2ResourceServer((rs) -> rs.jwt(Customizer.withDefaults()))` sobre `ServerHttpSecurity`.
- **Roles:** el conversor se envuelve en `ReactiveJwtAuthenticationConverterAdapter`.
- **Login:** el endpoint usa `UserDetailsRepositoryReactiveAuthenticationManager`, que devuelve `Mono<Authentication>`.

#### Pruebas

```java
@Test
void aValidTokenReachesTheEndpoint() {
    assertThat(mvc.get().uri("/api/clientes")
            .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER"))))
        .hasStatusOk();
}

@Test
void withoutTokenReturns401() {
    assertThat(mvc.get().uri("/api/clientes")).hasStatus(HttpStatus.UNAUTHORIZED);
}
```

`jwt()` crea la autenticación sin firmar ni decodificar nada. Para el endpoint de login conviene una prueba de integración que pida el token y lo use en la siguiente petición.

#### Errores comunes

- **Secreto corto:** HS256 necesita al menos 256 bits, y con menos `NimbusJwtEncoder` falla. Tampoco debe ir en el repositorio.
- **Tokens sin vencimiento o muy largos:** un JWT no se puede revocar.
- **Roles en el claim `scope`:** se convierten en `SCOPE_ROLE_USER` y `hasRole("USER")` falla. Por eso el ejemplo usa el claim `roles` y el conversor.
- **Varias instancias de la API:** con HS256 todas comparten el secreto. Si hay varios servicios, conviene RSA (clave pública para validar) o un emisor (§5).

#### Referencias

- [Spring Security: OAuth 2.0 Resource Server JWT](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html)
- [Spring Security: JWT en reactivo](https://docs.spring.io/spring-security/reference/reactive/oauth2/resource-server/jwt.html)
- [RFC 7519 — JSON Web Token (JWT)](https://www.rfc-editor.org/rfc/rfc7519)
- [RFC 6750 — Bearer Token Usage](https://www.rfc-editor.org/rfc/rfc6750)
- [RFC 8725 — JWT Best Current Practices](https://www.rfc-editor.org/rfc/rfc8725)

### 2.4 OAuth2 Resource Server

#### Qué es y cuándo conviene

La API **no emite** tokens: **valida** los que emite un **servidor de autorización**, sea el propio (§5.1) o un proveedor externo (§5.2). Con la `issuer-uri`, Spring Security descarga la configuración del emisor (`/.well-known/openid-configuration`) y sus claves públicas (JWKS), y verifica la firma, el emisor y el vencimiento de cada token.

- **Conviene** cuando la identidad la gestiona otro sistema (Keycloak, Entra ID, Auth0…), cuando varias APIs confían en el mismo emisor o en arquitecturas de microservicios.
- **No conviene** para un proyecto pequeño sin proveedor: ahí basta con JWT propio (§2.3).

Necesita un **emisor de tokens** (§5).

#### Flujo

```text
Cliente            Servidor de autorización              API
  │  pide un token           │                             │
  │ ───────────────────────► │                             │
  │ ◄─────────────────────── │  access_token (JWT)         │
  │                                                         │
  │  GET /api/clientes   Authorization: Bearer eyJ…         │
  │ ──────────────────────────────────────────────────────► │  verifica la firma con el JWKS
  │                                                         │  del emisor (lo descarga y
  │                                                         │  guarda en caché), el emisor,
  │ ◄────────────────────────────────────────────────────── │  el vencimiento y la audiencia
```

#### Dependencias

Las de la base (§1.4), más `spring-boot-starter-security-oauth2-resource-server`, igual que en §2.3.

#### Configuración

```yaml
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: ${OAUTH2_ISSUER_URI}   # p. ej. https://kc.example.com/realms/myrealm
          audiences: mi-api                  # opcional: exige este valor en el claim "aud"
```

Con esto, Spring Boot crea el `JwtDecoder`. Basta con `.oauth2ResourceServer((rs) -> rs.jwt(Customizer.withDefaults()))` en la cadena.

#### Código

```java
@Bean
SecurityFilterChain apiSecurity(HttpSecurity http) throws Exception {
    http
        .authorizeHttpRequests((authorize) -> authorize
            .requestMatchers(HttpMethod.GET, "/api/**").hasAuthority("SCOPE_read")
            .anyRequest().authenticated())
        .oauth2ResourceServer((resourceServer) -> resourceServer.jwt(Customizer.withDefaults()))
        .csrf((csrf) -> csrf.disable())
        .sessionManagement((session) -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
    return http.build();
}
```

Por defecto, los scopes del claim `scope` (o `scp`) se convierten en autoridades `SCOPE_<scope>`. Si el proveedor pone los roles en otro claim, se necesita un `JwtAuthenticationConverter` como el de §2.3. Cada proveedor lo hace distinto; los casos están en §5.2.

#### En reactivo

`ServerHttpSecurity` con `.oauth2ResourceServer((rs) -> rs.jwt(Customizer.withDefaults()))`. Spring Boot crea un `ReactiveJwtDecoder` con las mismas propiedades.

#### Pruebas

```java
@WebMvcTest(ClienteController.class)
@Import(SecurityConfig.class)
class ClienteControllerSecurityTest {

    @Autowired
    MockMvcTester mvc;

    @MockitoBean
    JwtDecoder jwtDecoder;   // evita contactar al emisor real

    @Test
    void withTheReadScopeReturns200() {
        assertThat(mvc.get().uri("/api/clientes").with(jwt().jwt((token) -> token.claim("scope", "read"))))
            .hasStatusOk();
    }
}
```

#### Errores comunes

- **`issuer-uri` mal escrita:** tiene que coincidir **exactamente** con el claim `iss`, incluida la barra final (en Auth0 termina en `/`).
- **Tokens de otro tipo:** el ID token o un access token opaco no se validan como JWT. En Entra ID, además, los tokens 1.0 tienen otro emisor.
- **No validar la audiencia:** sin `audiences`, se aceptaría un token del mismo emisor emitido para otra aplicación.
- **El emisor inaccesible al arrancar o en las pruebas:** conviene simular el `JwtDecoder` en las pruebas.

#### Referencias

- [Spring Security: OAuth 2.0 Resource Server JWT](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html)
- [Spring Boot: OAuth2 Resource Server](https://docs.spring.io/spring-boot/reference/web/spring-security.html)
- [RFC 6749 — The OAuth 2.0 Authorization Framework](https://www.rfc-editor.org/rfc/rfc6749)
- [RFC 9700 — Best Current Practice for OAuth 2.0 Security](https://www.rfc-editor.org/rfc/rfc9700)
- [OpenID Connect Discovery 1.0](https://openid.net/specs/openid-connect-discovery-1_0.html)

---

## 3. Inicio de sesión en navegador

Páginas en las que una **persona** inicia sesión. A diferencia de la API, aquí hay **sesión** (cookie `JSESSIONID` o `SESSION`) y **CSRF activo**. En el paso Seguridad se elige uno o «Sin inicio de sesión».

Si el proyecto tiene a la vez autenticación de la API y login, el generador escribe **dos cadenas**:
- `@Order(1)`, con `securityMatcher("/api/**")`, sin estado;
- la segunda para el resto, con sesión.

### 3.1 Formulario con sesión

#### Qué es y cuándo conviene

Una página de login con usuario y contraseña. Si los datos son válidos, el servidor crea una **sesión** y el navegador la mantiene con una cookie.

- **Conviene** para aplicaciones web clásicas, paneles de administración y aplicaciones renderizadas en el servidor.
- **No conviene** como único mecanismo para clientes que no son navegadores (apps móviles, otros servicios).

#### Flujo

```text
Navegador                                 Servidor
  │  GET /clientes                         │
  │ ─────────────────────────────────────► │  no hay sesión → 302 a /login
  │  POST /login (usuario, clave, _csrf)   │
  │ ─────────────────────────────────────► │  UsernamePasswordAuthenticationFilter
  │ ◄───────────────────────────────────── │  302 a /clientes + Set-Cookie: JSESSIONID
  │  GET /clientes  Cookie: JSESSIONID     │
  │ ─────────────────────────────────────► │  la sesión trae el SecurityContext → 200
```

#### Dependencias

Solo las de la base (§1.4).

#### Configuración

Los usuarios se declaran igual que en HTTP Basic (§2.1). Para la sesión:

```yaml
server:
  servlet:
    session:
      timeout: 30m
      cookie:
        http-only: true
        secure: true        # solo en HTTPS
        same-site: lax
```

#### Código

```java
@Bean
SecurityFilterChain webSecurity(HttpSecurity http) throws Exception {
    http
        .authorizeHttpRequests((authorize) -> authorize
            .requestMatchers("/login", "/css/**", "/js/**").permitAll()
            .anyRequest().authenticated())
        .formLogin(Customizer.withDefaults())              // página /login generada por Spring
        .logout((logout) -> logout.logoutSuccessUrl("/login?logout"));
    return http.build();
}
```

Para una página propia: `.formLogin((form) -> form.loginPage("/login").permitAll())`, y la plantilla debe enviar el token CSRF.

#### En reactivo

`ServerHttpSecurity` con `.formLogin(Customizer.withDefaults())` y `.logout(...)`. La sesión la guarda `WebSessionServerSecurityContextRepository`, que es el valor por defecto.

#### Pruebas

```java
@Test
void loginWithValidCredentialsRedirects() {
    assertThat(mvc.perform(formLogin().user("user").password("secreto")))
        .hasStatus3xxRedirection()
        .hasRedirectedUrl("/");
}

@Test
void anAuthenticatedUserSeesThePage() {
    assertThat(mvc.get().uri("/clientes").with(user("ana").roles("USER"))).hasStatusOk();
}

@Test
void postsNeedCsrf() {
    assertThat(mvc.post().uri("/clientes").with(user("ana")).with(csrf())).hasStatus3xxRedirection();
}
```

`formLogin()` viene de `SecurityMockMvcRequestBuilders`. `user()` y `csrf()` vienen de `SecurityMockMvcRequestPostProcessors`.

#### Errores comunes

- **Desactivar CSRF** en una aplicación con sesión: la deja expuesta a CSRF.
- **Cookie sin `Secure` en producción**, o `SameSite=None` sin necesidad.
- **No invalidar la sesión al cerrar sesión:** `logout` lo hace por defecto, pero no un endpoint propio.
- **Varias instancias sin sesión compartida:** se necesita Spring Session (Redis, JDBC) o afinidad en el balanceador.

#### Referencias

- [Spring Security: Form Login](https://docs.spring.io/spring-security/reference/servlet/authentication/passwords/form.html)
- [Spring Security: CSRF](https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html)
- [Spring Security: Session Management](https://docs.spring.io/spring-security/reference/servlet/authentication/session-management.html)
- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

### 3.2 OAuth2 / OIDC Login

#### Qué es y cuándo conviene

Las personas inician sesión **en un proveedor de identidad** (Keycloak, Google, Entra ID…) o en el servidor de autorización propio, y vuelven a la aplicación ya identificadas. La aplicación actúa como **cliente OAuth2** con el flujo *authorization code*, que Spring Security ejecuta con **PKCE**. Con **OpenID Connect** recibe además un **ID token** con los datos de la persona.

- **Conviene** para «Iniciar sesión con Google o Microsoft», para usar el inicio de sesión único de la empresa y para no guardar contraseñas en el proyecto.
- **No conviene** si las personas no tienen cuenta en ningún proveedor y no se quiere operar uno.

Necesita un **emisor** (§5), salvo GitHub, que no usa OIDC y cuyas URL ya conoce Spring Boot.

#### Flujo

```text
Navegador                 Aplicación (cliente)              Proveedor (OIDC)
  │  GET /clientes             │                                   │
  │ ─────────────────────────► │  sin sesión → 302 a                │
  │                            │  /oauth2/authorization/keycloak    │
  │ ◄───────────────────────── │  302 al proveedor (code + PKCE)    │
  │  login en el proveedor ──────────────────────────────────────► │
  │ ◄───────────────────────────────────────────────────────────── │  302 a /login/oauth2/code/keycloak?code=…
  │  GET /login/oauth2/code/…  │                                   │
  │ ─────────────────────────► │  cambia el code por los tokens ──► │
  │                            │ ◄──────────────── id_token, access_token
  │ ◄───────────────────────── │  crea la sesión → 302 a /clientes  │
```

#### Dependencias

Las de la base (§1.4), más:

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-security-oauth2-client</artifactId>
</dependency>
```

```groovy
implementation 'org.springframework.boot:spring-boot-starter-security-oauth2-client'
```

#### Configuración

Con un emisor OIDC (Keycloak, Auth0, Okta, Entra ID, Cognito o el servidor propio):

```yaml
spring:
  security:
    oauth2:
      client:
        registration:
          keycloak:
            client-id: ${OAUTH2_CLIENT_ID}
            client-secret: ${OAUTH2_CLIENT_SECRET}
            scope: openid, profile, email
        provider:
          keycloak:
            issuer-uri: ${OAUTH2_ISSUER_URI}
```

Con Google o GitHub, Spring Boot ya conoce las URL y basta con el registro:

```yaml
spring:
  security:
    oauth2:
      client:
        registration:
          google:
            client-id: ${OAUTH2_CLIENT_ID}
            client-secret: ${OAUTH2_CLIENT_SECRET}
```

La URL de retorno que hay que registrar en el proveedor es `{baseUrl}/login/oauth2/code/{registrationId}`, por ejemplo `http://localhost:8080/login/oauth2/code/keycloak`.

#### Código

```java
@Bean
SecurityFilterChain webSecurity(HttpSecurity http, ClientRegistrationRepository registrations) throws Exception {
    OidcClientInitiatedLogoutSuccessHandler logout = new OidcClientInitiatedLogoutSuccessHandler(registrations);
    logout.setPostLogoutRedirectUri("{baseUrl}/");

    http
        .authorizeHttpRequests((authorize) -> authorize
            .requestMatchers("/", "/css/**").permitAll()
            .anyRequest().authenticated())
        .oauth2Login(Customizer.withDefaults())
        .logout((logoutConfig) -> logoutConfig.logoutSuccessHandler(logout));
    return http.build();
}
```

`OidcClientInitiatedLogoutSuccessHandler` cierra también la sesión en el proveedor, en los que lo permiten (OIDC RP-Initiated Logout).

#### En reactivo

`ServerHttpSecurity` con `.oauth2Login(Customizer.withDefaults())`. Para el logout en el proveedor se usa `OidcClientInitiatedServerLogoutSuccessHandler` con un `ReactiveClientRegistrationRepository`.

#### Pruebas

```java
@Test
void anOidcUserSeesThePage() {
    assertThat(mvc.get().uri("/clientes").with(oidcLogin().idToken((token) -> token.claim("email", "ana@example.com"))))
        .hasStatusOk();
}

@Test
void withoutSessionRedirectsToTheProvider() {
    assertThat(mvc.get().uri("/clientes")).hasStatus3xxRedirection();
}
```

#### Errores comunes

- **URL de retorno que no coincide exactamente** con la registrada en el proveedor: da `redirect_uri_mismatch`.
- **Olvidar el scope `openid`:** sin él no hay ID token y el login es OAuth2 sin OIDC.
- **Secreto del cliente en el repositorio:** debe ir en una variable de entorno.
- **Detrás de un proxy:** si `{baseUrl}` sale con `http` en vez de `https`, hay que configurar `server.forward-headers-strategy`.

#### Referencias

- [Spring Security: OAuth 2.0 Login](https://docs.spring.io/spring-security/reference/servlet/oauth2/login/core.html)
- [Spring Security: OIDC Logout](https://docs.spring.io/spring-security/reference/servlet/oauth2/login/logout.html)
- [Spring Boot: OAuth2 Client](https://docs.spring.io/spring-boot/reference/web/spring-security.html)
- [OpenID Connect Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html)
- [RFC 7636 — PKCE](https://www.rfc-editor.org/rfc/rfc7636)

---

## 4. Complementos

Se suman a la autenticación de la API. Por eso necesitan que haya alguna elegida.

### 4.1 Seguridad por método (@PreAuthorize)

#### Qué es y cuándo conviene

Reglas de acceso escritas **sobre cada método**, en el controlador o en el servicio, con expresiones SpEL:

```java
@PreAuthorize("hasRole('ADMIN')")
public void eliminar(Long id) { … }

@PreAuthorize("hasRole('ADMIN') or #id == authentication.name")
public Cliente buscar(String id) { … }
```

- **Conviene** cuando las reglas dependen del caso de uso o de los datos (el dueño del recurso, un permiso concreto) y no solo de la URL.
- **No conviene** como único control: las reglas por URL siguen siendo la primera barrera.

#### Dependencias

Solo las de la base (§1.4).

#### Código

```java
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig { … }
```

`@EnableMethodSecurity` activa `@PreAuthorize`, `@PostAuthorize`, `@PreFilter` y `@PostFilter`. Con `securedEnabled = true` activa también `@Secured`, y con `jsr250Enabled = true`, `@RolesAllowed`.

- `hasRole('ADMIN')` busca la autoridad `ROLE_ADMIN`.
- `hasAuthority('SCOPE_read')` busca la autoridad exacta.

#### En reactivo

`@EnableReactiveMethodSecurity`. Los métodos protegidos deben devolver `Mono` o `Flux`.

#### Pruebas

```java
@SpringBootTest
class ClienteServiceSecurityTest {

    @Autowired
    ClienteService service;

    @Test
    @WithMockUser(roles = "USER")
    void aUserCannotDelete() {
        assertThatThrownBy(() -> service.eliminar(1L)).isInstanceOf(AuthorizationDeniedException.class);
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void anAdminCanDelete() {
        assertThatCode(() -> service.eliminar(1L)).doesNotThrowAnyException();
    }
}
```

#### Errores comunes

- **Llamar al método protegido desde otro método de la misma clase:** la llamada no pasa por el proxy y la regla no se aplica.
- **Confundir roles y autoridades:** `hasRole('ROLE_ADMIN')` busca `ROLE_ROLE_ADMIN`.
- **Olvidar `@EnableMethodSecurity`:** las anotaciones se ignoran sin error.

#### Referencias

- [Spring Security: Method Security](https://docs.spring.io/spring-security/reference/servlet/authorization/method-security.html)
- [Spring Security: Method Security en reactivo](https://docs.spring.io/spring-security/reference/reactive/authorization/method.html)
- [Spring Security: probar Method Security](https://docs.spring.io/spring-security/reference/servlet/test/method.html)

### 4.2 CORS

#### Qué es y cuándo conviene

**CORS** (*Cross-Origin Resource Sharing*) permite que un front servido desde **otro origen** llame a la API, por ejemplo Angular en `http://localhost:4200` y la API en `http://localhost:8080`. El navegador primero envía una petición **preflight** (`OPTIONS`), y la API responde qué orígenes, métodos y cabeceras acepta.

- **Conviene** cuando el front y la API están en dominios o puertos distintos.
- **No hace falta** si el front se sirve desde la misma aplicación o detrás del mismo dominio con un proxy. Tampoco afecta a clientes que no son navegadores.

CORS **no** es un mecanismo de autenticación: solo relaja la política de mismo origen del navegador.

#### Dependencias

Solo las de la base (§1.4).

#### Configuración

```yaml
app:
  security:
    cors:
      allowed-origins: ${CORS_ALLOWED_ORIGINS:http://localhost:4200}
```

#### Código

```java
@Bean
SecurityFilterChain apiSecurity(HttpSecurity http) throws Exception {
    http
        .cors(Customizer.withDefaults())          // usa el bean CorsConfigurationSource
        // … autenticación y reglas …
    ;
    return http.build();
}

@Bean
CorsConfigurationSource corsConfigurationSource(@Value("${app.security.cors.allowed-origins}") List<String> origins) {
    CorsConfiguration config = new CorsConfiguration();
    config.setAllowedOrigins(origins);
    config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
    config.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-API-Key"));
    config.setMaxAge(3600L);
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/api/**", config);
    return source;
}
```

CORS se configura **en la cadena de Spring Security** y no solo en Spring MVC. Así el preflight se responde antes de que la autenticación lo rechace con 401.

#### En reactivo

Igual, pero con `org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource` y `.cors(Customizer.withDefaults())` sobre `ServerHttpSecurity`.

#### Pruebas

```java
@Test
void thePreflightFromTheFrontIsAccepted() {
    assertThat(mvc.options().uri("/api/clientes")
            .header(HttpHeaders.ORIGIN, "http://localhost:4200")
            .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
        .hasStatusOk()
        .hasHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:4200");
}
```

#### Errores comunes

- `allowedOrigins("*")` junto con `allowCredentials(true)`: el navegador lo rechaza. Con credenciales hay que listar los orígenes, o usar `allowedOriginPatterns`.
- Configurar CORS solo en `WebMvcConfigurer`: el preflight muere en Spring Security con 401.
- No incluir `Authorization` o `X-API-Key` en las cabeceras permitidas.

#### Referencias

- [Spring Security: CORS](https://docs.spring.io/spring-security/reference/servlet/integrations/cors.html)
- [Spring Framework: CORS](https://docs.spring.io/spring-framework/reference/web/webmvc-cors.html)
- [MDN: Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/es/docs/Web/HTTP/Guides/CORS)

---

## 5. Emisor de tokens

**OAuth2 Resource Server** (§2.4) y **OAuth2 / OIDC Login** (§3.2) necesitan un **emisor**: el servidor que autentica a las personas o a las aplicaciones y firma los tokens. En el paso Seguridad aparece solo cuando alguno de esos dos métodos está elegido. Hay dos opciones: el servidor propio o un proveedor externo.

### 5.1 Servidor de autorización propio

#### Qué es y cuándo conviene

Un **segundo proyecto** con **Spring Authorization Server**, que desde Spring Security 7 forma parte de Spring Security. Emite tokens OAuth2 y OIDC para la API y para el login.

- **Conviene** cuando no se quiere depender de un proveedor externo, en entornos sin Internet o para aprender OAuth2 y OIDC de punta a punta.
- **No conviene** si ya existe un proveedor de identidad en la organización: operar un servidor de autorización exige claves, rotación, alta disponibilidad y la gestión de usuarios.

**No funciona en proyectos reactivos:** Spring Authorization Server solo tiene versión servlet. El proyecto principal sí puede ser reactivo si usa un proveedor externo.

#### Flujo con el proyecto principal

```text
Front / cliente         auth-server (:9000)                 API (:8080)
  │  authorization_code + PKCE  │                                │
  │ ──────────────────────────► │  login, consentimiento         │
  │ ◄────────────────────────── │  access_token (JWT firmado RSA)│
  │  Authorization: Bearer …    │                                │
  │ ───────────────────────────────────────────────────────────► │  issuer-uri = http://localhost:9000
  │                             │ ◄─────── GET /oauth2/jwks ──── │  (claves públicas, en caché)
```

#### Dependencias (en el segundo proyecto)

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-security-oauth2-authorization-server</artifactId>
</dependency>
```

```groovy
implementation 'org.springframework.boot:spring-boot-starter-security-oauth2-authorization-server'
```

#### Configuración

Spring Boot crea los beans necesarios a partir de las propiedades `spring.security.oauth2.authorizationserver.*`:

```yaml
server:
  port: 9000

spring:
  security:
    oauth2:
      authorizationserver:
        client:
          api-client:                       # máquina a máquina
            registration:
              client-id: api-client
              client-secret: ${API_CLIENT_SECRET}
              client-authentication-methods: [client_secret_basic]
              authorization-grant-types: [client_credentials]
              scopes: [read, write]
          web-client:                       # login de personas (OIDC)
            registration:
              client-id: web-client
              client-secret: ${WEB_CLIENT_SECRET}
              client-authentication-methods: [client_secret_basic]
              authorization-grant-types: [authorization_code, refresh_token]
              redirect-uris: ["http://localhost:8080/login/oauth2/code/web-client"]
              post-logout-redirect-uris: ["http://localhost:8080/"]
              scopes: [openid, profile, read]
            require-authorization-consent: true
```

En el proyecto principal, la `issuer-uri` es `http://localhost:9000`.

#### Código

Lo mínimo son dos cadenas: una para los endpoints del protocolo y otra para el login de las personas.

```java
@Bean
@Order(1)
SecurityFilterChain authorizationServerSecurityFilterChain(HttpSecurity http) throws Exception {
    http
        .oauth2AuthorizationServer((authorizationServer) -> {
            http.securityMatcher(authorizationServer.getEndpointsMatcher());
            authorizationServer.oidc(Customizer.withDefaults());     // OpenID Connect 1.0
        })
        .authorizeHttpRequests((authorize) -> authorize.anyRequest().authenticated())
        .exceptionHandling((exceptions) -> exceptions.defaultAuthenticationEntryPointFor(
            new LoginUrlAuthenticationEntryPoint("/login"),
            new MediaTypeRequestMatcher(MediaType.TEXT_HTML)));
    return http.build();
}

@Bean
@Order(2)
SecurityFilterChain defaultSecurityFilterChain(HttpSecurity http) throws Exception {
    http
        .authorizeHttpRequests((authorize) -> authorize.anyRequest().authenticated())
        .formLogin(Customizer.withDefaults());
    return http.build();
}
```

Además hace falta un `UserDetailsService` con las personas que inician sesión. Si no se declara un `JWKSource`, Spring Boot genera una clave RSA en memoria, que cambia en cada reinicio. En producción conviene una clave persistente.

#### Pruebas

En el servidor: una prueba de integración que pida un token con `client_credentials` a `/oauth2/token`, con `client_secret_basic`, y verifique que la respuesta trae `access_token`. En el proyecto principal se prueba como en §2.4, con `jwt()`.

#### Errores comunes

- **Clave de firma en memoria:** cada reinicio invalida los tokens emitidos.
- **`issuer-uri` con `localhost` dentro de Docker:** desde un contenedor, `localhost` es el propio contenedor. Hay que usar el nombre del servicio y fijar el `issuer` del servidor.
- **Usar el grant `password`:** se quitó en Spring Security 7 y está desaconsejado por el RFC 9700.
- **Secretos de cliente en el repositorio.**

#### Referencias

- [Spring Security: Authorization Server — Getting Started](https://docs.spring.io/spring-security/reference/servlet/oauth2/authorization-server/getting-started.html)
- [Spring Authorization Server moving to Spring Security 7.0](https://spring.io/blog/2025/09/11/spring-authorization-server-moving-to-spring-security-7-0)
- [RFC 6749 — OAuth 2.0](https://www.rfc-editor.org/rfc/rfc6749)
- [RFC 9700 — OAuth 2.0 Security BCP](https://www.rfc-editor.org/rfc/rfc9700)

### 5.2 Proveedores externos

Un servicio de identidad que ya existe. El paso Seguridad pide sus datos y arma la **URL del emisor** a partir de una plantilla. El `client-id` y el secreto van siempre como **variables de entorno** y nunca dentro del ZIP.

| Proveedor | Dónde corre | Plantilla del emisor | API (Resource Server) | Login |
|---|---|---|---|---|
| Keycloak | Lo instalas tú | `{baseUrl}/realms/{realm}` | Sí | Sí |
| Auth0 | Nube | `https://{domain}/` | Sí | Sí |
| Okta | Nube | `https://{domain}/oauth2/default` | Sí | Sí |
| Microsoft Entra ID | Nube | `https://login.microsoftonline.com/{tenantId}/v2.0` | Sí | Sí |
| Amazon Cognito | Nube | `https://cognito-idp.{region}.amazonaws.com/{userPoolId}` | Sí | Sí |
| Google | Nube | `https://accounts.google.com` | **No** | Sí |
| GitHub | Nube | sin emisor (OAuth2 sin OIDC) | **No** | Sí |

#### Keycloak

Servidor de identidad de código abierto que se instala aparte, por ejemplo con Docker. Los roles del realm vienen en `realm_access.roles` y los del cliente en `resource_access.<cliente>.roles`, ambos fuera de `scope`. Para usarlos con `hasRole(...)` se necesita un `Converter<Jwt, Collection<GrantedAuthority>>` propio. Para que la API valide la audiencia, se agrega un *audience mapper* al cliente en Keycloak.

[Documentación de Keycloak](https://www.keycloak.org/documentation)

#### Auth0

La URL del emisor **termina en `/`**. Para obtener un access token JWT para la API hay que crear una «API» en Auth0 y pedir el token con su `audience`; si no, Auth0 entrega un token opaco. Los permisos llegan en `permissions` o en `scope`, según la configuración de la API.

[Documentación de Auth0](https://auth0.com/docs)

#### Okta

La plantilla usa el servidor de autorización `default`. Si se usa uno propio, cambia el último segmento. Los grupos se agregan como claim personalizado en el servidor de autorización.

[Documentación de Okta](https://developer.okta.com/docs/api)

#### Microsoft Entra ID

Antes Azure AD. La API debe recibir **access tokens versión 2.0**: en el registro de la aplicación, `requestedAccessTokenVersion: 2`. Con tokens 1.0 el emisor es `https://sts.windows.net/{tenantId}/` y la validación falla. Los roles de aplicación llegan en el claim `roles` y los scopes en `scp`.

[Plataforma de identidad de Microsoft](https://learn.microsoft.com/es-mx/entra/identity-platform/)

#### Amazon Cognito

El emisor es el *user pool*. Los grupos llegan en `cognito:groups`. Los access tokens de Cognito **no traen `aud`** (traen `client_id`), así que la audiencia se valida con un validador propio sobre `client_id` y no con la propiedad `audiences`.

[Documentación de Amazon Cognito](https://docs.aws.amazon.com/cognito/latest/developerguide/federation-endpoints.html)

#### Google

Solo sirve para el **login**. Sus access tokens no son JWT que una API propia pueda validar, así que no sirve como emisor para Resource Server. Spring Boot ya conoce sus URL: basta con `registration.google`.

[OpenID Connect de Google](https://developers.google.com/identity/openid-connect/openid-connect?hl=es-419)

#### GitHub

Solo sirve para el **login**, y es OAuth2 **sin OIDC**: no hay ID token. Los datos de la persona se piden a su API de usuario, y Spring Boot ya conoce las URL. Por eso no lleva emisor.

[OAuth apps de GitHub](https://docs.github.com/es/apps/oauth-apps)

---

## 6. Cómo elegir

| Situación | Autenticación de la API | Inicio de sesión | Emisor |
|---|---|---|---|
| API interna o prototipo | HTTP Basic | — | — |
| Integración máquina a máquina sencilla | API Key | — | — |
| API con sus propios usuarios y un front SPA | JWT propio | — | — |
| Aplicación web clásica | — | Formulario con sesión | — |
| Empresa con Keycloak, Entra ID, Okta… | OAuth2 Resource Server | OAuth2 / OIDC Login | Proveedor externo |
| «Iniciar sesión con Google o GitHub» | según la API | OAuth2 / OIDC Login | Google o GitHub |
| Varias APIs que confían en un mismo emisor, sin proveedor | OAuth2 Resource Server | OAuth2 / OIDC Login (opcional) | Servidor propio |

| Método | Sin estado | Gestiona usuarios en el proyecto | Necesita emisor | Reactivo | SOAP (§1.6) |
|---|---|---|---|---|---|
| HTTP Basic | Sí | Sí | No | Sí | Sí |
| API Key | Sí | No | No | Sí | Sí |
| JWT propio | Sí | Sí | No | Sí | Sí |
| OAuth2 Resource Server | Sí | No | Sí | Sí | Sí |
| Formulario con sesión | No | Sí | No | Sí | **No** |
| OAuth2 / OIDC Login | No | No | Sí | Sí | **No** |
| Servidor de autorización propio | — | Sí (en el segundo proyecto) | — | **No** | Sí |

---

## 7. Qué genera el generador

> Esta sección describe lo que escribirá el generador al crear el proyecto (milestone M9). El paso Seguridad ya aplica las reglas de §7.1, y el plan del resumen ya muestra lo elegido.

### 7.1 Reglas del paso Seguridad

- **Por defecto, la API es pública y no hay inicio de sesión.** Sin ningún método elegido no se agrega Spring Security.
- **Se elige como máximo:**
  - una autenticación de la API;
  - un inicio de sesión;
  - cualquier cantidad de complementos.
- **Los complementos necesitan una autenticación de la API.** Al quitarla, se quitan también los complementos.
- **El emisor aparece solo si hace falta:** con OAuth2 Resource Server o con OAuth2 / OIDC Login.
- **Los proveedores se filtran por uso:**
  - con OAuth2 Resource Server elegido, no se pueden elegir Google ni GitHub, porque no emiten tokens que la API pueda validar;
  - con login OIDC elegido, no se puede elegir un proveedor que no sirva para el login.
- **En proyectos reactivos** no se ofrece el servidor de autorización propio. Si se pasa a reactivo con él elegido, se quita y se avisa.
- **Métodos incompatibles:** un método del catálogo puede declarar con cuáles no se combina, y entonces aparece deshabilitado con el motivo.
- **Con APIs SOAP** (paso Proyecto, §1.6):
  - con **SOAP** solo, los métodos que no sirven para SOAP (formulario con sesión, OAuth2 / OIDC Login y CORS) aparecen deshabilitados con el motivo, y si estaban elegidos se quitan;
  - con **REST y SOAP** se pueden elegir todos, y los que no sirven para SOAP llevan la nota «Solo para la API REST».
- **Dependencias:**
  - entran la base (§1.4) y las propias de cada método elegido;
  - en el paso Dependencias se muestran bloqueadas, porque se eligen aquí.

### 7.2 Lo que se escribe en el proyecto

- **Clases:**
  - una clase `SecurityConfig` en el paquete de configuración que corresponda a la arquitectura elegida;
  - con autenticación de la API y login a la vez, `SecurityConfig` lleva dos cadenas: la de `/api/**` sin estado (`@Order(1)`) y la del resto con sesión;
  - con SOAP, la cadena sin estado cubre `/api/**` y `/ws/**`, y deja público el WSDL (`GET /ws/*.wsdl`) para que el cliente pueda generar su código.
- **Configuración:**
  - las propiedades van en el archivo elegido en Opciones (`application.yml` o `application.properties`);
  - los secretos son siempre variables de entorno (`${…}`), sin valor por defecto.
- **Pruebas de seguridad:** si las pruebas están activadas, cada controlador y cada endpoint SOAP tienen sus casos sin credenciales (401) y con credenciales (200 sin Fault), con las herramientas de §2–§4.
- **Colección Postman:** si se genera, su autenticación sigue el método de la API: Basic, cabecera `X-API-Key` o Bearer, también en las peticiones SOAP.

| Método | Qué se genera | Variables de entorno |
|---|---|---|
| HTTP Basic | `SecurityFilterChain` con `httpBasic`, `UserDetailsService` en memoria con un usuario y un administrador, `PasswordEncoder` delegante | `APP_USER_PASSWORD`, `APP_ADMIN_PASSWORD` |
| API Key | `SecurityFilterChain` con el `AuthenticationFilter` de §2.2, cabecera configurable | `API_KEY` |
| JWT propio | `SecurityFilterChain` con `oauth2ResourceServer`, `JwtEncoder`/`JwtDecoder` HS256, `AuthController` con `POST /api/auth/login`, usuarios en memoria | `JWT_SECRET`, `APP_USER_PASSWORD`, `APP_ADMIN_PASSWORD` |
| OAuth2 Resource Server | `SecurityFilterChain` con `oauth2ResourceServer` y la `issuer-uri` del emisor | `OAUTH2_ISSUER_URI` (con el valor armado como predeterminado) |
| Formulario con sesión | Cadena con `formLogin` y `logout`, CSRF activo, usuarios en memoria | `APP_USER_PASSWORD`, `APP_ADMIN_PASSWORD` |
| OAuth2 / OIDC Login | Cadena con `oauth2Login` y logout OIDC, registro del cliente | `OAUTH2_CLIENT_ID`, `OAUTH2_CLIENT_SECRET` |
| Seguridad por método | `@EnableMethodSecurity` (o `@EnableReactiveMethodSecurity`) y `@PreAuthorize` en las operaciones de borrado del CRUD | — |
| CORS | `CorsConfigurationSource` para `/api/**` y `.cors(...)` en la cadena | `CORS_ALLOWED_ORIGINS` |
| Servidor de autorización propio | Segundo proyecto `<artifactId>-auth-server` en el puerto 9000, con un cliente para la API y otro para el login | `API_CLIENT_SECRET`, `WEB_CLIENT_SECRET` |

### 7.3 Proveedores

| Proveedor | Datos que pide el paso | Emisor generado | Para la API | Para el login |
|---|---|---|---|---|
| Keycloak | URL de Keycloak, realm | `{baseUrl}/realms/{realm}` | ✓ | ✓ |
| Auth0 | Dominio del tenant | `https://{domain}/` | ✓ | ✓ |
| Okta | Dominio | `https://{domain}/oauth2/default` | ✓ | ✓ |
| Microsoft Entra ID | Id del tenant | `https://login.microsoftonline.com/{tenantId}/v2.0` | ✓ | ✓ |
| Amazon Cognito | Región, id del user pool | `https://cognito-idp.{region}.amazonaws.com/{userPoolId}` | ✓ | ✓ |
| Google | — | `https://accounts.google.com` | ✗ | ✓ |
| GitHub | — | — | ✗ | ✓ |

Los proveedores, sus plantillas y sus parámetros se editan en la administración de seguridad, igual que los métodos.

---

## 8. Otros métodos de Spring Security

Spring Security 7 ofrece más mecanismos que el generador todavía no incluye en su catálogo. Sirven de referencia para decidir si se agregan más adelante.

| Método | Qué es | Referencia |
|---|---|---|
| **Passkeys (WebAuthn)** | Login sin contraseña con la huella, el rostro o una llave de seguridad. Se activa con `http.webAuthn(...)` y necesita la librería `webauthn4j-core`. | [Passkeys](https://docs.spring.io/spring-security/reference/servlet/authentication/passkeys.html) |
| **One-Time Token (OTT)** | Login con un enlace o código de un solo uso enviado por correo o SMS. Se activa con `http.oneTimeTokenLogin(...)`. | [One-Time Token Login](https://docs.spring.io/spring-security/reference/servlet/authentication/onetimetoken.html) |
| **Autenticación multifactor (MFA)** | Exige varios factores, por ejemplo contraseña más OTT o passkey. Se activa con `@EnableMultiFactorAuthentication`. Es nueva en Spring Security 7. | [Multi-Factor Authentication](https://docs.spring.io/spring-security/reference/servlet/authentication/mfa.html) |
| **X.509 / mTLS** | El cliente se identifica con un certificado TLS. Se usa entre servicios o en entornos regulados. Se activa con `http.x509(...)`. | [X.509 Authentication](https://docs.spring.io/spring-security/reference/servlet/authentication/x509.html) |
| **SAML 2.0** | Inicio de sesión único con proveedores corporativos SAML (ADFS, Shibboleth…). Se activa con `http.saml2Login(...)` y usa el módulo `spring-security-saml2-service-provider`. | [SAML 2.0 Login](https://docs.spring.io/spring-security/reference/servlet/saml2/index.html) |
| **LDAP** | Valida usuario y contraseña contra un directorio LDAP o Active Directory. | [LDAP Authentication](https://docs.spring.io/spring-security/reference/servlet/authentication/passwords/ldap.html) |
| **Kerberos** | Inicio de sesión integrado en redes Windows (SPNEGO). Desde Spring Security 7 forma parte del proyecto. | [What's New 7.0](https://docs.spring.io/spring-security/reference/7.0/whats-new.html) |

---

## 9. Referencias generales

- [Spring Security — documentación de referencia](https://docs.spring.io/spring-security/reference/)
- [Spring Security — What's New in 7.0](https://docs.spring.io/spring-security/reference/7.0/whats-new.html)
- [Spring Security — migración a 7 (web)](https://docs.spring.io/spring-security/reference/migration-7/web.html)
- [Spring Security — pruebas con MockMvc](https://docs.spring.io/spring-security/reference/servlet/test/mockmvc/index.html)
- [Spring Security — pruebas en WebFlux](https://docs.spring.io/spring-security/reference/reactive/test/web/index.html)
- [Spring Boot — Spring Security](https://docs.spring.io/spring-boot/reference/web/spring-security.html)
- [Spring Boot 4.0 Migration Guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [OWASP API Security Top 10 (2023)](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)
- Documento relacionado: [Pruebas unitarias en Java y Spring Boot](pruebas-unitarias-java-spring-boot.md)
- Documento relacionado: [REST y SOAP en Spring Boot 4](rest-y-soap.md)

