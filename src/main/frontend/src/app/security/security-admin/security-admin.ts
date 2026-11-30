import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { BaseAdmin } from '../base-admin/base-admin';
import { MechanismAdmin } from '../mechanism-admin/mechanism-admin';
import { ProviderAdmin } from '../provider-admin/provider-admin';


/**
 * Pantalla de seguridad: pestañas para los métodos, los proveedores de
 * identidad y las dependencias base. Cada pestaña carga sus datos al abrirse.
 */
@Component({
  imports: [MatTabsModule, BaseAdmin, MechanismAdmin, ProviderAdmin],
  selector: 'app-security-admin',
  styleUrl: './security-admin.css',
  templateUrl: './security-admin.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SecurityAdmin {}