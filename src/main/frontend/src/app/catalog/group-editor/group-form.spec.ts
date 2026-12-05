import { DependencyDefinition, GroupDefinition } from "../catalog.models";
import { coordinatesOf, dependencyForm, groupForm, missingGradlePluginId, missingTestScope, toGroupDefinition } from './group-form';

describe('group-form', () => {
  const lombok: DependencyDefinition = {
    name: 'Lombok', groupId: 'org.projectlombok', artifactId: 'lombok', version: '1.18.40', kind: 'LIBRARY',
    mavenScope: 'PROVIDED', gradleScope: 'COMPILE_ONLY', includedByDefault: true, reactive: false,
  };
  const group: GroupDefinition = {
    id: 'lombok', name: 'Lombok', category: 'OTHER', selectedByDefault: true, requiresDatabase: false, dependencies: [lombok],
  };
  const managementPlugin: DependencyDefinition = {
    name: 'Dependency Management Plugin', groupId: 'io.spring.gradle', artifactId: 'dependency-management-plugin',
    version: null, kind: 'PLUGIN', mavenScope: null, gradleScope: null,
    gradlePluginId: 'io.spring.dependency-management', includedByDefault: true, reactive: false,
  };
  const gradleGroup: GroupDefinition = {
    id: 'gradle', name: 'Gradle', category: 'GRADLE', selectedByDefault: false, requiresDatabase: false,
    dependencies: [managementPlugin],
  };
  const mockito: DependencyDefinition = {
    name: 'Mockito', groupId: 'org.mockito', artifactId: 'mockito-core', version: null, kind: 'LIBRARY',
    mavenScope: 'TEST', gradleScope: 'TEST_IMPLEMENTATION', includedByDefault: true, reactive: false,
  };
  const jacoco: DependencyDefinition = {
    name: 'JaCoCo', groupId: 'org.jacoco', artifactId: 'jacoco-maven-plugin', version: null, kind: 'PLUGIN',
    mavenScope: null, gradleScope: null, gradlePluginId: 'jacoco', includedByDefault: true, reactive: false,
  };
  const testGroup: GroupDefinition = {
    id: 'herramientas', name: 'Herramientas', category: 'TEST', selectedByDefault: false, requiresDatabase: false,
    dependencies: [mockito, jacoco],
  };

  it('un grupo existente vuelve a la API exactamente igual', () => {
    expect(toGroupDefinition(groupForm('SPRING', group))).toEqual(group);
  });

  it('un grupo de Gradle con el id de sus plugins vuelve a la API exactamente igual', () => {
    const form = groupForm('SPRING', gradleGroup);

    expect(form.valid).toBe(true);
    expect(toGroupDefinition(form)).toEqual(gradleGroup);
  });

  it('un grupo nuevo empieza con una dependencia en blanco y es inválido hasta llenarlo', () => {
    const form = groupForm('SPRING');

    expect(form.controls.category.value).toBe('SPRING');
    expect(form.controls.dependencies.length).toBe(1);
    expect(form.valid).toBe(false);
  });

  it('el id debe tener formato de slug', () => {
    const form = groupForm('SPRING', group);

    form.controls.id.setValue('Spring Web');
    expect(form.controls.id.hasError('pattern')).toBe(true);

    form.controls.id.setValue('spring-web');
    expect(form.controls.id.valid).toBe(true);
  });

  it('los textos con solo espacios cuentan como vacíos', () => {
    const form = groupForm('SPRING', group);

    form.controls.name.setValue('   ');

    expect(form.controls.name.hasError('required')).toBe(true);
  });

  it('una librería exige los dos ámbitos; un plugin no', () => {
    const row = dependencyForm(lombok);

    row.controls.gradleScope.setValue(null);
    expect(row.hasError('scopesRequired')).toBe(true);

    row.controls.kind.setValue('PLUGIN');
    expect(row.hasError('scopesRequired')).toBe(false);
  });

  it('una dependencia reactiva no puede ir incluida por defecto', () => {
    const row = dependencyForm(lombok);

    row.controls.reactive.setValue(true);

    expect(row.hasError('reactiveByDefault')).toBe(true);
  });

  it('el grupo exige al menos una dependencia', () => {
    const form = groupForm('SPRING', group);

    form.controls.dependencies.removeAt(0);

    expect(form.controls.dependencies.hasError('atLeastOne')).toBe(true);
  });

  it('al convertir recorta textos, deja null la versión vacía y quita ámbitos que no son de librería', () => {
    const form = groupForm('SPRING', group);
    const row = form.controls.dependencies.at(0);
    row.patchValue({ name: '  Lombok  ', version: '  ', kind: 'PLUGIN' });

    const [dependency] = toGroupDefinition(form).dependencies;

    expect(dependency.name).toBe('Lombok');
    expect(dependency.version).toBeNull();
    expect(dependency.mavenScope).toBeNull();
    expect(dependency.gradleScope).toBeNull();
  });

  it('solo da coordenadas cuando groupId y artifactId están completos', () => {
    const row = dependencyForm();
    expect(coordinatesOf(row)).toBeNull();

    row.patchValue({ groupId: ' org.projectlombok ', artifactId: 'lombok' });
    expect(coordinatesOf(row)).toEqual({ groupId: 'org.projectlombok', artifactId: 'lombok' });
  });

  it('conserva la marca "necesita base de datos" al editar un grupo', () => {
    const form = groupForm('SPRING', { ...group, requiresDatabase: true });

    expect(toGroupDefinition(form).requiresDatabase).toBe(true);
  });

  // ── Id de plugin de Gradle ───────────────────────────────────────

  it('el id de plugin se recorta y solo se envía en los plugins', () => {
    const form = groupForm('OTHER', { ...group, dependencies: [lombok, managementPlugin] });
    form.controls.dependencies.at(1).controls.gradlePluginId.setValue('  io.spring.dependency-management  ');
    form.controls.dependencies.at(0).controls.gradlePluginId.setValue('io.freefair.lombok');

    const [library, plugin] = toGroupDefinition(form).dependencies;

    expect(plugin.gradlePluginId).toBe('io.spring.dependency-management');
    expect('gradlePluginId' in library).toBe(false);
  });

  it('un plugin sin id no envía la propiedad', () => {
    const form = groupForm('OTHER', { ...group, dependencies: [{ ...managementPlugin, gradlePluginId: null }] });

    expect('gradlePluginId' in toGroupDefinition(form).dependencies[0]).toBe(false);
  });

  it('un id de plugin con formato inválido marca la fila; en una librería no cuenta', () => {
    const row = dependencyForm(managementPlugin);

    row.controls.gradlePluginId.setValue('io..spring');
    expect(row.hasError('gradlePluginIdPattern')).toBe(true);

    row.controls.kind.setValue('LIBRARY');
    row.patchValue({ mavenScope: 'COMPILE', gradleScope: 'IMPLEMENTATION' });
    expect(row.hasError('gradlePluginIdPattern')).toBe(false);
  });

  it('missingGradlePluginId solo es cierto para plugins sin id', () => {
    const plugin = dependencyForm({ ...managementPlugin, gradlePluginId: null });

    expect(missingGradlePluginId(plugin)).toBe(true);
    expect(missingGradlePluginId(dependencyForm(managementPlugin))).toBe(false);
    expect(missingGradlePluginId(dependencyForm(lombok))).toBe(false);
  });

  it('en un grupo Gradle cada plugin necesita su id; en otra categoría no', () => {
    const form = groupForm('SPRING', { ...gradleGroup, dependencies: [{ ...managementPlugin, gradlePluginId: null }] });

    expect(form.hasError('gradlePluginIdRequired')).toBe(true);

    form.controls.category.setValue('OTHER');
    expect(form.hasError('gradlePluginIdRequired')).toBe(false);

    form.controls.category.setValue('GRADLE');
    form.controls.dependencies.at(0).controls.gradlePluginId.setValue('io.spring.dependency-management');
    expect(form.hasError('gradlePluginIdRequired')).toBe(false);
    expect(form.valid).toBe(true);
  });

  // ── Grupos de pruebas ────────────────────────────────────────────

  it('un grupo de Testing con librerías de prueba y plugins vuelve a la API exactamente igual', () => {
    const form = groupForm('SPRING', testGroup);

    expect(form.valid).toBe(true);
    expect(toGroupDefinition(form)).toEqual(testGroup);
  });

  it('missingTestScope pide test en Maven y una configuración de pruebas en Gradle, solo en librerías', () => {
    expect(missingTestScope(dependencyForm(mockito))).toBe(false);
    expect(missingTestScope(dependencyForm({ ...mockito, gradleScope: 'TEST_RUNTIME_ONLY' }))).toBe(false);
    expect(missingTestScope(dependencyForm({ ...mockito, gradleScope: 'TEST_COMPILE_ONLY' }))).toBe(false);
    expect(missingTestScope(dependencyForm({ ...mockito, mavenScope: 'COMPILE' }))).toBe(true);
    expect(missingTestScope(dependencyForm({ ...mockito, gradleScope: 'IMPLEMENTATION' }))).toBe(true);
    expect(missingTestScope(dependencyForm(jacoco))).toBe(false);
  });

  it('en un grupo de Testing una librería sin ámbito de prueba deja el grupo inválido', () => {
    const form = groupForm('TEST', { ...testGroup, dependencies: [{ ...mockito, mavenScope: 'COMPILE' }] });

    expect(form.hasError('testScopeRequired')).toBe(true);

    form.controls.dependencies.at(0).controls.mavenScope.setValue('TEST');
    expect(form.hasError('testScopeRequired')).toBe(false);
    expect(form.valid).toBe(true);
  });

  it('las demás categorías aceptan librerías de prueba junto a las normales', () => {
    const webTest: DependencyDefinition = { ...mockito, name: 'WebMVC Test', artifactId: 'webmvc-test' };
    const form = groupForm('SPRING', { ...group, category: 'SPRING', dependencies: [lombok, webTest] });

    expect(form.hasError('testScopeRequired')).toBe(false);
    expect(form.valid).toBe(true);

    form.controls.category.setValue('TEST');
    expect(form.hasError('testScopeRequired')).toBe(true);
  });
});